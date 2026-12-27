import ActivityKit
import AppIntents
import Foundation

// What's on tonight's card, and what its button does. Compiled into both the app and the extension that draws it (plugins/withCard.js):
// iOS matches the two by this type's name and what's in it.
//
// The server writes all of it (`Card`, server/src/cards.ts), and Apple only delivers what fits this exactly, so a field that changes there
// changes here. check/cards.json is what the server really sends, and check/run.sh reads it with this.

struct CardAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var colors: Colors
    /// Where "I'm ready" says this TV is.
    var episode: Int?
    var position: Int
    var face: Face
    /// What it says from a moment on, so that it changes even when nothing gets through.
    var next: Next?
  }
  struct Colors: Codable, Hashable {
    var page, ink, title, soft, main, onMain: String
  }
  struct Face: Codable, Hashable {
    var head: String
    var sub: String
    /// At most one of these three. The last two are seconds on the server's clock.
    var text: String?
    var until: Double?
    var since: Double?
    var button: Tap?
    var row: [Person]
  }
  struct Tap: Codable, Hashable {
    var label: String
    var does: String
    var main: Bool
  }
  struct Person: Codable, Hashable {
    var box: Int
    var mood: String
  }
  struct Next: Codable, Hashable {
    var at: Double
    var face: Face
  }

  var night: String
  var server: String
  /// Does what the button says, and nothing else.
  var key: String
  /// How many seconds the server's clock is ahead of this phone's. Everyone has to press play at the same moment, whatever their phone says.
  var ahead: Double

  func onThisPhone(_ seconds: Double) -> Date { Date(timeIntervalSince1970: seconds - ahead) }
}

/// What the server answers with about a card, and when that was true.
struct CardNow: Decodable {
  let card: CardAttributes.ContentState
  let at: Double
}

extension Activity where Attributes == CardAttributes {
  func show(_ now: CardNow) async {
    let next = now.card.next.map { attributes.onThisPhone($0.at) }
    // Ignored when something newer has come through Apple already.
    await update(ActivityContent(state: now.card, staleDate: next), alertConfiguration: nil, timestamp: Date(timeIntervalSince1970: now.at))
  }
  func takeDown() async { await end(nil, dismissalPolicy: .immediate) }
}

enum CardServer {
  /// The server said no. Its words are for a person.
  struct Refused: Error {
    let status: Int
    let words: String
  }
  private static let session: URLSession = {
    let c = URLSessionConfiguration.ephemeral
    c.timeoutIntervalForRequest = 10
    c.httpShouldSetCookies = false
    return URLSession(configuration: c)
  }()

  @discardableResult
  static func post(_ server: String, _ path: String, _ body: [String: Any]) async throws -> Data {
    guard let url = URL(string: server + path) else { throw URLError(.badURL) }
    var r = URLRequest(url: url)
    r.httpMethod = "POST"
    r.setValue("application/json", forHTTPHeaderField: "Content-Type")
    r.httpBody = try JSONSerialization.data(withJSONObject: body)
    let (data, answer) = try await session.data(for: r)
    let status = (answer as? HTTPURLResponse)?.statusCode ?? 0
    guard status == 200 else {
      let words = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error"] as? String
      throw Refused(status: status, words: words ?? "Something went wrong. Tap it again in a minute.")
    }
    return data
  }

  /// How far ahead the server's clock is. The quickest answer is the one to go by, as in `offsetFrom` (shared/together.ts).
  static func ahead(_ server: String) async -> Double {
    struct Clock: Decodable { let now: Double }
    guard let url = URL(string: server + "/api/clock") else { return 0 }
    var best: (took: Double, ahead: Double)?
    for _ in 0..<5 {
      let asked = Date().timeIntervalSince1970
      guard let (data, _) = try? await session.data(from: url), let clock = try? JSONDecoder().decode(Clock.self, from: data) else { continue }
      let answered = Date().timeIntervalSince1970
      if answered - asked < best?.took ?? .infinity { best = (answered - asked, clock.now / 1000 - (asked + answered) / 2) }
    }
    return best?.ahead ?? 0
  }
}

/// The card's button. iOS runs this in the app without opening it, starting it first when it isn't running.
struct CardTap: LiveActivityIntent {
  static let title: LocalizedStringResource = "Answer on tonight's card"
  static let isDiscoverable = false

  @Parameter(title: "Server") var server: String
  @Parameter(title: "Key") var key: String
  @Parameter(title: "Does") var does: String
  @Parameter(title: "Episode") var episode: Int?
  @Parameter(title: "Position") var position: Int

  init() {}
  init(_ attributes: CardAttributes, _ state: CardAttributes.ContentState, does: String) {
    server = attributes.server
    key = attributes.key
    self.does = does
    episode = state.episode
    position = state.position
  }

  func perform() async throws -> some IntentResult {
    // Right after iOS starts the app this can still be missing, and then the server's own update shows what the tap did.
    let card = Activity<CardAttributes>.activities.first { $0.attributes.key == key }
    do {
      let data = try await CardServer.post(server, "/api/card/tap", ["key": key, "does": does, "episode": episode as Any? ?? NSNull(), "position": position])
      await card?.show(try JSONDecoder().decode(CardNow.self, from: data))
    } catch let no as CardServer.Refused {
      if no.status == 410 { await card?.takeDown() } else { await say(no.words, on: card) }
    } catch {
      await say("Couldn't send that. Check your connection, then tap it again.", on: card)
    }
    return .result()
  }

  /// A button on a card can't show an alert, so what went wrong goes where the card's second line is until something changes.
  private func say(_ words: String, on card: Activity<CardAttributes>?) async {
    guard let card else { return }
    var state = card.content.state
    if card.activityState == .stale, let next = state.next {
      state.face = next.face
      state.next = nil
    }
    state.face.sub = words
    await card.update(ActivityContent(state: state, staleDate: state.next.map { card.attributes.onThisPhone($0.at) }))
  }
}

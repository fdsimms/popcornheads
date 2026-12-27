import ActivityKit
import ExpoModulesCore

public class PhoneCardModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PhoneCard")

    // iOS starts the app in the background when a card's address changes, so this can't wait for the site to load.
    OnCreate {
      Task { await Cards.shared.watchAll() }
    }
    AsyncFunction("put") { (server: String, card: String) async throws in
      try await Cards.shared.put(server, card)
    }
    AsyncFunction("takeDown") { () async in
      await Cards.shared.takeDown()
    }
  }
}

/// The cards on this phone. There's only ever one, for tonight.
actor Cards {
  static let shared = Cards()
  private var watched = Set<String>()

  /// What the server's /api/cards answers with.
  private struct Put: Decodable {
    let night, key: String
    let card: CardAttributes.ContentState
    let at: Double
  }
  private func up(_ night: String, _ server: String) -> Activity<CardAttributes>? {
    Activity<CardAttributes>.activities.first { $0.attributes.night == night && $0.attributes.server == server && ($0.activityState == .active || $0.activityState == .stale) }
  }

  func put(_ server: String, _ json: String) async throws {
    let put = try JSONDecoder().decode(Put.self, from: Data(json.utf8))
    let ahead = up(put.night, server) == nil ? await CardServer.ahead(server) : 0
    // Nothing waits between looking and putting it up, or two at once would each put one up.
    if let card = up(put.night, server) {
      watch(card)
      return await card.show(CardNow(card: put.card, at: put.at))
    }
    // They turned it off for this app in Settings.
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
    let attributes = CardAttributes(night: put.night, server: server, key: put.key, ahead: ahead)
    let content = ActivityContent(state: put.card, staleDate: put.card.next.map { attributes.onThisPhone($0.at) })
    let card = try Activity.request(attributes: attributes, content: content, pushType: .token)
    watch(card)
    for old in Activity<CardAttributes>.activities where old.id != card.id { await old.takeDown() }
  }

  func takeDown() async {
    for card in Activity<CardAttributes>.activities { await card.takeDown() }
  }

  func watchAll() {
    for card in Activity<CardAttributes>.activities { watch(card) }
  }

  /// Tells the server where Apple takes updates to a card, now and whenever that changes.
  private func watch(_ card: Activity<CardAttributes>) {
    // Again each time the app is opened, in case the server didn't get it.
    if let token = card.pushToken { Task { await send(token, card) } }
    guard watched.insert(card.id).inserted else { return }
    Task { for await token in card.pushTokenUpdates { await send(token, card) } }
  }
  private func send(_ token: Data, _ card: Activity<CardAttributes>) async {
    let text = token.map { String(format: "%02x", $0) }.joined()
    for wait in [1.0, 4, 0] {
      do {
        try await CardServer.post(card.attributes.server, "/api/card/token", ["key": card.attributes.key, "token": text])
        return
      } catch let no as CardServer.Refused where no.status == 410 {
        return await card.takeDown()
      } catch {
        try? await Task.sleep(for: .seconds(wait))
      }
    }
  }
}

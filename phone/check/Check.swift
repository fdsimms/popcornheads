import ActivityKit
import SwiftUI

// A small app that only run.sh builds. It reads the cards in cards.json, which are what the server really sends, and draws them with the
// same code as the real card.

struct Sent: Decodable {
  let name: String
  let card: CardAttributes.ContentState
  let at: Double

  /// As if it had just come from the server, or as if it were `early`, with that many more seconds to go.
  func attributes(early: Double = 0) -> CardAttributes { CardAttributes(night: "night", server: "", key: "", ahead: at - Date().timeIntervalSince1970 - early) }
}

enum Fixtures {
  static let file = try! Data(contentsOf: Bundle.main.url(forResource: "cards", withExtension: "json")!)
  static let all = try! JSONDecoder().decode([Sent].self, from: file)

  /// Whether Card.swift knows everything the server sends, and says nothing the server doesn't.
  static func check() -> String {
    do {
      let read = try JSONDecoder().decode([Sent].self, from: file)
      let sent = try JSONSerialization.jsonObject(with: file) as! [[String: Any]]
      for (one, raw) in zip(read, sent) {
        let back = try JSONSerialization.jsonObject(with: JSONEncoder().encode(one.card))
        guard (back as! NSDictionary).isEqual(bare(raw["card"]!)) else { return "WRONG: \(one.name) reads as \(back), and the server sent \(raw["card"]!)" }
      }
      return "READ \(read.count) cards"
    } catch {
      return "WRONG: \(error)"
    }
  }
  /// Without what's null, which Swift leaves out.
  private static func bare(_ value: Any) -> Any {
    if let d = value as? [String: Any] { return d.filter { !($0.value is NSNull) }.mapValues(bare) }
    if let a = value as? [Any] { return a.map(bare) }
    return value
  }
}

@main
struct Check: App {
  private static func asked(_ name: String) -> Int? {
    let args = CommandLine.arguments
    return args.firstIndex(of: name).flatMap { args.indices.contains($0 + 1) ? Int(args[$0 + 1]) : nil }
  }
  private let page = asked("--page"), island = asked("--island"), live = asked("--live")

  init() {
    // For run.sh, which can't tell an app that has quit from one that has crashed.
    try? Fixtures.check().write(to: URL.documentsDirectory.appending(path: "read.txt"), atomically: true, encoding: .utf8)
  }
  var body: some Scene {
    WindowGroup {
      if let live { Live(sent: Fixtures.all[live]) } else if let island { Islands(number: island) } else { Page(number: page ?? 0) }
    }
  }
}

/// Four cards, as wide as on the Lock Screen of most iPhones, each with what it changes to by itself after it.
struct Page: View {
  let number: Int
  var body: some View {
    let shown = Fixtures.all.flatMap { sent in [(sent, false)] + (sent.card.next == nil ? [] : [(sent, true)]) }
    VStack(alignment: .leading, spacing: 6) {
      ForEach(Array(shown.dropFirst(number * 4).prefix(4).enumerated()), id: \.offset) { _, one in
        Text(one.0.name + (one.1 ? ", then" : "")).font(.caption)
        FrontRow(attributes: one.0.attributes(), state: one.0.card, stale: one.1)
          .background(Color(hex: one.0.card.colors.page))
          .clipShape(RoundedRectangle(cornerRadius: 24))
          .frame(width: 366)
      }
      Spacer()
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(Color.gray)
  }
}

/// The Dynamic Island held down, four at a time. iOS lays out the real one and nothing but a finger opens it, so this is only close: what's in it is the
/// same code, in about as much room.
struct Islands: View {
  let number: Int
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      ForEach(Array(Fixtures.all.dropFirst(number * 4).prefix(4).enumerated()), id: \.offset) { _, sent in
        let (attributes, face, colors) = (sent.attributes(), sent.card.face, sent.card.colors.onBlack)
        Text(sent.name).font(.caption)
        VStack(spacing: 4) {
          HStack(alignment: .top) {
            BoxPicture(person: face.row.first, width: 34).padding(.leading, 6)
            Spacer(minLength: 126)
            Big(attributes: attributes, face: face, size: 26).foregroundStyle(Color(hex: colors.title)).padding(.trailing, 6)
          }
          Opened(attributes: attributes, state: sent.card, face: face, colors: colors)
        }
        .padding(16)
        .background(.black)
        .clipShape(RoundedRectangle(cornerRadius: 44))
        .frame(width: 371)
      }
      Spacer()
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(Color.gray)
  }
}

/// Puts a real countdown up, and then leaves it alone.
struct Live: View {
  let sent: Sent
  @State private var said = "Starting"

  var body: some View {
    Text(said).task {
      for old in Activity<CardAttributes>.activities { await old.takeDown() }
      let attributes = sent.attributes(early: 30)
      let zero = attributes.onThisPhone(sent.card.next!.at)
      do {
        _ = try Activity.request(attributes: attributes, content: ActivityContent(state: sent.card, staleDate: zero), pushType: nil)
        try String(Int(zero.timeIntervalSince1970)).write(to: URL.documentsDirectory.appending(path: "zero.txt"), atomically: true, encoding: .utf8)
        said = "Up"
      } catch {
        said = "Couldn't put it up: \(error)"
      }
    }
  }
}

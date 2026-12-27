import ActivityKit
import AppIntents
import SwiftUI
import UIKit
import WidgetKit

// Tonight's card: everyone's popcorn box in a front row along the bottom, with what's going on over it (the owner's choice, 27 December 2026,
// over a ticket). In the colors of the show's picture, as its page is.

struct TonightsCard: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: CardAttributes.self) { context in
      FrontRow(attributes: context.attributes, state: context.state, stale: context.isStale)
        .activityBackgroundTint(Color(hex: context.state.colors.page))
        .activitySystemActionForegroundColor(Color(hex: context.state.colors.ink))
        .widgetURL(together)
    } dynamicIsland: { context in
      let (attributes, state) = (context.attributes, context.state)
      let face = state.shown(context.isStale)
      // The island is always black, and every color here reads on it but the page's own.
      let colors = state.colors.onBlack
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          BoxPicture(person: face.row.first, width: 34).padding(.leading, 6)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Big(attributes: attributes, face: face, size: 26).foregroundStyle(Color(hex: colors.title)).padding(.trailing, 6)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Opened(attributes: attributes, state: state, face: face, colors: colors)
        }
      } compactLeading: {
        BoxPicture(person: face.row.first, width: 21)
      } compactTrailing: {
        Group {
          if face.hasBig { Big(attributes: attributes, face: face, size: 16).frame(width: 50) } else { Text(face.count).font(.bagel(15)) }
        }
        .foregroundStyle(Color(hex: colors.title))
      } minimal: {
        BoxPicture(person: face.row.first, width: 19)
      }
      .widgetURL(together)
      .keylineTint(Color(hex: colors.title))
    }
  }
}
private let together = URL(string: "popcornheads://together")

/// The lower part of the Dynamic Island when it's held down.
struct Opened: View {
  let attributes: CardAttributes
  let state: CardAttributes.ContentState
  let face: CardAttributes.Face
  let colors: CardAttributes.Colors

  var body: some View {
    HStack(alignment: .center, spacing: 10) {
      VStack(alignment: .leading, spacing: 2) {
        Text(face.head).font(.archivo(16, bold: true))
        Text(face.sub).font(.archivo(14)).lineLimit(2)
      }
      Spacer(minLength: 0)
      CardButton(attributes: attributes, state: state, face: face, colors: colors)
    }
    .foregroundStyle(Color(hex: colors.ink))
    .padding(.horizontal, 6)
  }
}

struct FrontRow: View {
  let attributes: CardAttributes
  let state: CardAttributes.ContentState
  let stale: Bool

  /// The most iOS gives a card on the Lock Screen.
  private let height: CGFloat = 160
  private let buttonWidth: CGFloat = 108

  var body: some View {
    let face = state.shown(stale)
    GeometryReader { space in
      ZStack(alignment: .topLeading) {
        row(face, room: space.size.width - 12 - (face.button == nil ? 12 : buttonWidth + 24))
          .padding(.leading, 12)
          .frame(width: space.size.width, height: height, alignment: .bottomLeading)
        HStack(alignment: .top, spacing: 10) {
          VStack(alignment: .leading, spacing: 3) {
            Text(face.head).font(.bagel(21)).foregroundStyle(Color(hex: state.colors.title)).lineLimit(1).minimumScaleFactor(0.7)
            Text(face.sub).font(.archivo(15)).lineLimit(2).minimumScaleFactor(0.8)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          if face.hasBig {
            // The countdown is the one thing to read from across a room.
            Big(attributes: attributes, face: face, size: face.until == nil ? 38 : 58)
              .foregroundStyle(Color(hex: state.colors.ink))
              .frame(width: face.until == nil ? 112 : 142, alignment: .trailing)
          }
        }
        .padding(EdgeInsets(top: 13, leading: 18, bottom: 0, trailing: 18))
        CardButton(attributes: attributes, state: state, face: face, colors: state.colors)
          .padding([.trailing, .bottom], 14)
          .frame(width: space.size.width, height: height, alignment: .bottomTrailing)
      }
    }
    .foregroundStyle(Color(hex: state.colors.ink))
    .frame(height: height)
    .clipped()
  }

  /// Side by side, a little over each other, with their feet below the edge. The more there are, the smaller and closer.
  private func row(_ face: CardAttributes.Face, room: CGFloat) -> some View {
    let n = CGFloat(max(1, face.row.count))
    let over: CGFloat = n > 4 ? 0.25 : 0.1
    let width = min(62, room / (n - (n - 1) * over))
    return HStack(spacing: -width * over) {
      ForEach(Array(face.row.enumerated()), id: \.offset) { BoxPicture(person: $1, width: width) }
    }
    .offset(y: width * BoxPicture.tall * 0.17)
    .accessibilityHidden(true)
  }
}

/// The time, in big letters. iOS keeps a countdown and a clock going by itself.
struct Big: View {
  let attributes: CardAttributes
  let face: CardAttributes.Face
  let size: CGFloat

  var body: some View {
    Group {
      if let until = face.until {
        let zero = attributes.onThisPhone(until)
        Text(timerInterval: zero.addingTimeInterval(-60)...zero, countsDown: true, showsHours: false)
      } else if let since = face.since {
        let start = attributes.onThisPhone(since)
        Text(timerInterval: start...start.addingTimeInterval(12 * 3600), countsDown: false)
      } else {
        Text(face.text ?? "")
      }
    }
    .font(.bagel(size).monospacedDigit())
    // A clock takes all the room it's given, so it has to be told which side it's on.
    .multilineTextAlignment(.trailing)
    .lineLimit(1)
    .minimumScaleFactor(0.5)
  }
}

struct CardButton: View {
  let attributes: CardAttributes
  let state: CardAttributes.ContentState
  let face: CardAttributes.Face
  let colors: CardAttributes.Colors

  var body: some View {
    if let tap = face.button {
      // Pressed in, once you're ready: an outline around the same words.
      let on = tap.does == "unready"
      Button(intent: CardTap(attributes, state, does: tap.does)) {
        Text(tap.label)
          .font(.archivo(15, bold: true))
          .multilineTextAlignment(.center)
          .lineLimit(2)
          .minimumScaleFactor(0.8)
          .foregroundStyle(Color(hex: on ? colors.main : tap.main ? colors.onMain : colors.ink))
          .padding(.horizontal, 8)
          .frame(width: 108, height: 46)
          .background(Capsule().fill(Color(hex: on ? colors.page : tap.main ? colors.main : colors.soft)))
          .overlay(Capsule().strokeBorder(Color(hex: colors.main), lineWidth: on ? 3 : 0))
      }
      .buttonStyle(.plain)
    }
  }
}

/// Somebody's popcorn box, drawn by the site's own code (scripts/draw.mjs).
struct BoxPicture: View {
  static let tall: CGFloat = 168 / 124
  let person: CardAttributes.Person?
  let width: CGFloat

  var body: some View {
    if let person, let picture = UIImage(named: "box\(person.box < 0 ? "-guest" : "\(person.box)")-\(person.mood)") {
      Image(uiImage: picture).resizable().frame(width: width, height: width * Self.tall)
    }
  }
}

extension CardAttributes.ContentState {
  /// Once the moment comes that `next` is for, iOS draws this again and says it's stale.
  func shown(_ stale: Bool) -> CardAttributes.Face { stale ? next?.face ?? face : face }
}
extension CardAttributes.Face {
  var hasBig: Bool { text != nil || until != nil || since != nil }
  /// "2 of 4", for the small island while everyone gets ready.
  var count: String {
    guard button != nil else { return "" }
    return "\(row.filter { $0.mood == "in" }.count) of \(row.filter { $0.mood != "out" }.count)"
  }
}
extension CardAttributes.Colors {
  /// A page with dark writing has no color that reads on black, so then it's the app's own cream and yellow.
  var onBlack: CardAttributes.Colors {
    let dark = Color.light(title) < 0.35
    return .init(page: "#000000", ink: "#fff7e0", title: dark ? "#ffd27a" : title, soft: "#333333", main: dark ? "#ffd27a" : main, onMain: dark ? "#2b1020" : onMain)
  }
}
extension Font {
  static func bagel(_ size: CGFloat) -> Font { .custom("BagelFatOne-Regular", fixedSize: size) }
  static func archivo(_ size: CGFloat, bold: Bool = false) -> Font { .custom(bold ? "Archivo-Bold" : "Archivo-Regular", fixedSize: size) }
}
extension Color {
  private static func parts(_ hex: String) -> [Double] {
    let n = Int(hex.dropFirst(), radix: 16) ?? 0
    return [16, 8, 0].map { Double((n >> $0) & 255) / 255 }
  }
  init(hex: String) {
    let p = Self.parts(hex)
    self.init(.sRGB, red: p[0], green: p[1], blue: p[2])
  }
  /// Roughly how light it looks, from 0 to 1.
  static func light(_ hex: String) -> Double {
    let p = parts(hex)
    return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]
  }
}

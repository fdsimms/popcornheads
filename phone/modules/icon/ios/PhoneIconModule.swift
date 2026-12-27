import ExpoModulesCore
import UIKit

/// The app's icon. iOS only takes ones that were built into the app (plugins/withIcons.js puts them there), by name.
public class PhoneIconModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PhoneIcon")

    AsyncFunction("have") { () -> [String: Any?] in
      ["all": Array(Self.all.keys).sorted(), "now": UIApplication.shared.alternateIconName]
    }.runOnQueue(.main)

    AsyncFunction("put") { (name: String?, promise: Promise) in
      // iOS shows its message even when it's the same one again.
      guard UIApplication.shared.alternateIconName != name else { return promise.resolve() }
      UIApplication.shared.setAlternateIconName(name) { error in
        if let error { promise.reject("ERR_ICON", error.localizedDescription) } else { promise.resolve() }
      }
    }.runOnQueue(.main)
  }

  /// Xcode lists every icon in the app's Info.plist when it builds it.
  private static let all = (Bundle.main.object(forInfoDictionaryKey: "CFBundleIcons") as? [String: Any])?["CFBundleAlternateIcons"] as? [String: Any] ?? [:]
}

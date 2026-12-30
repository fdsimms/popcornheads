import ExpoModulesCore
import UIKit

/// A shake throws popcorn about on the site (web/src/shaking.ts). iOS would ask to undo the last thing somebody typed, over all of that. Three fingers swiped to the left still undo it.
public class PhoneShakeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PhoneShake")

    AsyncFunction("keep") { () -> Void in
      UIApplication.shared.applicationSupportsShakeToEdit = false
    }.runOnQueue(.main)
  }
}

import { requireNativeModule } from "expo";

/** ios/PhoneShakeModule.swift. */
export const PhoneShake = requireNativeModule<{
  /** From now on a shake is the site's, and iOS doesn't offer to undo what was typed last. */
  keep(): Promise<void>;
}>("PhoneShake");

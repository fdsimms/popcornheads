import { requireNativeModule } from "expo";

/** ios/PhoneIconModule.swift. */
export const PhoneIcon = requireNativeModule<{
  /** The names of the icons that are built into this version of the app, and the one it has on now. Null is the usual one. */
  have(): Promise<{ all: string[]; now: string | null }>;
  /** Changes it. iOS shows a message that says so, every time. */
  put(name: string | null): Promise<void>;
}>("PhoneIcon");

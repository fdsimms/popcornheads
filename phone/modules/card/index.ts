import { requireNativeModule } from "expo";

/** ios/PhoneCardModule.swift. */
export const PhoneCard = requireNativeModule<{
  /** Puts a card up, or brings the one for that night up to date. `card` is what the server's /api/cards answered with, as JSON. */
  put(server: string, card: string): Promise<void>;
  /** There's no night to show a card for. */
  takeDown(): Promise<void>;
}>("PhoneCard");

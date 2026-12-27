#!/bin/bash
# Reads what the server sends with the card's own Swift, and takes pictures of every card in the simulator. On a Mac with Xcode:
#   phone/check/run.sh [where to put the pictures]
# It takes a couple of minutes, because it compiles only the card and not the whole app.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-check/out}"
mkdir -p "$OUT"
APP="$(mktemp -d)/Check.app"
EXT="$APP/PlugIns/CheckCard.appex"
mkdir -p "$EXT"
ID=com.fdsimms.popcornheads.check
CARD=(modules/card/ios/Card.swift targets/card/TonightsCard.swift)

swift() { xcrun --sdk iphonesimulator swiftc -target "$(uname -m)-apple-ios17.2-simulator" -swift-version 5 -parse-as-library "$@"; }
swift -module-name Check "${CARD[@]}" check/Check.swift -o "$APP/Check"
swift -module-name CheckCard -application-extension -Xlinker -e -Xlinker _NSExtensionMain "${CARD[@]}" targets/card/CardBundle.swift -o "$EXT/CheckCard"

plist() { # where, name, id, kind, and anything else
  cat > "$1/Info.plist" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>$2</string>
<key>CFBundleName</key><string>$2</string>
<key>CFBundleDisplayName</key><string>$2</string>
<key>CFBundleIdentifier</key><string>$3</string>
<key>CFBundlePackageType</key><string>$4</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleSupportedPlatforms</key><array><string>iPhoneSimulator</string></array>
<key>MinimumOSVersion</key><string>17.2</string>
<key>UIDeviceFamily</key><array><integer>1</integer></array>
<key>UIAppFonts</key><array><string>BagelFatOne-Regular.ttf</string><string>Archivo-Regular.ttf</string><string>Archivo-Bold.ttf</string></array>
$5
</dict></plist>
XML
  cp targets/card/fonts/*.ttf targets/card/boxes/*.png "$1/"
}
plist "$APP" Check "$ID" APPL '<key>LSRequiresIPhoneOS</key><true/><key>UILaunchScreen</key><dict/><key>NSSupportsLiveActivities</key><true/>'
plist "$EXT" CheckCard "$ID.card" 'XPC!' '<key>NSExtension</key><dict><key>NSExtensionPointIdentifier</key><string>com.apple.widgetkit-extension</string></dict>'
cp check/cards.json "$APP/"
codesign --force --sign - "$EXT"
codesign --force --sign - "$APP"

# The newest iPhone with a Dynamic Island.
PHONE=$(xcrun simctl list devices available | grep -E "iPhone [0-9]+ Pro \(" | tail -1 | grep -oE "[0-9A-F-]{36}" || true)
[ -n "$PHONE" ] || { echo "There's no simulator of an iPhone Pro on this Mac. Add one in Xcode, then run this again."; exit 1; }
xcrun simctl bootstatus "$PHONE" -b > /dev/null
xcrun simctl install "$PHONE" "$APP"
launch() { xcrun simctl launch --terminate-running-process "$PHONE" "$ID" "$@"; }
picture() { xcrun simctl io "$PHONE" screenshot "$OUT/$1.png"; }
wrote() { cat "$(xcrun simctl get_app_container "$PHONE" "$ID" data)/Documents/$1.txt"; }

for page in 0 1 2; do
  launch --page $page
  sleep 4
  picture "cards-$page"
done
READ=$(wrote read)
echo "$READ"
case "$READ" in "READ "*) ;; *) echo "Card.swift doesn't fit what the server sends."; exit 1 ;; esac
for page in 0 1; do
  launch --island $page
  sleep 4
  picture "opened-$page"
done

# A real countdown, while another app is open. Each picture is named after how many seconds before or after 0 it's from. The simulator doesn't show the
# Lock Screen, or what a card does when it lights up the screen.
launch --live 3
sleep 3
xcrun simctl launch "$PHONE" com.apple.Preferences
ZERO=$(wrote zero)
for after in -12 -6 -3 -1 2 6 12 30 60 90; do
  while [ $(($(date +%s) - ZERO)) -lt $after ]; do sleep 0.2; done
  NOW=$(($(date +%s) - ZERO))
  if [ $NOW -lt 0 ]; then picture "live-before-$((-NOW))"; else picture "live-after-$NOW"; fi
done

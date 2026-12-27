#!/bin/sh
# The build for TestFlight, made on this Mac (eas build --local). The .ipa goes to the folder the owner's other apps use, named
# <date>_<time>_popcornheads.ipa, so the newest build sorts last. Set IOS_BUILDS_DIR to use a folder other than ~/Builds.
# Extra arguments go to eas (e.g. --clear-cache).
set -e
DIR="${IOS_BUILDS_DIR:-$HOME/Builds}"
mkdir -p "$DIR"
OUT="$DIR/$(date +%Y-%m-%d_%H%M)_popcornheads.ipa"
# Pinned, because eas-cli needs the eas-cli-local-build-plugin of the same version, which can reach npm later.
npx eas-cli@28.5.0 build --platform ios --profile production --local --output "$OUT" "$@"
echo "Build saved to $OUT"
echo "To send it to TestFlight: npx eas-cli@latest submit --platform ios --path \"$OUT\""

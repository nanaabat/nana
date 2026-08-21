#!/usr/bin/env bash
# Build II.I Phone IPA on a Mac (GitHub macos runner = virtual Mac).
# Unsigned IPA is for Sideloadly / AltStore re-sign. Optional Apple cert secrets produce a signed IPA.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ORIGIN="${ESI_II1_PHONE_ORIGIN:-https://m7k9n2.tryesi.com}"
ORIGIN="${ORIGIN%/}"
export ESI_II1_PHONE_ORIGIN="$ORIGIN"

echo "II.I Phone origin: $ORIGIN"

if [[ ! -d ios/App ]]; then
  echo "Adding Capacitor iOS platform..."
  npx cap add ios
fi

npx cap sync ios

cd ios/App

if [[ -f Podfile ]]; then
  pod install --repo-update
fi

ARCHIVE_PATH="$ROOT/ios/App/build/App.xcarchive"
IPA_DIR="$ROOT/dist"
IPA_PATH="$IPA_DIR/II.I-Phone.ipa"
mkdir -p "$ROOT/ios/App/build" "$IPA_DIR"

XCODE_EXTRA=(
  CODE_SIGN_IDENTITY="-"
  CODE_SIGNING_REQUIRED=NO
  CODE_SIGNING_ALLOWED=NO
)

if [[ -n "${ESI_IOS_TEAM_ID:-}" && -n "${ESI_IOS_BUILD_CERTIFICATE_BASE64:-}" ]]; then
  echo "Apple signing secrets present; building signed archive."
  KEYCHAIN_PATH="${RUNNER_TEMP:-/tmp}/ii1-ios.keychain-db"
  KEYCHAIN_PASSWORD="$(openssl rand -base64 24)"
  CERT_PATH="${RUNNER_TEMP:-/tmp}/ii1-ios.p12"
  PROFILE_PATH="${RUNNER_TEMP:-/tmp}/ii1-ios.mobileprovision"

  echo "$ESI_IOS_BUILD_CERTIFICATE_BASE64" | base64 --decode > "$CERT_PATH"
  security create-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN_PATH"
  security set-keychain-settings -lut 21600 "$KEYCHAIN_PATH"
  security unlock-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN_PATH"
  security import "$CERT_PATH" -P "${ESI_IOS_P12_PASSWORD:-}" -A -t cert -f pkcs12 -k "$KEYCHAIN_PATH"
  security list-keychain -d user -s "$KEYCHAIN_PATH"

  if [[ -n "${ESI_IOS_PROVISIONING_PROFILE_BASE64:-}" ]]; then
    echo "$ESI_IOS_PROVISIONING_PROFILE_BASE64" | base64 --decode > "$PROFILE_PATH"
    mkdir -p "$HOME/Library/MobileDevice/Provisioning Profiles"
    PROFILE_UUID="$(/usr/libexec/PlistBuddy -c 'Print UUID' /dev/stdin <<< "$(security cms -D -i "$PROFILE_PATH")")"
    cp "$PROFILE_PATH" "$HOME/Library/MobileDevice/Provisioning Profiles/${PROFILE_UUID}.mobileprovision"
  fi

  XCODE_EXTRA=(
    DEVELOPMENT_TEAM="$ESI_IOS_TEAM_ID"
    CODE_SIGN_STYLE=Manual
  )
fi

echo "Archiving App scheme for iphoneos..."
xcodebuild \
  -workspace App.xcworkspace \
  -scheme App \
  -configuration Release \
  -sdk iphoneos \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE_PATH" \
  clean archive \
  "${XCODE_EXTRA[@]}"

APP_PATH="$(find "$ARCHIVE_PATH/Products/Applications" -name '*.app' -maxdepth 1 | head -n 1)"
if [[ -z "$APP_PATH" || ! -d "$APP_PATH" ]]; then
  echo "No .app found in archive"
  exit 1
fi

TMP_PAYLOAD="$ROOT/ios/App/build/Payload"
rm -rf "$TMP_PAYLOAD"
mkdir -p "$TMP_PAYLOAD"
cp -R "$APP_PATH" "$TMP_PAYLOAD/"
(
  cd "$ROOT/ios/App/build"
  zip -qry "$IPA_PATH" Payload
)

ls -la "$IPA_PATH"
echo "Wrote $IPA_PATH"

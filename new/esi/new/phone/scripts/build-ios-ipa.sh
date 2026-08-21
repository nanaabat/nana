#!/usr/bin/env bash
# Build II.I Phone IPA on a Mac (GitHub macos runner = virtual Mac).
#
# Modes (first match wins):
# 1) App Store Connect API key (+ team id): signed App Store IPA (TestFlight-ready)
# 2) Distribution .p12 + provisioning profile (+ team id): signed manual IPA
# 3) Otherwise: unsigned IPA for Sideloadly / AltStore re-sign
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ORIGIN="${ESI_II1_PHONE_ORIGIN:-https://m7k9n2.tryesi.com}"
ORIGIN="${ORIGIN%/}"
export ESI_II1_PHONE_ORIGIN="$ORIGIN"
BUNDLE_ID="${ESI_IOS_BUNDLE_ID:-com.esi.ii1}"
TEAM_ID="${ESI_IOS_TEAM_ID:-}"

echo "II.I Phone origin: $ORIGIN"
echo "Bundle id: $BUNDLE_ID"

if [[ ! -d ios/App ]]; then
  echo "Adding Capacitor iOS platform..."
  npx cap add ios
fi

npx cap sync ios

cd ios/App

if [[ -f Podfile ]]; then
  pod install --repo-update
fi

# Keep Capacitor product id aligned with App Store Connect.
if [[ -f App/Info.plist ]]; then
  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier $BUNDLE_ID" App/Info.plist 2>/dev/null \
    || /usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string $BUNDLE_ID" App/Info.plist
fi

ARCHIVE_PATH="$ROOT/ios/App/build/App.xcarchive"
EXPORT_PATH="$ROOT/ios/App/build/export"
IPA_DIR="$ROOT/dist"
IPA_PATH="$IPA_DIR/II.I-Phone.ipa"
EXPORT_PLIST="$ROOT/ios/App/build/ExportOptions.plist"
mkdir -p "$ROOT/ios/App/build" "$IPA_DIR"

SIGNED=0
ASC_KEY_PATH=""
ASC_KEY_DIR=""

cleanup() {
  if [[ -n "${KEYCHAIN_PATH:-}" && -f "${KEYCHAIN_PATH:-}" ]]; then
    security delete-keychain "$KEYCHAIN_PATH" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

write_export_plist() {
  local method="$1"
  local signing_style="$2"
  cat > "$EXPORT_PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>${method}</string>
  <key>signingStyle</key>
  <string>${signing_style}</string>
  <key>teamID</key>
  <string>${TEAM_ID}</string>
  <key>uploadSymbols</key>
  <true/>
  <key>compileBitcode</key>
  <false/>
  <key>destination</key>
  <string>export</string>
  <key>signingCertificate</key>
  <string>Apple Distribution</string>
  <key>stripSwiftSymbols</key>
  <true/>
</dict>
</plist>
EOF
}

setup_asc_api_key() {
  ASC_KEY_DIR="${RUNNER_TEMP:-/tmp}/ii1-asc-keys"
  mkdir -p "$ASC_KEY_DIR"
  ASC_KEY_PATH="$ASC_KEY_DIR/AuthKey_${ESI_IOS_ASC_KEY_ID}.p8"
  echo "$ESI_IOS_ASC_KEY_P8_BASE64" | base64 --decode > "$ASC_KEY_PATH"
  chmod 600 "$ASC_KEY_PATH"
  export API_PRIVATE_KEYS_DIR="$ASC_KEY_DIR"
}

if [[ -n "$TEAM_ID" && -n "${ESI_IOS_ASC_KEY_ID:-}" && -n "${ESI_IOS_ASC_ISSUER_ID:-}" && -n "${ESI_IOS_ASC_KEY_P8_BASE64:-}" ]]; then
  echo "App Store Connect API key present; building signed App Store archive."
  SIGNED=1
  setup_asc_api_key
  write_export_plist "app-store-connect" "automatic"

  xcodebuild \
    -workspace App.xcworkspace \
    -scheme App \
    -configuration Release \
    -sdk iphoneos \
    -destination 'generic/platform=iOS' \
    -archivePath "$ARCHIVE_PATH" \
    clean archive \
    DEVELOPMENT_TEAM="$TEAM_ID" \
    CODE_SIGN_STYLE=Automatic \
    PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID" \
    -allowProvisioningUpdates \
    -authenticationKeyPath "$ASC_KEY_PATH" \
    -authenticationKeyID "$ESI_IOS_ASC_KEY_ID" \
    -authenticationKeyIssuerID "$ESI_IOS_ASC_ISSUER_ID"

  rm -rf "$EXPORT_PATH"
  mkdir -p "$EXPORT_PATH"
  xcodebuild \
    -exportArchive \
    -archivePath "$ARCHIVE_PATH" \
    -exportPath "$EXPORT_PATH" \
    -exportOptionsPlist "$EXPORT_PLIST" \
    -allowProvisioningUpdates \
    -authenticationKeyPath "$ASC_KEY_PATH" \
    -authenticationKeyID "$ESI_IOS_ASC_KEY_ID" \
    -authenticationKeyIssuerID "$ESI_IOS_ASC_ISSUER_ID"

  EXPORTED_IPA="$(find "$EXPORT_PATH" -name '*.ipa' -maxdepth 1 | head -n 1)"
  if [[ -z "$EXPORTED_IPA" ]]; then
    echo "Signed export produced no IPA"
    exit 1
  fi
  cp "$EXPORTED_IPA" "$IPA_PATH"
  echo "signed=1" > "$IPA_DIR/ii1-ios-build.meta"
  echo "mode=asc-api" >> "$IPA_DIR/ii1-ios-build.meta"

elif [[ -n "$TEAM_ID" && -n "${ESI_IOS_BUILD_CERTIFICATE_BASE64:-}" && -n "${ESI_IOS_PROVISIONING_PROFILE_BASE64:-}" ]]; then
  echo "Distribution certificate + profile present; building signed manual archive."
  SIGNED=1
  KEYCHAIN_PATH="${RUNNER_TEMP:-/tmp}/ii1-ios.keychain-db"
  KEYCHAIN_PASSWORD="$(openssl rand -base64 24)"
  CERT_PATH="${RUNNER_TEMP:-/tmp}/ii1-ios.p12"
  PROFILE_PATH="${RUNNER_TEMP:-/tmp}/ii1-ios.mobileprovision"

  echo "$ESI_IOS_BUILD_CERTIFICATE_BASE64" | base64 --decode > "$CERT_PATH"
  security create-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN_PATH"
  security set-keychain-settings -lut 21600 "$KEYCHAIN_PATH"
  security unlock-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN_PATH"
  security import "$CERT_PATH" -P "${ESI_IOS_P12_PASSWORD:-}" -A -t cert -f pkcs12 -k "$KEYCHAIN_PATH"
  security set-key-partition-list -S apple-tool:,apple: -s -k "$KEYCHAIN_PASSWORD" "$KEYCHAIN_PATH"
  security list-keychain -d user -s "$KEYCHAIN_PATH"

  echo "$ESI_IOS_PROVISIONING_PROFILE_BASE64" | base64 --decode > "$PROFILE_PATH"
  mkdir -p "$HOME/Library/MobileDevice/Provisioning Profiles"
  PROFILE_UUID="$(/usr/libexec/PlistBuddy -c 'Print UUID' /dev/stdin <<< "$(security cms -D -i "$PROFILE_PATH")")"
  cp "$PROFILE_PATH" "$HOME/Library/MobileDevice/Provisioning Profiles/${PROFILE_UUID}.mobileprovision"

  write_export_plist "app-store-connect" "manual"
  /usr/libexec/PlistBuddy -c "Add :provisioningProfiles dict" "$EXPORT_PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :provisioningProfiles:${BUNDLE_ID} string ${PROFILE_UUID}" "$EXPORT_PLIST" 2>/dev/null \
    || /usr/libexec/PlistBuddy -c "Set :provisioningProfiles:${BUNDLE_ID} ${PROFILE_UUID}" "$EXPORT_PLIST"

  xcodebuild \
    -workspace App.xcworkspace \
    -scheme App \
    -configuration Release \
    -sdk iphoneos \
    -destination 'generic/platform=iOS' \
    -archivePath "$ARCHIVE_PATH" \
    clean archive \
    DEVELOPMENT_TEAM="$TEAM_ID" \
    CODE_SIGN_STYLE=Manual \
    CODE_SIGN_IDENTITY="Apple Distribution" \
    PROVISIONING_PROFILE="$PROFILE_UUID" \
    PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID"

  rm -rf "$EXPORT_PATH"
  mkdir -p "$EXPORT_PATH"
  xcodebuild \
    -exportArchive \
    -archivePath "$ARCHIVE_PATH" \
    -exportPath "$EXPORT_PATH" \
    -exportOptionsPlist "$EXPORT_PLIST"

  EXPORTED_IPA="$(find "$EXPORT_PATH" -name '*.ipa' -maxdepth 1 | head -n 1)"
  if [[ -z "$EXPORTED_IPA" ]]; then
    echo "Signed export produced no IPA"
    exit 1
  fi
  cp "$EXPORTED_IPA" "$IPA_PATH"
  echo "signed=1" > "$IPA_DIR/ii1-ios-build.meta"
  echo "mode=manual-cert" >> "$IPA_DIR/ii1-ios-build.meta"

else
  echo "No Apple signing secrets; building unsigned IPA for Sideloadly / AltStore."
  xcodebuild \
    -workspace App.xcworkspace \
    -scheme App \
    -configuration Release \
    -sdk iphoneos \
    -destination 'generic/platform=iOS' \
    -archivePath "$ARCHIVE_PATH" \
    clean archive \
    CODE_SIGN_IDENTITY="-" \
    CODE_SIGNING_REQUIRED=NO \
    CODE_SIGNING_ALLOWED=NO \
    PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID"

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
  echo "signed=0" > "$IPA_DIR/ii1-ios-build.meta"
  echo "mode=unsigned" >> "$IPA_DIR/ii1-ios-build.meta"
fi

ls -la "$IPA_PATH"
echo "Wrote $IPA_PATH (signed=$SIGNED)"

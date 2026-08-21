#!/usr/bin/env bash
# Upload a signed II.I Phone IPA to App Store Connect (TestFlight).
# Requires ESI_IOS_ASC_KEY_ID, ESI_IOS_ASC_ISSUER_ID, ESI_IOS_ASC_KEY_P8_BASE64.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IPA_PATH="${1:-$ROOT/dist/II.I-Phone.ipa}"

if [[ ! -f "$IPA_PATH" ]]; then
  echo "Missing IPA: $IPA_PATH"
  exit 1
fi

if [[ ! -f "$ROOT/dist/ii1-ios-build.meta" ]] || ! grep -q 'signed=1' "$ROOT/dist/ii1-ios-build.meta"; then
  echo "IPA is not signed; skip TestFlight upload."
  exit 0
fi

if [[ -z "${ESI_IOS_ASC_KEY_ID:-}" || -z "${ESI_IOS_ASC_ISSUER_ID:-}" || -z "${ESI_IOS_ASC_KEY_P8_BASE64:-}" ]]; then
  echo "ASC API key secrets missing; skip TestFlight upload."
  exit 0
fi

ASC_KEY_DIR="${RUNNER_TEMP:-/tmp}/ii1-asc-keys-upload"
mkdir -p "$ASC_KEY_DIR"
ASC_KEY_PATH="$ASC_KEY_DIR/AuthKey_${ESI_IOS_ASC_KEY_ID}.p8"
echo "$ESI_IOS_ASC_KEY_P8_BASE64" | base64 --decode > "$ASC_KEY_PATH"
chmod 600 "$ASC_KEY_PATH"
export API_PRIVATE_KEYS_DIR="$ASC_KEY_DIR"

echo "Uploading $IPA_PATH to App Store Connect (TestFlight)..."
xcrun altool --upload-app \
  --type ios \
  --file "$IPA_PATH" \
  --apiKey "$ESI_IOS_ASC_KEY_ID" \
  --apiIssuer "$ESI_IOS_ASC_ISSUER_ID" \
  --verbose

echo "Upload started. Processing in App Store Connect can take several minutes before TestFlight shows the build."

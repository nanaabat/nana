/**
 * On-device iPhone install helpers for II.I Phone.
 * Safari cannot install an unsigned IPA from a tap; Home Screen + AltStore are the paths that work on the phone.
 */

export function ii1IosHomeScreenSteps(): string[] {
  return [
    "Tap Share (square with an arrow up).",
    "Scroll and tap Add to Home Screen.",
    "Tap Add. Open the II.I icon.",
  ];
}

/** AltStore / SideStore can install from an HTTPS IPA URL on the phone (after AltStore is set up once). */
export function ii1AltStoreInstallUrl(absoluteIpaDownloadUrl: string): string {
  const trimmed = absoluteIpaDownloadUrl.trim();
  return `altstore://install?url=${encodeURIComponent(trimmed)}`;
}

export function ii1IosIpaDownloadUrl(origin: string): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/api/phone/download/ios`;
}

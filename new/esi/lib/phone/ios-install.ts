/**
 * On-device iPhone install helpers for II.I Phone.
 * Safari cannot install an unsigned IPA from a tap; TestFlight / Home Screen / AltStore are the on-phone paths.
 */

export function ii1IosHomeScreenSteps(): string[] {
  return [
    "Tap Share (square with an arrow up).",
    "Scroll and tap Add to Home Screen.",
    "Tap Add. Open the II.I icon.",
  ];
}

/** Public TestFlight invite URL from Vercel (set after ASC publishes a build). */
export function ii1TestFlightUrlFromEnv(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>,
): string | null {
  const url = (env.NEXT_PUBLIC_ESI_II1_TESTFLIGHT_URL || "").trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    if (
      !parsed.hostname.endsWith("testflight.apple.com") &&
      parsed.hostname !== "apps.apple.com"
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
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

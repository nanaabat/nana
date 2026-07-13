/**
 * Primary OOO Core hosts per ESI web tier.
 * Render is canonical; Fly (`*.fly.dev`) is legacy/alternate only.
 * Never cross-wire: test web → test Core, prod web → main Core.
 */

export const OOO_TEST_CORE_HOST = "ooo-esi-test.onrender.com";
export const OOO_MAIN_CORE_HOST = "ooo-esi-main.onrender.com";

export const OOO_TEST_CORE_URL = `https://${OOO_TEST_CORE_HOST}`;
export const OOO_MAIN_CORE_URL = `https://${OOO_MAIN_CORE_HOST}`;

/** Legacy Fly host — do not use as default for new env sync. */
export const OOO_TEST_CORE_FLY_URL = "https://ooo-esi-test.fly.dev";

export type OooCoreTier = "test" | "main";

export function primaryOooCoreUrl(tier: OooCoreTier): string {
  return tier === "main" ? OOO_MAIN_CORE_URL : OOO_TEST_CORE_URL;
}

export function isPrimaryOooCoreUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return host === OOO_TEST_CORE_HOST || host === OOO_MAIN_CORE_HOST;
  } catch {
    return false;
  }
}

/**
 * Primary OOO Core hosts per ESI web tier.
 * AWS (tryesi.com subdomains) is canonical; Render/Fly are legacy/rollback only.
 * Never cross-wire: test web → test Core, prod web → main Core.
 */

export const OOO_TEST_CORE_HOST = "ooo-esi-test.tryesi.com";
export const OOO_MAIN_CORE_HOST = "ooo-esi-main.tryesi.com";

export const OOO_TEST_CORE_URL = `https://${OOO_TEST_CORE_HOST}`;
export const OOO_MAIN_CORE_URL = `https://${OOO_MAIN_CORE_HOST}`;

/** Legacy Render hosts — keep warm briefly after cutover for rollback only. */
export const OOO_TEST_CORE_RENDER_URL = "https://ooo-esi-test.onrender.com";
export const OOO_MAIN_CORE_RENDER_URL = "https://ooo-esi-main.onrender.com";

/** Legacy Fly host — do not use as default for new env sync. */
export const OOO_TEST_CORE_FLY_URL = "https://ooo-esi-test.fly.dev";

export type OooCoreTier = "test" | "main";

export function primaryOooCoreUrl(tier: OooCoreTier): string {
  return tier === "main" ? OOO_MAIN_CORE_URL : OOO_TEST_CORE_URL;
}

const DOUD_OOO_HOSTS = new Set(["ooo.wedoudin.com", "ooo-test.wedoudin.com"]);

export function isPrimaryOooCoreUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return host === OOO_TEST_CORE_HOST || host === OOO_MAIN_CORE_HOST || DOUD_OOO_HOSTS.has(host);
  } catch {
    return false;
  }
}

import { isVaultProductHost } from "@/lib/config/public-hosts";
import { sanitizeLoginNext } from "@/lib/auth/login-next-path";

export const VAULT_HOME_PATH = "/projects?tab=verse";

/** Preserve deep links; a missing destination on Vault always opens its phone home. */
export function productLoginDestination(host: string | null | undefined, ...candidates: Array<string | null | undefined>): string {
  for (const candidate of candidates) {
    const safe = sanitizeLoginNext(candidate);
    if (safe) return safe;
  }
  return isVaultProductHost(host) ? VAULT_HOME_PATH : "/workspace";
}

/**
 * Where a public vault was opened from, so its Back returns to that feed instead of
 * jumping to the owner profile. Session-scoped: a fresh tab falls back to the profile.
 * The mark names the vault it led to, so a different vault opened later never borrows it.
 */
const FROM_KEY = "esi-vault-from";
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

type VaultFrom = { path: string; to: string; at: number };

function here(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function linkTarget(event?: { target?: EventTarget | null }): string | null {
  const node = event?.target;
  if (!node || typeof (node as Element).closest !== "function") return null;
  const anchor = (node as Element).closest("a[href]") as HTMLAnchorElement | null;
  if (!anchor) return null;
  try {
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) return null;
    return url.pathname;
  } catch {
    return null;
  }
}

/** Call from a vault link click. Clicks that are not on a same-site link leave the mark alone. */
export function markVaultOpenedFrom(event?: { target?: EventTarget | null }): void {
  if (typeof window === "undefined") return;
  const to = linkTarget(event);
  if (!to || to === window.location.pathname) return;
  try {
    const from: VaultFrom = { path: here(), to, at: Date.now() };
    sessionStorage.setItem(FROM_KEY, JSON.stringify(from));
  } catch {
    /* private mode */
  }
}

/** The feed path to go back to, or null when this vault was opened cold. */
export function vaultReturnPath(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(FROM_KEY);
    if (!raw) return null;
    const from = JSON.parse(raw) as Partial<VaultFrom>;
    if (typeof from.path !== "string" || typeof from.at !== "number") return null;
    if (typeof from.to !== "string" || from.to !== window.location.pathname) return null;
    if (Date.now() - from.at > MAX_AGE_MS) return null;
    if (from.path === here()) return null;
    return from.path;
  } catch {
    return null;
  }
}

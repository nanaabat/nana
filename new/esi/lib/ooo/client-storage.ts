/** localStorage keys for OOO UI preferences (client only). */

/** Global scope when no vault is selected (studio default). */
export const ESI_GLOBAL_VAULT_ID = "esi-global";

const ENGINE_PROFILE_KEY = "esi_ooo_engine_profile";

export function engineProfileStorageKey(projectId: string): string {
  return `${ENGINE_PROFILE_KEY}:${projectId}`;
}

export function readStoredEngineProfileId(projectId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(engineProfileStorageKey(projectId));
  } catch {
    return null;
  }
}

export function writeStoredEngineProfileId(projectId: string, profileId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(engineProfileStorageKey(projectId), profileId);
  } catch {
    /* ignore quota */
  }
}

export const OOO_SESSION_STORAGE_KEY = "esi_ooo_session_cache";

export function readCachedOooSession(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(OOO_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeCachedOooSession(json: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(OOO_SESSION_STORAGE_KEY, json);
  } catch {
    /* ignore */
  }
}

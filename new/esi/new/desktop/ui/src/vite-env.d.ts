/// <reference types="vite/client" />

interface EsiDesktopApiShape {
  getWebBaseUrl: () => Promise<string>;
  getInfo: () => Promise<{
    app?: { version?: string | null; releaseDate?: string | null };
  }>;
  /** Returns `{ ok: true, authUrl, ... }` on success; `{ ok: false, error, details }` on API failure (IPC-safe). */
  startAuth: (payload: {
    device_id: string;
    exchange_key_hash: string;
  }) => Promise<
    | { ok: true; authUrl?: string | null; auth_url?: string | null; expiresAt?: string | null; exchange_key_hash?: string | null }
    | { ok: false; status?: number; error?: string; details?: unknown }
  >;
  exchangeAuth: (payload: {
    exchange_key: string;
    device_id: string;
  }) => Promise<{
    token?: string;
    user_id?: string | null;
  }>;
  claimPairing: (payload: {
    token: string | null;
    pairing_code: string;
    device_name?: string | null;
    device_id?: string | null;
  }) => Promise<{ project_id?: string }>;
  fetchWebProfile?: (payload: {
    token: string;
  }) => Promise<{
    ok: boolean;
    displayName?: string;
    email?: string;
    ownerHandle?: string;
    error?: string;
    status?: number;
  }>;
  openExternal: (url: string) => Promise<void>;
}

declare global {
  interface Window {
    esiDesktopApi: EsiDesktopApiShape;
  }
}

export {};

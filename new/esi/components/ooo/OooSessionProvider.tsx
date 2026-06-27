"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { OooEngineProfile } from "@/lib/ooo/engine-profiles";
import type { OooSessionPayload } from "@/lib/ooo/session";
import {
  readCachedOooSession,
  writeCachedOooSession,
} from "@/lib/ooo/client-storage";

type OooSessionContextValue = {
  session: OooSessionPayload | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getProfile: (id: string) => OooEngineProfile | undefined;
};

const OooSessionContext = createContext<OooSessionContextValue | null>(null);

export function OooSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<OooSessionPayload | null>(() => {
    const cached = readCachedOooSession();
    if (!cached) return null;
    try {
      return JSON.parse(cached) as OooSessionPayload;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(!session);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ooo/session", {
        credentials: "include",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as OooSessionPayload & {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setSession(null);
        setError(data.message ?? data.error ?? "Could not load OOO session");
        return;
      }
      setSession(data);
      writeCachedOooSession(JSON.stringify(data));
    } catch {
      setError("Could not reach OOO session");
    } finally {
      setLoading(false);
    }
  }, []);

  const pathname = usePathname();

  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);

  const getProfile = useCallback(
    (id: string) => session?.engine_profiles.find((p) => p.id === id),
    [session]
  );

  const value = useMemo(
    () => ({ session, loading, error, refresh, getProfile }),
    [session, loading, error, refresh, getProfile]
  );

  return <OooSessionContext.Provider value={value}>{children}</OooSessionContext.Provider>;
}

export function useOooSession(): OooSessionContextValue {
  const ctx = useContext(OooSessionContext);
  if (!ctx) {
    throw new Error("useOooSession must be used within OooSessionProvider");
  }
  return ctx;
}

/** Optional hook for components that may render outside provider (landing). */
export function useOooSessionOptional(): OooSessionContextValue | null {
  return useContext(OooSessionContext);
}

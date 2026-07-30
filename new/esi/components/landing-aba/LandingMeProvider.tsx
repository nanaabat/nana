"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { NavUserPayload } from "@/lib/auth/nav-user";

type LandingMeState = {
  me: NavUserPayload | null;
  /** True after the first /api/me attempt finishes (ok or 401). */
  ready: boolean;
};

const LandingMeContext = createContext<LandingMeState>({
  me: null,
  ready: false,
});

export function LandingMeProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<NavUserPayload | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: NavUserPayload | null) => {
        if (cancelled) return;
        setMe(data);
      })
      .catch(() => {
        if (!cancelled) setMe(null);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => ({ me, ready }), [me, ready]);
  return (
    <LandingMeContext.Provider value={value}>{children}</LandingMeContext.Provider>
  );
}

export function useLandingMe() {
  return useContext(LandingMeContext);
}

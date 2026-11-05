"use client";

import { useEffect, useState } from "react";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

/**
 * Doud clips play in the dark theme only.
 * The first paint stays still so server HTML and hydration match.
 */
export function useDarkThemeMotion(): boolean {
  const theme = useEsiTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready && theme === "dark";
}

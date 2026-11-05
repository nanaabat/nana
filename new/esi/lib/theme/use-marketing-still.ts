"use client";

import { useEffect, useState } from "react";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

/**
 * Light theme holds marketing motion. prefers-reduced-motion is unchanged
 * and still holds motion in dark theme; light is an additional stop.
 */
export function useMarketingStill() {
  const theme = useEsiTheme();
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduce(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  return theme === "light" || reduce;
}

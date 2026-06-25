"use client";

import { useEffect, useState } from "react";

/** Resolved --esi-tm-ink-solid for canvas/WebGL (Three.js lines, etc.). */
export function useTmInkSolid(fallback = "#ffffff"): string {
  const [color, setColor] = useState(fallback);

  useEffect(() => {
    const read = () => {
      const v = getComputedStyle(document.documentElement).getPropertyValue("--esi-tm-ink-solid").trim();
      if (v) setColor(v);
    };

    read();

    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-esi-theme"] });

    const mq = window.matchMedia("(prefers-color-scheme: light)");
    mq.addEventListener("change", read);

    return () => {
      obs.disconnect();
      mq.removeEventListener("change", read);
    };
  }, []);

  return color;
}

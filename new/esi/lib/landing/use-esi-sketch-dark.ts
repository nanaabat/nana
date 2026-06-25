"use client";

import { useEffect, useState } from "react";

/** Re-render fashion canvases when landing dark mode toggles. */
export function useEsiSketchDark() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const read = () => {
      setDark(document.documentElement.dataset.esiTheme === "dark");
    };
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-esi-theme"],
    });
    return () => obs.disconnect();
  }, []);

  return dark;
}

"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";

// Dark landing is heavy (3D + sketch canvases) — load it only when needed and
// never on the server, so light visitors pay none of its cost.
const AbaLanding = dynamic(
  () => import("@/components/landing-aba/AbaLanding").then((m) => ({ default: m.AbaLanding })),
  {
    ssr: false,
    loading: () => <div className="esi-aba-loading min-h-screen" aria-hidden />,
  },
);

/**
 * Picks the landing by resolved theme. SSR + first paint always render the light
 * design (matches the server output and is hidden pre-paint via CSS for dark
 * visitors). After mount, dark visitors swap to the lazy ABA landing, which also
 * unmounts the light tree so its effects never run.
 */
export function LandingThemeSwitch({ light }: { light: ReactNode }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const read = () => setDark(document.documentElement.dataset.esiTheme === "dark");
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-esi-theme"],
    });
    return () => obs.disconnect();
  }, []);

  if (dark) return <AbaLanding />;
  return <div className="esi-light-landing">{light}</div>;
}

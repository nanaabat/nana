"use client";

import { useEffect } from "react";

/** Keep fresh `/` visits at the hero; chapter hashes are handled by LandingFeatureStories. */
export function LandingHomeScroll() {
  useEffect(() => {
    const path = window.location.pathname;
    if (path !== "/" && path !== "") return;

    const prevRestoration = history.scrollRestoration;
    history.scrollRestoration = "manual";

    if (!window.location.hash) {
      window.scrollTo(0, 0);
    }

    return () => {
      history.scrollRestoration = prevRestoration;
    };
  }, []);

  return null;
}

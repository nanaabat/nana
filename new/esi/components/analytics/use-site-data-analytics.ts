"use client";

import { useEffect, useState } from "react";
import {
  SITE_DATA_CHOICE_EVENT,
  readSiteDataChoice,
  siteDataAnalyticsAllowed,
} from "@/lib/cookies/site-data-choice";

/** True when this host may send site-data analytics. Notice hosts wait for Accept. */
export function useSiteDataAnalyticsEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const sync = () => {
      setEnabled(
        siteDataAnalyticsAllowed(window.location.hostname, readSiteDataChoice(document.cookie)),
      );
    };
    sync();
    window.addEventListener(SITE_DATA_CHOICE_EVENT, sync);
    return () => window.removeEventListener(SITE_DATA_CHOICE_EVENT, sync);
  }, []);

  return enabled;
}

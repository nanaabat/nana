"use client";

import { useState } from "react";
import {
  SITE_DATA_CHOICE_EVENT,
  siteDataCookieAssignment,
  type SiteDataChoice,
} from "@/lib/cookies/site-data-choice";
import "./cookie-notice.css";

/** Remembers Accept or Decline in the esi-site-data cookie. Decline leaves the site usable. */
export function CookieNotice() {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  function choose(choice: SiteDataChoice) {
    const secure = window.location.protocol === "https:";
    document.cookie = siteDataCookieAssignment(choice, secure);
    window.dispatchEvent(new CustomEvent(SITE_DATA_CHOICE_EVENT, { detail: choice }));
    setOpen(false);
  }

  return (
    <div className="esi-cookie-notice" role="region" aria-label="Cookies for site data">
      <p>This site uses cookies for site data.</p>
      <div className="esi-cookie-notice__actions">
        <button type="button" className="esi-cookie-notice__accept" onClick={() => choose("accepted")}>
          Accept
        </button>
        <button type="button" className="esi-cookie-notice__decline" onClick={() => choose("declined")}>
          Decline
        </button>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";
import { EsiDeskShowcase } from "@/components/desktop/EsiDeskShowcase";
import { ESI_DESK } from "@/lib/copy/brand";
import { landing } from "@/components/landing-aba/landing-content";

/**
 * Settings → Desktop: Echo-style centered card so download + preview stack
 * instead of a wide left/right sprawl.
 */
export function AccountDesktopPanel() {
  const [previewOpen, setPreviewOpen] = useState(true);

  return (
    <div className="esi-echo-page esi-account-desktop mx-auto max-w-3xl py-6">
      <section className="esi-echo-card" aria-label={ESI_DESK}>
        <div className="esi-echo-card__head">
          <p className="esi-echo-card__eyebrow">Desktop</p>
          <h2 className="esi-echo-card__title">{landing.desktop.title}</h2>
        </div>

        <p className="esi-echo-card__body">{landing.desktop.line}</p>
        <p className="esi-echo-card__body">
          Pair {ESI_DESK} with your account. Chronicle sync depends on your plan; see usage limits for
          what Free includes.
        </p>

        <div className="esi-echo-card__actions esi-account-desktop__actions">
          <DesktopDownloadExperience variant="compact" />
        </div>

        <details className="esi-echo-card__details">
          <summary>What is {ESI_DESK}?</summary>
          <p>
            {ESI_DESK} is the Windows app that pairs a folder on disk with your Chronicle on the web.
            Sign in with the same account, commit from the desk, and sync completes into the timeline
            you scrub in Studio.
          </p>
        </details>

        <div className="esi-echo-card__actions">
          <button
            type="button"
            className="esi-echo-card__link-btn"
            onClick={() => setPreviewOpen((v) => !v)}
          >
            {previewOpen ? "Hide preview" : "Show preview"}
          </button>
          <Link href="/account/plan" className="esi-echo-card__link">
            Plan &amp; usage
          </Link>
        </div>

        {previewOpen ? (
          <div className="esi-echo-card__setup esi-account-desktop__preview">
            <EsiDeskShowcase />
          </div>
        ) : null}

        <p className="esi-model-setup-slot__legal">
          <Link href="/legal/terms">Terms &amp; cancellation</Link>
          {" · "}
          <Link href="/account/plan">Billing</Link>
        </p>
      </section>
    </div>
  );
}

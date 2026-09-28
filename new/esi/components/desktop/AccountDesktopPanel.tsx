"use client";

import Link from "next/link";
import { useState } from "react";
import { DesktopDownloadExperience } from "@/components/desktop/DesktopDownloadExperience";
import { EsiDeskShowcase } from "@/components/desktop/EsiDeskShowcase";
import { ESI_DESK } from "@/lib/copy/brand";
import { landing } from "@/components/landing-aba/landing-content";

/**
 * Settings → Desktop: Desk-aligned rows (download + preview), not a marketing hero.
 */
export function AccountDesktopPanel() {
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <div className="esi-account-settings__stack esi-account-desktop-settings">
      <div className="esi-account-settings__group">
        <p className="esi-account-settings__group-label">{ESI_DESK}</p>
        <div className="esi-account-settings__group-card">
          <div className="esi-account-settings__row esi-account-settings__row--stack">
            <div className="esi-account-settings__row-text">
              <p className="esi-account-settings__row-title">{landing.desktop.title}</p>
              <p className="esi-account-settings__row-desc">{landing.desktop.line}</p>
              <p className="esi-account-settings__row-desc">
                Pair {ESI_DESK} with this account. Chronicle sync follows your plan; see Plan &amp;
                usage for Free limits.
              </p>
            </div>
            <div className="esi-account-desktop-settings__download">
              <DesktopDownloadExperience variant="compact" />
            </div>
          </div>
          <div className="esi-account-settings__row">
            <div className="esi-account-settings__row-text">
              <p className="esi-account-settings__row-title">Plan &amp; usage</p>
              <p className="esi-account-settings__row-desc">
                Storage, vault caps, and paid tiers for Desk + web.
              </p>
            </div>
            <div className="esi-account-settings__row-actions">
              <Link href="/account/plan" className="esi-account-settings__btn">
                Open plan
              </Link>
            </div>
          </div>
          <div className="esi-account-settings__row">
            <div className="esi-account-settings__row-text">
              <p className="esi-account-settings__row-title">Preview</p>
              <p className="esi-account-settings__row-desc">
                What {ESI_DESK} looks like when paired with a vault folder.
              </p>
            </div>
            <div className="esi-account-settings__row-actions">
              <button
                type="button"
                className="esi-account-settings__btn"
                onClick={() => setPreviewOpen((v) => !v)}
              >
                {previewOpen ? "Hide preview" : "Show preview"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {previewOpen ? (
        <div className="esi-account-desktop-settings__preview">
          <EsiDeskShowcase />
        </div>
      ) : null}

      <p className="esi-account-settings__legal">
        <Link href="/legal/terms">Terms &amp; cancellation</Link>
        {" · "}
        <Link href="/account/plan">Billing &amp; Invoices</Link>
      </p>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { productPages } from "@/lib/product/product-pages";

export type ModelSlug = "orwrd" | "mist" | "inum";

const HEADLINES: Record<ModelSlug, string> = {
  orwrd: "Carry the next move forward",
  mist: "Collaborate on the same file",
  inum: "Move across CAD without the export loop",
};

const HINTS: Record<ModelSlug, string> = {
  orwrd: "Pro · notes, briefs, and lineage",
  mist: "Pro · collaboration inside Echo",
  inum: "Pro · CAD multiverse",
};

const WHAT_IS: Record<ModelSlug, string> = {
  orwrd:
    "Orwrd is Echo pointed forward: inherit where you are, get suggestions for the next build, then rejoin the trunk or fork with attribution so collaboration keeps moving without a blank restart.",
  mist:
    "Mist is Echo’s collaboration layer. When a teammate updates the file, their save can land on the same Chronicle you scrub — one vault line instead of scattered copies.",
  inum:
    "Inum is the multiverse for CAD files. Move across Rhino, AutoCAD, Illustrator, and more on one timeline so the design isn’t trapped in a pile of dated exports.",
};

const SETUP_BLURB: Record<ModelSlug, string> = {
  orwrd:
    "When Orwrd setup ships for your desk and Echo tools, the install steps will appear here — same place Echo puts Rhino setup today.",
  mist:
    "Mist rides on Echo’s vault. When team setup lands, connect steps will appear here. Until then, Echo remains the live connect path.",
  inum:
    "When Inum connectors ship for your CAD apps, download and authorize steps will appear here. Echo remains the Rhino connect path today.",
};

type ModelSetupPanelProps = {
  slug: ModelSlug;
  hasPro: boolean;
  /**
   * Drop a real setup wizard here when this model ships (same slot Echo uses
   * for RhinoConnectWizard). Until then a structured placeholder is shown.
   */
  setupContent?: ReactNode;
};

/** In-app setup surface for Orwrd / Mist / Inum — Echo card layout so setup can plug in later. */
export function ModelSetupPanel({ slug, hasPro, setupContent }: ModelSetupPanelProps) {
  const product = productPages[slug];
  const [setupOpen, setSetupOpen] = useState(hasPro);

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <section id={slug} className="esi-echo-card" aria-label={product.name}>
        <div className="esi-echo-card__head">
          <p className="esi-echo-card__eyebrow">{product.name}</p>
          <h2 className="esi-echo-card__title">{HEADLINES[slug]}</h2>
        </div>

        {!hasPro ? (
          <>
            <p className="esi-echo-card__body">{product.hero.lede}</p>
            <div className="esi-echo-card__actions">
              <Link href="/account/plan" className="esi-echo-card__cta">
                Unlock {product.name}
              </Link>
              <span className="esi-echo-card__hint">{HINTS[slug]}</span>
            </div>
          </>
        ) : (
          <>
            <p className="esi-echo-card__body">
              Pro is active. {product.name} is available on your account.{" "}
              {product.subhead}
            </p>
            <div className="esi-echo-card__actions">
              <button
                type="button"
                className="esi-echo-card__cta esi-echo-card__cta--button"
                onClick={() => setSetupOpen((v) => !v)}
              >
                {setupOpen ? "Hide setup" : `Set up ${product.name}`}
              </button>
              <span className="esi-echo-card__hint">{HINTS[slug]}</span>
            </div>
          </>
        )}

        <details className="esi-echo-card__details">
          <summary>What is {product.name}?</summary>
          <p>{WHAT_IS[slug]}</p>
        </details>

        {setupOpen && hasPro ? (
          <div className="esi-echo-card__setup">
            {setupContent ? (
              setupContent
            ) : (
              <div className="esi-model-setup-slot">
                <h3 className="esi-model-setup-slot__title">Install {product.name}</h3>
                <p className="esi-echo-card__body">{SETUP_BLURB[slug]}</p>
                <label className="esi-model-setup-slot__field">
                  <span className="sr-only">Setup version</span>
                  <input
                    readOnly
                    value={`Setup version: ${product.name} — coming to your tools`}
                    className="esi-model-setup-slot__input"
                  />
                </label>
                <p className="esi-echo-card__body esi-model-setup-slot__cloud">
                  Connect path today: Echo ·{" "}
                  <Link href="/echo" className="esi-echo-card__link">
                    Open Echo setup
                  </Link>
                </p>
                <div className="esi-echo-card__actions">
                  <Link href="/echo" className="esi-echo-card__cta">
                    Open Echo
                  </Link>
                  <Link href="/studio" className="esi-echo-card__link">
                    Open Chronicle
                  </Link>
                </div>
                <details className="esi-echo-card__details">
                  <summary>Manual install (advanced)</summary>
                  <p>
                    No standalone installer yet for {product.name}. When setup ships, download and
                    authorize steps will publish into this panel automatically.
                  </p>
                </details>
                <p className="esi-model-setup-slot__legal">
                  <Link href="/legal/terms">Terms &amp; cancellation</Link>
                  {" · "}
                  <Link href="/account/plan">Billing</Link>
                </p>
              </div>
            )}
          </div>
        ) : null}

        {!hasPro ? (
          <p className="esi-model-setup-slot__legal">
            <Link href={`/product/${slug}`} className="esi-echo-card__link">
              Learn more
            </Link>
            {" · "}
            <Link href="/legal/terms">Terms</Link>
            {" · "}
            <Link href="/account/plan">Billing</Link>
          </p>
        ) : null}
      </section>
    </div>
  );
}

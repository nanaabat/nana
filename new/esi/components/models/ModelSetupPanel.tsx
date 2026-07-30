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
  mist: "Pro · shared vault canvas",
  inum: "Pro · CAD multiverse",
};

const WHAT_IS: Record<ModelSlug, string> = {
  orwrd:
    "Orwrd is Echo pointed forward: inherit where you are, get suggestions for the next build, then rejoin the trunk or fork with attribution so collaboration keeps moving without a blank restart.",
  mist:
    "Mist is its own collaboration model: shared vault canvas, link parts, and live editing in Rhino. Combine with Echo, Orwrd, or Inum via the host model switcher after Connect.",
  inum:
    "Inum is the multiverse for CAD files. Move across Rhino, AutoCAD, Illustrator, and more on one timeline so the design is not trapped in a pile of dated exports.",
};

type ModelSetupPanelProps = {
  slug: ModelSlug;
  hasPro: boolean;
  /** Product-scoped setup (universal all-CAD + per-CAD). Required when hasPro. */
  setupContent?: ReactNode;
};

/** In-app setup surface for Orwrd / Mist / Inum. */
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
            {setupContent ?? (
              <p className="esi-echo-card__body">
                {product.name} Setup is not ready on this site yet.
              </p>
            )}
            <p className="esi-model-setup-slot__legal">
              <Link href="/legal/terms">Terms &amp; cancellation</Link>
              {" · "}
              <Link href="/account/plan">Billing</Link>
            </p>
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

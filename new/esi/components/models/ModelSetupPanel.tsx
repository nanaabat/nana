"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { productPages } from "@/lib/product/product-pages";

export type ModelSlug = "orwrd" | "mist" | "inum";

const HEADLINES: Record<ModelSlug, string> = {
  orwrd: "Forward suggest",
  mist: "Shared canvas",
  inum: "Multi-CAD",
};

type ModelSetupPanelProps = {
  slug: ModelSlug;
  hasPro: boolean;
  setupContent?: ReactNode;
};

/** In-app surface for Orwrd / Mist / Inum. Keep copy short. */
export function ModelSetupPanel({ slug, hasPro, setupContent }: ModelSetupPanelProps) {
  const product = productPages[slug];

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <section id={slug} className="esi-echo-card" aria-label={product.name}>
        <div className="esi-echo-card__head">
          <p className="esi-echo-card__eyebrow">{product.name}</p>
          <h2 className="esi-echo-card__title">{HEADLINES[slug]}</h2>
        </div>

        {!hasPro ? (
          <>
            <p className="esi-echo-card__body">Coming soon.</p>
            <div className="esi-echo-card__actions">
              <Link href="/account/plan" className="esi-echo-card__cta">
                Plan
              </Link>
              <Link href="/dood" className="esi-echo-card__link">
                Dood
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="esi-echo-card__body">Install Dood. {product.name} appears when available.</p>
            <div className="esi-echo-card__actions">
              <Link href="/dood" className="esi-echo-card__cta">
                Install Dood
              </Link>
            </div>
            {setupContent ? <div className="esi-echo-card__setup">{setupContent}</div> : null}
          </>
        )}
      </section>
    </div>
  );
}

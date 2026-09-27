"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { productPages } from "@/lib/product/product-pages";
import { DOOD_NAME } from "@/lib/ooo/dood";

export type ModelSlug = "orwrd" | "mist" | "inum";

type ModelSetupPanelProps = {
  slug: ModelSlug;
  hasPro: boolean;
  setupContent?: ReactNode;
};

/** Orwrd / Mist / Inum. Two words max. */
export function ModelSetupPanel({ slug, hasPro, setupContent }: ModelSetupPanelProps) {
  const product = productPages[slug];

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <section id={slug} className="esi-echo-card" aria-label={product.name}>
        <h2 className="esi-echo-card__title">{product.name}</h2>

        {!hasPro ? (
          <div className="esi-echo-card__actions">
            <Link href="/account/plan" className="esi-echo-card__cta">
              Plan
            </Link>
            <Link href="/dood" className="esi-echo-card__link">
              {DOOD_NAME}
            </Link>
          </div>
        ) : (
          <>
            <div className="esi-echo-card__actions">
              <Link href="/dood" className="esi-echo-card__cta">
                {DOOD_NAME}
              </Link>
            </div>
            {setupContent ? <div className="esi-echo-card__setup">{setupContent}</div> : null}
          </>
        )}
      </section>
    </div>
  );
}

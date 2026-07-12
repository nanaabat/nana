"use client";

import Link from "next/link";

export type ModelSlug = "orwrd" | "mist" | "inum";

const COPY: Record<
  ModelSlug,
  { name: string; blurb: string; status: string }
> = {
  orwrd: {
    name: "Orwrd",
    blurb: "Language model for design notes, briefs, and rewrite flows inside Esi.",
    status: "Setup is ready. Activate Pro to enable Orwrd in your workspace.",
  },
  mist: {
    name: "Mist",
    blurb: "Visual model for mood, material, and look development on your Chronicle.",
    status: "Setup is ready. Activate Pro to enable Mist in your workspace.",
  },
  inum: {
    name: "Inum",
    blurb: "Numeric model for dimensions, constraints, and CAD-aware quantities.",
    status: "Setup is ready. Activate Pro to enable Inum in your workspace.",
  },
};

type ModelSetupPanelProps = {
  slug: ModelSlug;
  hasPro: boolean;
};

/** In-app setup surface for models that are not Echo. Pro unlocks availability. */
export function ModelSetupPanel({ slug, hasPro }: ModelSetupPanelProps) {
  const copy = COPY[slug];

  return (
    <div className="esi-model-setup">
      <h1 className="esi-model-setup__title">{copy.name}</h1>
      <p className="esi-model-setup__lede">{copy.blurb}</p>
      {hasPro ? (
        <div className="esi-model-setup__card">
          <p className="esi-model-setup__status">Pro is active. {copy.name} is available for your account.</p>
          <p className="esi-model-setup__muted">
            Connect from Echo or your desk when this model ships into your active tools. Echo remains
            the CAD connect path today.
          </p>
          <div className="esi-model-setup__actions">
            <Link href="/echo" className="esi-model-setup__cta">
              Open Echo
            </Link>
            <Link href="/studio" className="esi-model-setup__secondary">
              Open Chronicle
            </Link>
          </div>
        </div>
      ) : (
        <div className="esi-model-setup__card">
          <p className="esi-model-setup__status">{copy.status}</p>
          <div className="esi-model-setup__actions">
            <Link href="/account/plan" className="esi-model-setup__cta">
              Activate Pro
            </Link>
            <Link href={`/product/${slug}`} className="esi-model-setup__secondary">
              Learn more
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

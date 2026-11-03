/**
 * User-facing model names inside Doud. Internal slugs stay echo / orwrd / mist / inum.
 */

export type DoudModelSlug = "echo" | "orwrd" | "mist" | "inum";

export const DOUD_MODEL_DISPLAY: Record<DoudModelSlug, string> = {
  echo: "Rewind",
  orwrd: "Fast Forward",
  mist: "Collaborate",
  inum: "Preserve",
};

/** Pricing and plan copy (Trace stays a separate entitlement name). */
export const DOUD_MODEL_SET_PRICING_LABEL = `${DOUD_MODEL_DISPLAY.echo}, ${DOUD_MODEL_DISPLAY.orwrd}, ${DOUD_MODEL_DISPLAY.mist}, ${DOUD_MODEL_DISPLAY.inum}, Trace`;

export const DOUD_MODEL_REWIND_COLLABORATE_LABEL = `${DOUD_MODEL_DISPLAY.echo} + ${DOUD_MODEL_DISPLAY.mist}`;

/** Marketing entry for the Doud + OOO model line (Rewind, Fast Forward, …). */
export const DOUD_MODEL_WORLD_PATH = "/take-back-your-time";

export function doudModelDisplayName(slug: string): string {
  if (slug === "echo" || slug === "orwrd" || slug === "mist" || slug === "inum") {
    return DOUD_MODEL_DISPLAY[slug];
  }
  return slug;
}

export function productHref(slug: DoudModelSlug): string {
  return `/product/${slug}`;
}

export const DOUD_MODEL_WORLD_CARDS: readonly {
  slug: DoudModelSlug;
  blurb: string;
}[] = [
  {
    slug: "echo",
    blurb: "Past to present. Saves become moments you can return to.",
  },
  {
    slug: "orwrd",
    blurb: "Present to future. Inherit a checkpoint and build what comes next.",
  },
  {
    slug: "mist",
    blurb: "Shared vault canvas. Same file, live with your team.",
  },
  {
    slug: "inum",
    blurb: "CAD multiverse on one timeline, without the export loop.",
  },
] as const;

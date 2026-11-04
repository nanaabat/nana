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

/** Doud characteristics page: Rewind, Fast Forward, Collaborate, Preserve. */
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

/** Characteristics of Doud. Names come from DOUD_MODEL_DISPLAY, not separate products. */
export const DOUD_MODEL_WORLD_CARDS: readonly {
  slug: DoudModelSlug;
  blurb: string;
}[] = [
  {
    slug: "echo",
    blurb: "Doud rewinds meaningful saves into moments, and returns you to a point you can keep.",
  },
  {
    slug: "orwrd",
    blurb:
      "Doud fast-forwards from the present, and builds the next step from work you already have.",
  },
  {
    slug: "mist",
    blurb: "Doud collaborates on the same file, and keeps the team live on one vault.",
  },
  {
    slug: "inum",
    blurb: "Doud preserves the design across CAD tools, and holds every handoff on one timeline.",
  },
] as const;

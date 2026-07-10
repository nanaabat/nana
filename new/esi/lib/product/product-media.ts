/**
 * Scene labels for product story frames (car design + feature meaning).
 */

import type { ProductSlug } from "@/lib/product/product-pages";

export type ProductMediaScene = {
  src: string;
  label: string;
  caption: string;
};

/** One scene per hero / chapter — captions state the feature meaning. */
export const PRODUCT_MEDIA: Record<ProductSlug, Record<string, ProductMediaScene>> = {
  echo: {
    hero: {
      src: "/product/echo/hero.png",
      label: "chassis.3dm",
      caption: "Every save · a moment on the car",
    },
    capture: {
      src: "/product/echo/capture.png",
      label: "chassis.3dm",
      caption: "Design the car · Echo remembers",
    },
    ooo: {
      src: "/product/echo/ooo.png",
      label: "vault · chronicle",
      caption: "OOO under the design",
    },
    return: {
      src: "/product/echo/return.png",
      label: "tue_checkpoint.3dm",
      caption: "Land Tuesday’s car",
    },
    mist: {
      src: "/product/echo/mist.png",
      label: "shared.3dm",
      caption: "Same car · Mist on the line",
    },
    line: {
      src: "/product/echo/line.png",
      label: "chronicle.3dm",
      caption: "Past → present versions",
    },
  },
  orwrd: {
    hero: {
      src: "/product/orwrd/build.png",
      label: "chassis_v3.3dm",
      caption: "Building the next car",
    },
    inherit: {
      src: "/product/orwrd/present.png",
      label: "chassis_v2.3dm",
      caption: "Inherit this car · keep going",
    },
    model: {
      src: "/product/orwrd/model.png",
      label: "echo + orwrd",
      caption: "Memory aimed forward",
    },
    suggest: {
      src: "/product/orwrd/suggest.png",
      label: "ooo_suggest.3dm",
      caption: "Suggest the next panel",
    },
    forward: {
      src: "/product/orwrd/fork.png",
      label: "explore.3dm",
      caption: "Rejoin or fork the car",
    },
  },
  inum: {
    hero: {
      src: "/product/inum/hero.png",
      label: "chassis.3dm",
      caption: "One car · many tools",
    },
    handoff: {
      src: "/product/inum/handoff.png",
      label: ".3dm → .dwg → .ai",
      caption: "No export tax on the car",
    },
    multiverse: {
      src: "/product/inum/multiverse.png",
      label: "rhino · illustrator",
      caption: "Same car across universes",
    },
    restore: {
      src: "/product/inum/restore.png",
      label: "restore.3dm",
      caption: "Restore the good car",
    },
  },
  mist: {
    hero: {
      src: "/product/mist/hero.png",
      label: "live.3dm",
      caption: "Design together on one car",
    },
    "same-file": {
      src: "/product/mist/same-file.png",
      label: "shared.3dm",
      caption: "Same file · live",
    },
    ooo: {
      src: "/product/mist/ooo.png",
      label: "ooo · presence",
      caption: "Presence on the car",
    },
    review: {
      src: "/product/mist/review.png",
      label: "review.3dm",
      caption: "Pin feedback on the form",
    },
    together: {
      src: "/product/mist/together.png",
      label: "team.3dm",
      caption: "Branch the car together",
    },
  },
};

export function hasProductMedia(slug: ProductSlug, sceneId: string): boolean {
  return Boolean(PRODUCT_MEDIA[slug]?.[sceneId]);
}

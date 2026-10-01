"use client";

import dynamic from "next/dynamic";
import { LandingDoudCampusStrip } from "@/components/landing-aba/LandingDoudCampusStrip";
import { LandingSectionPlaceholder } from "@/components/landing-aba/LandingSectionPlaceholder";
import { SCROLL_STORY_TOTAL_VH } from "@/lib/landing/hero-handoff";
import { ONE_MORE_THING_TRACK_VH } from "@/lib/landing/one-more-thing";

const LandingCloserLook = dynamic(
  () =>
    import("@/components/landing-aba/LandingCloserLook").then((m) => ({
      default: m.LandingCloserLook,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Explore" minHeight="min-h-[50vh]" />,
  }
);

const LandingScrollStory = dynamic(
  () =>
    import("@/components/landing-aba/scroll-story/LandingScrollStory").then((m) => ({
      default: m.LandingScrollStory,
    })),
  {
    loading: () => (
      <LandingSectionPlaceholder label="Scroll story" minHeightVh={SCROLL_STORY_TOTAL_VH} />
    ),
    ssr: false,
  }
);

const LandingFilm = dynamic(
  () =>
    import("@/components/landing-aba/LandingFilm").then((m) => ({
      default: m.LandingFilm,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Film" minHeight="min-h-[70vh]" />,
    ssr: false,
  }
);

const LandingOneMoreThing = dynamic(
  () =>
    import("@/components/landing-aba/LandingOneMoreThing").then((m) => ({
      default: m.LandingOneMoreThing,
    })),
  {
    loading: () => (
      <LandingSectionPlaceholder label="One more thing" minHeightVh={ONE_MORE_THING_TRACK_VH} />
    ),
    ssr: false,
  }
);

const LandingFeatureStories = dynamic(
  () =>
    import("@/components/landing-aba/LandingFeatureStories").then((m) => ({
      default: m.LandingFeatureStories,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Chapters" minHeight="min-h-[90vh]" />,
    ssr: false,
  }
);

const LandingOooReveal = dynamic(
  () =>
    import("@/components/landing-aba/LandingOooReveal").then((m) => ({
      default: m.LandingOooReveal,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="OOO" minHeightVh={460} />,
    ssr: false,
  }
);

const LandingNeoFeature = dynamic(
  () =>
    import("@/components/landing-aba/LandingNeoFeature").then((m) => ({
      default: m.LandingNeoFeature,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Compare" minHeight="min-h-[70vh]" />,
    ssr: false,
  }
);

const LandingCompareWays = dynamic(
  () =>
    import("@/components/landing-aba/LandingCompareWays").then((m) => ({
      default: m.LandingCompareWays,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Old way, Doud way" minHeightVh={320} />,
    ssr: false,
  }
);

/**
 * One storyline: scroll film → campus stills → one more thing → chapters → OOO.
 * The Chronicle follows in AbaLanding, then LandingDeferredAfterChronicle.
 * Highlights / pillars / how-it-works removed (they repeated this arc).
 */
export function LandingDeferredStory() {
  return (
    <>
      <LandingScrollStory />
      <div className="esi-scroll-story-exit" aria-hidden="true" />
      <LandingFilm />
      <LandingDoudCampusStrip />
      <LandingOneMoreThing />
      <LandingFeatureStories />
      <LandingOooReveal />
    </>
  );
}

/** After the Chronicle: old way vs Doud way → neo feature → closer look. */
export function LandingDeferredAfterChronicle() {
  return (
    <>
      <LandingCompareWays />
      <LandingNeoFeature />
      <LandingCloserLook />
    </>
  );
}

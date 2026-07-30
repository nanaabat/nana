"use client";

import dynamic from "next/dynamic";
import { LandingSectionPlaceholder } from "@/components/landing/LandingSectionPlaceholder";
import { SCROLL_STORY_TOTAL_VH } from "@/lib/landing/hero-handoff";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import { landing } from "@/components/landing/landing-content";

const LandingCloserLook = dynamic(
  () =>
    import("@/components/landing/LandingCloserLook").then((m) => ({
      default: m.LandingCloserLook,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Explore" minHeight="min-h-[50vh]" />,
  }
);

const LandingScrollStory = dynamic(
  () =>
    import("@/components/landing/scroll-story/LandingScrollStory").then((m) => ({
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
    import("@/components/landing/LandingFilm").then((m) => ({
      default: m.LandingFilm,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Film" minHeight="min-h-[70vh]" />,
    ssr: false,
  }
);

const LandingFeatureStories = dynamic(
  () =>
    import("@/components/landing/LandingFeatureStories").then((m) => ({
      default: m.LandingFeatureStories,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Chapters" minHeight="min-h-[90vh]" />,
    ssr: false,
  }
);

const LandingNeoFeature = dynamic(
  () =>
    import("@/components/landing/LandingNeoFeature").then((m) => ({
      default: m.LandingNeoFeature,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Compare" minHeight="min-h-[70vh]" />,
    ssr: false,
  }
);

/**
 * One storyline: scroll film → chapters → neo feature → closer look.
 * Highlights / pillars / how-it-works removed (they repeated this arc).
 */
export function LandingDeferredStory() {
  return (
    <>
      <LandingScrollStory />
      <LandingFilm ctaHref={BEGIN_PATH} ctaLabel={landing.hero.cta} />
      <LandingFeatureStories />
      <LandingNeoFeature />
      <LandingCloserLook />
    </>
  );
}

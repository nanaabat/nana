"use client";

import dynamic from "next/dynamic";
import { LandingSectionPlaceholder } from "@/components/landing/LandingSectionPlaceholder";

const LandingCloserLook = dynamic(
  () =>
    import("@/components/landing/LandingCloserLook").then((m) => ({
      default: m.LandingCloserLook,
    })),
  {
    loading: () => <LandingSectionPlaceholder label="Explore" minHeight="min-h-[50vh]" />,
  }
);

const LandingScrollMachineRebuilt = dynamic(
  () =>
    import("@/components/landing/LandingScrollMachineRebuilt").then((m) => ({
      default: m.LandingScrollMachineRebuilt,
    })),
  {
    loading: () => (
      <LandingSectionPlaceholder label="Scroll story" minHeight="min-h-[80vh]" />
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

/**
 * One storyline: scroll film → punctuation → three chapters → tool explorer.
 * Highlights / pillars / how-it-works removed (they repeated this arc).
 */
export function LandingDeferredStory() {
  return (
    <>
      <LandingScrollMachineRebuilt />
      <LandingFilm />
      <LandingFeatureStories />
      <LandingCloserLook />
    </>
  );
}

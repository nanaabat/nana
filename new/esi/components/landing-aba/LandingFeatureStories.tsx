"use client";

import { LandingScrollNote } from "@/components/landing-aba/LandingScrollNote";
import type { LandingVoice } from "@/lib/copy/physical-os";

/**
 * Homepage notes on light and dark.
 * The chapter laptop and flip-through rail used to live here.
 */
export function LandingFeatureStories({ voice = "doud" }: { voice?: LandingVoice }) {
  return <LandingScrollNote voice={voice} />;
}

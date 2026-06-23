import { SCROLL_STORY_BEATS, clamp01, smoothstep } from "@/lib/landing/scroll-story";

/** Viewport height reserved for hero → scroll-story crossfade (before beat 01). */
export const SCROLL_STORY_HANDOFF_VH = 88;

/** Pull scroll story up so the handoff overlaps the hero dial. */
export const SCROLL_STORY_OVERLAP_VH = 42;

export const SCROLL_STORY_BEATS_VH = SCROLL_STORY_BEATS.reduce((s, b) => s + b.weight, 0) * 100;

export const SCROLL_STORY_TOTAL_VH = SCROLL_STORY_HANDOFF_VH + SCROLL_STORY_BEATS_VH;

export function scrollStoryScrollMetrics(
  rectTop: number,
  sectionHeight: number,
  viewportH: number,
) {
  const total = Math.max(1, sectionHeight - viewportH);
  const scrolled = clamp01(-rectTop / total);
  const handoffShare = SCROLL_STORY_HANDOFF_VH / SCROLL_STORY_TOTAL_VH;
  const overlapPx = (SCROLL_STORY_OVERLAP_VH / 100) * viewportH;
  const approachStart = viewportH - overlapPx;

  let handoff = 0;
  if (rectTop > approachStart) {
    handoff = 0;
  } else if (rectTop > 0) {
    const approach = clamp01((approachStart - rectTop) / overlapPx);
    handoff = smoothstep(0, 1, approach) * 0.52;
  } else {
    handoff = clamp01(0.52 + smoothstep(0, 1, scrolled / Math.max(1e-6, handoffShare)) * 0.48);
  }

  const storyProgress =
    handoff >= 0.999
      ? clamp01((scrolled - handoffShare) / Math.max(1e-6, 1 - handoffShare))
      : 0;

  return { scrolled, handoff, handoffShare, storyProgress };
}

/** Bridge copy peaks mid-handoff, gone once beats own the screen. */
export function handoffBridgeOpacity(handoff: number): number {
  if (handoff <= 0.16 || handoff >= 0.86) return 0;
  const mid = 1 - Math.abs(handoff - 0.5) / 0.32;
  return clamp01(mid);
}

/** Story layers fade in only after the dial has fully landed. */
export function handoffPostBlend(handoff: number): number {
  return smoothstep(0.93, 0.998, handoff);
}

/** Crossfade: hero out, scroll spindle in — matched curves. */
export function handoffCrossfade(handoff: number): { hero: number; scroll: number } {
  const t = clamp01(handoff * 1.28);
  return {
    hero: clamp01(1 - smoothstep(0.08, 0.72, t)),
    scroll: smoothstep(0.06, 0.78, t),
  };
}

export function handoffMorphActive(handoff: number, storyProgress: number): boolean {
  return handoff > 0.006 && handoff < 0.9995 && storyProgress <= 0.001;
}

export type HandoffSpindleLayout = {
  cx: number;
  cy: number;
  size: number;
  morph: boolean;
};

/** Pin scroll spindle to hero dial stage, then ease into the measured story slot. */
export function handoffSpindleLayout(
  handoff: number,
  storyProgress: number,
  heroStageRect: DOMRect | null,
  visualRect: DOMRect | null,
  storyAnchorRect: DOMRect | null,
  viewportW: number,
  viewportH: number,
): HandoffSpindleLayout {
  const morph = handoffMorphActive(handoff, storyProgress);

  const storyCx = storyAnchorRect
    ? storyAnchorRect.left + storyAnchorRect.width / 2
    : visualRect
      ? visualRect.left + visualRect.width / 2
      : viewportW / 2;

  const storyCy = storyAnchorRect
    ? storyAnchorRect.top + storyAnchorRect.height / 2
    : visualRect
      ? visualRect.top + visualRect.height * 0.32
      : viewportH * 0.42;

  const storySize = storyAnchorRect
    ? storyAnchorRect.width
    : visualRect
      ? Math.min(520, visualRect.width * 0.88)
      : Math.min(520, viewportW * 0.88);

  if (!heroStageRect || heroStageRect.width <= 0) {
    const t = smoothstep(0.04, 0.96, handoff);
    return {
      cx: viewportW / 2 + (storyCx - viewportW / 2) * t,
      cy: viewportH * 0.42 + (storyCy - viewportH * 0.42) * t,
      size: Math.min(740, viewportW * 0.88) + (storySize - Math.min(740, viewportW * 0.88)) * t,
      morph,
    };
  }

  const heroVisible = heroStageRect.bottom > 0 && heroStageRect.top < viewportH;
  const heroCx = heroStageRect.left + heroStageRect.width / 2;
  const heroCy = heroStageRect.top + heroStageRect.height / 2;
  const heroSize = heroStageRect.width;

  const t = smoothstep(0.04, 0.96, handoff);

  return {
    cx: heroCx + (storyCx - heroCx) * t,
    cy: heroCy + (storyCy - heroCy) * t,
    size: heroSize + (storySize - heroSize) * t,
    morph,
  };
}

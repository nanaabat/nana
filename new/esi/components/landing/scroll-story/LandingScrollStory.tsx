"use client";

import "@/app/scroll-story.css";
import { useEffect, useRef, useState } from "react";
import { ScrollStoryGrid } from "@/components/landing/ScrollStoryGrid";
import { ScrollStoryBeats } from "@/components/landing/scroll-story/ScrollStoryBeats";
import {
  ScrollStoryMotionProvider,
  type ScrollStoryMotion,
} from "@/components/landing/scroll-story/scroll-story-motion";
import {
  SCROLL_STORY_BEATS,
  SCROLL_STORY_LAYER_IDS,
  SCROLL_STORY_MARKS,
  SCROLL_STORY_TOTAL_VH,
  scrollStoryFrame,
  scrollStoryRailProgress,
  model3dPhase,
  sketchPhase,
} from "@/lib/landing/scroll-story";

/**
 * Scroll story — one beat owns the screen. Copy centered. Visual is the headline.
 */
export function LandingScrollStory() {
  const ref = useRef<HTMLElement>(null);
  const [motion, setMotion] = useState<ScrollStoryMotion>({
    beatId: "",
    localT: 0,
    focus: 0,
    sketchHandoff: 0,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let raf = 0;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const total = Math.max(1, el.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -rect.top / total));
      const frame = scrollStoryFrame(progress);
      const rail = scrollStoryRailProgress(frame.p, frame.beatIndex, frame.localT);
      const localEase = frame.localT * frame.localT * (3 - 2 * frame.localT);

      el.style.setProperty("--esi-ss-p", progress.toFixed(4));
      el.style.setProperty("--esi-ss-rail", rail.toFixed(4));
      el.style.setProperty("--esi-ss-beat", String(frame.beatIndex));
      el.style.setProperty("--esi-ss-t", frame.localT.toFixed(4));
      el.style.setProperty("--esi-ss-local", localEase.toFixed(4));

      SCROLL_STORY_LAYER_IDS.forEach((id, i) => {
        el.style.setProperty(`--esi-ss-env-${id}`, frame.envelopes[i].toFixed(3));
        el.style.setProperty(`--esi-ss-focus-${id}`, frame.focus[i].toFixed(3));
      });

      el.dataset.ssBeat = frame.beat.id;
      if (frame.beat.id === "sketch") {
        const ph = sketchPhase(frame.localT);
        el.dataset.ssSketchPhase = String(ph);
        el.style.setProperty("--esi-ss-sketch-phase", String(ph));
      } else {
        delete el.dataset.ssSketchPhase;
      }

      if (frame.beat.id === "model3d") {
        el.dataset.ssModel3dPhase = String(model3dPhase(frame.localT));
      } else {
        delete el.dataset.ssModel3dPhase;
      }

      const sketchHandoff =
        frame.beat.id === "sketch"
          ? Math.max(0, (frame.localT - 0.76) / 0.24)
          : frame.beat.id === "model3d" && frame.localT < 0.2
            ? 1 - frame.localT / 0.2
            : 0;

      el.style.setProperty("--esi-ss-sketch-handoff", sketchHandoff.toFixed(3));
      el.dataset.ssHandoff = sketchHandoff > 0.04 ? "1" : "0";

      setMotion({
        beatId: frame.beat.id,
        localT: localEase,
        focus: frame.focus[frame.beatIndex] ?? 0,
        sketchHandoff,
      });
    };

    const onScroll = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section
      ref={ref}
      className="esi-scroll-story"
      style={{ height: `${SCROLL_STORY_TOTAL_VH}vh` }}
      aria-label="Esi scroll story"
    >
      <div className="esi-scroll-story__sticky">
        <ScrollStoryGrid className="esi-scroll-story__grid" />

        <div className="esi-scroll-story__stage">
          <ScrollStoryMotionProvider value={motion}>
            <ScrollStoryBeats />
          </ScrollStoryMotionProvider>
        </div>

        <div className="esi-scroll-story__copy-rail">
          {SCROLL_STORY_BEATS.map((beat, i) => {
            const layer = SCROLL_STORY_LAYER_IDS[i];
            return (
              <article
                key={beat.id}
                className="esi-scroll-story__copy"
                data-beat={beat.id}
                style={{
                  opacity: `var(--esi-ss-focus-${layer}, 0)`,
                  pointerEvents: "none",
                }}
              >
                <p className="esi-scroll-story__tag">{beat.tag}</p>
                <h2 className="esi-scroll-story__title">{beat.title}</h2>
                <p className="esi-scroll-story__line">{beat.line}</p>
              </article>
            );
          })}
        </div>

        <div className="esi-scroll-story__rail" aria-hidden>
          <div className="esi-scroll-story__rail-track" />
          <div className="esi-scroll-story__rail-fill" />
          {SCROLL_STORY_MARKS.map((m) => (
            <div
              key={m.id}
              className={`esi-scroll-story__rail-dot${m.id === "v06" || m.id === "v12" ? " esi-scroll-story__rail-dot--fork" : ""}`}
              style={{ left: `${m.pos * 100}%`, ["--dot-pos" as string]: m.pos.toFixed(3) }}
            >
              <span className="esi-scroll-story__rail-dot-core" />
              <span className="esi-scroll-story__rail-dot-label">{m.id}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

"use client";

import "@/app/scroll-story.css";
import { useEffect, useRef, useState } from "react";
import { ScrollStoryGrid } from "@/components/landing-aba/ScrollStoryGrid";
import { ScrollStoryBeats } from "@/components/landing-aba/scroll-story/ScrollStoryBeats";
import { ScrollStoryRail } from "@/components/landing-aba/scroll-story/ScrollStoryRail";
import {
  DEFAULT_STORY_MOTION,
  ScrollStoryMotionProvider,
  type ScrollStoryMotion,
} from "@/components/landing-aba/scroll-story/scroll-story-motion";
import {
  SCROLL_STORY_BEATS,
  SCROLL_STORY_LAYER_IDS,
  actOneMotion,
  scrollStoryFrame,
} from "@/lib/landing/scroll-story";
import { storyboardState, type StoryboardState } from "@/lib/landing/scroll-storyboard";
import {
  handoffBridgeOpacity,
  handoffCrossfade,
  handoffPostBlend,
  handoffSpindleLayout,
  scrollStoryScrollMetrics,
} from "@/lib/landing/hero-handoff";
import {
  SMOOTH_KEYS,
  lerpScrollState,
  scrollChoreography,
  type SmoothState,
} from "@/lib/landing/scroll-choreography";

const SKETCH_VARS: [keyof StoryboardState["sketch"], string][] = [
  ["construct", "--esi-ss-sk-construct"],
  ["constructO", "--esi-ss-sk-construct-o"],
  ["baseline", "--esi-ss-sk-baseline"],
  ["roof", "--esi-ss-sk-roof"],
  ["roofO", "--esi-ss-sk-roof-o"],
  ["body", "--esi-ss-sk-body"],
  ["glass", "--esi-ss-sk-glass"],
  ["wheel0", "--esi-ss-sk-wheel-0"],
  ["wheel1", "--esi-ss-sk-wheel-1"],
  ["ghost", "--esi-ss-sk-ghost"],
  ["branchBody", "--esi-ss-sk-branch-body"],
  ["branchGlass", "--esi-ss-sk-branch-glass"],
  ["branchInk", "--esi-ss-sk-branch-ink"],
  ["dim", "--esi-ss-sk-dim"],
];

/** Put the pen tip on the stroke being drawn, in sketch-wrap pixels. */
function placePen(root: HTMLElement, pen: StoryboardState["pen"]) {
  const wrap = root.querySelector<HTMLElement>(".esi-ss-make-sketch-wrap");
  if (!wrap) return;
  const path = pen.target ? root.querySelector<SVGGeometryElement>(`[data-sk="${pen.target}"]`) : null;
  const ctm = path?.getScreenCTM();
  if (!path || !ctm || pen.o <= 0) {
    wrap.style.setProperty("--esi-ss-pen-o", "0");
    return;
  }
  const len = path.getTotalLength();
  const pt = path.getPointAtLength(len * pen.t);
  const screen = new DOMPoint(pt.x, pt.y).matrixTransform(ctm);
  const rect = wrap.getBoundingClientRect();
  const scale = wrap.offsetWidth > 0 ? rect.width / wrap.offsetWidth : 1;
  wrap.style.setProperty("--esi-ss-pen-x", `${((screen.x - rect.left) / scale).toFixed(1)}px`);
  wrap.style.setProperty("--esi-ss-pen-y", `${((screen.y - rect.top) / scale).toFixed(1)}px`);
  wrap.style.setProperty("--esi-ss-pen-o", pen.o.toFixed(3));
}

const defaultSmooth = (): SmoothState => ({
  handoff: 0,
  ...(Object.fromEntries(SMOOTH_KEYS.map((k) => [k, 0])) as Record<
    (typeof SMOOTH_KEYS)[number],
    number
  >),
});

/**
 * Scroll story cinematic hero handoff into one continuous make stage.
 */
export function LandingScrollStory() {
  const ref = useRef<HTMLElement>(null);
  const smoothRef = useRef<SmoothState>(defaultSmooth());
  const [motion, setMotion] = useState<ScrollStoryMotion>(DEFAULT_STORY_MOTION);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let raf = 0;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const { handoff, storyProgress } = scrollStoryScrollMetrics(rect.top, el.offsetHeight, vh);
      const frame = scrollStoryFrame(storyProgress);
      const localEase = frame.localT * frame.localT * (3 - 2 * frame.localT);
      const board = storyboardState(storyProgress);
      const { segments } = board;
      const act = segments.act;
      const actMotion = actOneMotion(segments);
      const cinema = scrollChoreography({
        handoff,
        storyProgress,
        segments,
        motion: actMotion,
        beatId: frame.beat.id,
        localT: frame.localT,
      });

      const target: SmoothState = {
        handoff,
        wake: segments.wake,
        open: segments.open,
        connect: segments.connect,
        draw: segments.draw,
        handoffPulse: cinema.handoffPulse,
        handoffRing: cinema.handoffRing,
        wakeShock: cinema.wakeShock,
        scanSweep: cinema.scanSweep,
        gridRipple: cinema.gridRipple,
        tileSpring: cinema.tileSpring,
        connectThread: cinema.connectThread,
        connectFlash: cinema.connectFlash,
        cameraPush: cinema.cameraPush,
        vignette: cinema.vignette,
        cinema: cinema.cinema,
      };
      smoothRef.current = lerpScrollState(smoothRef.current, target, 0.2);
      const s = smoothRef.current;
      const fade = handoffCrossfade(handoff);
      const postHandoff = handoffPostBlend(handoff);

      const spindle =
        handoff > 0.02 && handoff < 0.999
          ? {
              ...board.spindle,
              activeIdx: 0,
              trailEndIdx: Math.min(2, Math.floor(handoff * 4)),
              stamp: "live",
              isLive: true,
              accentArc: 0,
              momentRot: 0,
            }
          : board.spindle;

      const sketchHandoff = 0;
      const model3dProgress = 0;

      const bridge = handoffBridgeOpacity(handoff);
      const visualEl = el.querySelector<HTMLElement>(".esi-scroll-story__visual");
      const heroStage = document.querySelector<HTMLElement>(".esi-landing__time-machine-stage");
      const layout = handoffSpindleLayout(
        handoff,
        storyProgress,
        heroStage?.getBoundingClientRect() ?? null,
        visualEl?.getBoundingClientRect() ?? null,
        null,
        window.innerWidth,
        vh,
      );

      el.style.setProperty("--esi-ss-handoff", handoff.toFixed(4));
      el.style.setProperty("--esi-ss-handoff-hero", fade.hero.toFixed(4));
      el.style.setProperty("--esi-ss-handoff-scroll", fade.scroll.toFixed(4));
      el.style.setProperty("--esi-ss-post-handoff", postHandoff.toFixed(4));
      el.style.setProperty("--esi-ss-bridge", bridge.toFixed(4));
      el.style.setProperty("--esi-ss-handoff-cx", `${layout.cx.toFixed(2)}px`);
      el.style.setProperty("--esi-ss-handoff-cy", `${layout.cy.toFixed(2)}px`);
      el.style.setProperty("--esi-ss-handoff-size", `${layout.size.toFixed(2)}px`);
      el.style.setProperty("--esi-ss-cinema", s.cinema.toFixed(4));
      el.style.setProperty("--esi-ss-handoff-pulse", s.handoffPulse.toFixed(4));
      el.style.setProperty("--esi-ss-handoff-ring", s.handoffRing.toFixed(4));
      el.style.setProperty("--esi-ss-wake-shock", s.wakeShock.toFixed(4));
      el.style.setProperty("--esi-ss-scan-sweep", s.scanSweep.toFixed(4));
      el.style.setProperty("--esi-ss-spin-boost", cinema.spinBoost.toFixed(4));
      el.style.setProperty("--esi-ss-grid-ripple", s.gridRipple.toFixed(4));
      el.style.setProperty("--esi-ss-tile-spring", s.tileSpring.toFixed(4));
      el.style.setProperty("--esi-ss-connect-thread", s.connectThread.toFixed(4));
      el.style.setProperty("--esi-ss-connect-flash", s.connectFlash.toFixed(4));
      el.style.setProperty("--esi-ss-camera", s.cameraPush.toFixed(4));
      el.style.setProperty("--esi-ss-vignette", s.vignette.toFixed(4));
      document.documentElement.style.setProperty("--esi-ss-handoff", handoff.toFixed(4));
      document.documentElement.style.setProperty("--esi-ss-handoff-hero", fade.hero.toFixed(4));
      document.documentElement.style.setProperty("--esi-ss-handoff-scroll", fade.scroll.toFixed(4));
      document.documentElement.style.setProperty("--esi-ss-handoff-pulse", s.handoffPulse.toFixed(4));
      document.documentElement.dataset.esiHandoff = layout.morph ? "morph" : handoff >= 0.999 ? "done" : "idle";
      document.documentElement.dataset.esiHandoffHero = fade.hero > 0.02 ? "on" : "off";

      el.style.setProperty("--esi-ss-p", storyProgress.toFixed(4));
      el.style.setProperty("--esi-ss-act", act.toFixed(4));
      el.style.setProperty("--esi-ss-wake", s.wake.toFixed(4));
      el.style.setProperty("--esi-ss-open", s.open.toFixed(4));
      el.style.setProperty("--esi-ss-connect", s.connect.toFixed(4));
      el.style.setProperty("--esi-ss-draw", s.draw.toFixed(4));
      el.style.setProperty("--esi-ss-extrude", segments.extrude.toFixed(4));
      el.style.setProperty("--esi-ss-sketch-handoff", sketchHandoff.toFixed(4));
      el.style.setProperty("--esi-ss-model3d", model3dProgress.toFixed(4));
      el.style.setProperty("--esi-ss-extrude-reveal", actMotion.extrudeReveal.toFixed(4));
      el.style.setProperty("--esi-ss-grid-open", actMotion.gridOpen.toFixed(4));
      el.style.setProperty("--esi-ss-dial-shrink", board.dialShrink.toFixed(4));
      for (const [key, name] of SKETCH_VARS) {
        el.style.setProperty(name, board.sketch[key].toFixed(4));
      }
      for (const mark of board.rail.marks) {
        el.style.setProperty(`--esi-ss-mark-${mark.id}-lit`, mark.lit.toFixed(3));
        el.style.setProperty(`--esi-ss-mark-${mark.id}-here`, mark.here.toFixed(3));
      }
      placePen(el, handoff >= 0.999 ? board.pen : { target: null, t: 0, o: 0 });
      el.style.setProperty("--esi-ss-tile", s.tileSpring.toFixed(4));
      el.style.setProperty("--esi-ss-link", actMotion.link.toFixed(4));
      el.style.setProperty("--esi-ss-wake-glow", actMotion.wakeGlow.toFixed(4));
      el.style.setProperty("--esi-ss-online", actMotion.online.toFixed(4));
      el.style.setProperty("--esi-ss-cursor", actMotion.cursor.toFixed(4));
      el.style.setProperty("--esi-ss-sketch-reveal", actMotion.sketchReveal.toFixed(4));
      el.style.setProperty("--esi-ss-spindle-accent", spindle.accentArc.toFixed(4));
      el.style.setProperty("--esi-ss-rail", board.rail.fill.toFixed(4));
      el.style.setProperty("--esi-ss-rail-link", board.rail.link.toFixed(4));
      el.style.setProperty("--esi-ss-rail-cad", board.rail.cad.toFixed(4));
      el.style.setProperty("--esi-ss-rail-versions", board.rail.versions.toFixed(4));
      el.dataset.ssRailMode = board.rail.mode;
      el.dataset.ssHandoff = handoff >= 0.999 ? "done" : handoff > 0.02 ? "active" : "idle";
      el.dataset.ssHandoffMorph = layout.morph ? "1" : "0";
      el.style.setProperty("--esi-ss-beat", String(frame.beatIndex));
      el.style.setProperty("--esi-ss-t", frame.localT.toFixed(4));
      el.style.setProperty("--esi-ss-local", localEase.toFixed(4));

      SCROLL_STORY_LAYER_IDS.forEach((id, i) => {
        el.style.setProperty(`--esi-ss-env-${id}`, frame.envelopes[i].toFixed(3));
        el.style.setProperty(`--esi-ss-focus-${id}`, frame.focus[i].toFixed(3));
      });

      el.dataset.ssBeat = handoff < 0.999 ? "handoff" : frame.beat.id;

      setMotion({
        beatId: frame.beat.id,
        localT: localEase,
        focus: frame.focus[frame.beatIndex] ?? 0,
        sketchHandoff,
        model3dProgress,
        handoff,
        spindle,
        hud: board.hud,
      });

      const needsSmooth = SMOOTH_KEYS.some((k) => Math.abs(s[k] - target[k]) > 0.003);
      if (
        needsSmooth ||
        (handoff > 0.004 && handoff < 0.999) ||
        segments.extrude > 0.01
      ) {
        raf = requestAnimationFrame(update);
      }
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
      document.documentElement.style.removeProperty("--esi-ss-handoff");
      document.documentElement.style.removeProperty("--esi-ss-handoff-hero");
      document.documentElement.style.removeProperty("--esi-ss-handoff-scroll");
      document.documentElement.style.removeProperty("--esi-ss-handoff-pulse");
      delete document.documentElement.dataset.esiHandoff;
      delete document.documentElement.dataset.esiHandoffHero;
    };
  }, []);

  return (
    <section
      ref={ref}
      id="meet-doud"
      className="esi-scroll-story esi-scroll-story--films"
      style={{ height: "auto" }}
      aria-label="Doud scroll story"
    >
      <div className="esi-scroll-films">
        <figure>
          <video
            src="/doud-clips/doud-hey-doud-inkscape-to-blender.mp4"
            controls
            playsInline
            preload="metadata"
          />
          <figcaption>
            Hey Doud in Inkscape. A 120 by 80 by 40 mm box, then Build it.
          </figcaption>
        </figure>
        <figure>
          <video
            src="/doud-clips/doud-freecad-sketch-on-chair.mp4"
            controls
            playsInline
            preload="metadata"
          />
          <figcaption>Doud draws on the chair in FreeCAD.</figcaption>
        </figure>
      </div>
      <div className="esi-scroll-story__sticky">
        <div className="esi-scroll-story__visual">
          <ScrollStoryGrid className="esi-scroll-story__grid" />

          <div className="esi-scroll-story__stage">
            <ScrollStoryMotionProvider value={motion}>
              <ScrollStoryBeats />
            </ScrollStoryMotionProvider>
          </div>
        </div>

        <div className="esi-scroll-story__copy-rail">
          <div className="esi-scroll-story__bridge" aria-hidden>
            <p className="esi-scroll-story__bridge-eyebrow">Same Chronicle</p>
            <p className="esi-scroll-story__bridge-title">Now watch it build in CAD.</p>
          </div>

          {SCROLL_STORY_BEATS.map((beat, i) => {
            const layer = SCROLL_STORY_LAYER_IDS[i];
            const focusVar = `--esi-ss-focus-${layer}`;
            return (
              <article
                key={beat.id}
                className="esi-scroll-story__copy"
                data-beat={beat.id}
                style={{
                  opacity: `var(${focusVar}, 0)`,
                  transform: `translateY(calc((1 - var(${focusVar}, 0)) * 10px))`,
                  filter: `blur(calc((1 - var(${focusVar}, 0)) * 1px))`,
                  pointerEvents: "none",
                }}
              >
                <p className="esi-scroll-story__tag">{beat.tag}</p>
                <h2 className="esi-scroll-story__title">{beat.title}</h2>
                {beat.line ? <p className="esi-scroll-story__line">{beat.line}</p> : null}
              </article>
            );
          })}
        </div>

        <div className="esi-scroll-story__rail-foot">
          <ScrollStoryRail />
        </div>
      </div>
    </section>
  );
}

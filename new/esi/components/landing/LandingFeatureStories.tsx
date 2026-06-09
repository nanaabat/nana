"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { LandingCollaborateHighlight } from "@/components/landing/LandingCollaborateHighlight";
import { MergeCombineDiagram } from "@/components/landing/LandingMergeCarGraphic";

const SCROLL_VH_PER_STORY = 120;

type Story = {
  id: string;
  index: string;
  title: string;
};

const STORIES: Story[] = [
  { id: "memory", index: "01", title: "Every save stacks on one timeline" },
  { id: "together", index: "02", title: "Teammate updates appear in your window" },
  { id: "merge", index: "03", title: "Merge both changes or keep two branches" },
];

const STROKE = "rgba(255,255,255,0.88)";
const STROKE_DIM = "rgba(255,255,255,0.32)";

const MINI_CARS = [
  "M 4 14 L 4 10 L 10 8 L 18 8 L 22 10 L 22 14 Z",
  "M 4 14 L 4 9 L 11 7 L 20 7 L 24 9 L 24 14 Z M 11 9 L 16 7 L 20 9 Z",
  "M 3 14 L 3 9 L 10 7 L 20 7 L 25 9 L 25 14 Z M 12 8 L 17 7 L 21 9 Z M 12 10 L 18 10 L 18 13 L 12 13 Z",
  "M 3 14 L 3 9 L 10 7 L 20 7 L 25 9 L 25 14 Z M 12 8 L 17 7 L 21 9 Z M 12 10 L 18 10 L 18 13 L 12 13 Z M 14 8 L 20 8 L 20 10 L 14 10 Z",
  "M 3 14 L 3 9 L 10 7 L 20 7 L 25 9 L 25 14 Z M 12 8 L 17 7 L 21 9 Z M 12 10 L 18 10 L 18 13 L 12 13 Z M 14 8 L 20 8 L 20 10 L 14 10 Z",
];

const NODE_XS = [100, 220, 360, 500, 660];
const SPINE_LEN = 640;

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - (1 - x) ** 3;
}

function MemoryChapterVisual({ active, beat }: { active: boolean; beat: number }) {
  const b = active ? easeOutCubic(beat) : 0;
  const travelX = 80 + b * 580;

  return (
    <svg
      viewBox="0 0 800 360"
      className="esi-stories__chapter-svg esi-stories__chapter-svg--memory"
      style={{ "--beat": b } as CSSProperties}
      aria-hidden
    >
      <defs>
        <radialGradient id="esi-mem-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </radialGradient>
      </defs>

      <line x1={80} y1={240} x2={720} y2={240} stroke={STROKE_DIM} strokeWidth="1" />
      <line
        x1={80}
        y1={240}
        x2={720}
        y2={240}
        stroke={STROKE}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray={SPINE_LEN}
        style={{ strokeDashoffset: SPINE_LEN * (1 - b) }}
      />

      {NODE_XS.map((x, i) => {
        const threshold = (i + 0.35) / NODE_XS.length;
        const lit = active && b > threshold;
        const pop = lit ? Math.min(1, (b - threshold) * NODE_XS.length * 1.4) : 0;
        const isLast = i === NODE_XS.length - 1;

        return (
          <g key={i} style={{ opacity: lit ? 0.35 + pop * 0.65 : 0.22 }}>
            {lit ? (
              <ellipse
                cx={x}
                cy={210}
                rx={38 + pop * 8}
                ry={52 + pop * 10}
                fill="url(#esi-mem-glow)"
                style={{ opacity: pop * 0.85 }}
              />
            ) : null}
            <line x1={x} y1={168} x2={x} y2={236} stroke={STROKE_DIM} strokeWidth="1" />
            <rect
              x={x - 32}
              y={132}
              width={64}
              height={40}
              rx={4}
              fill="none"
              stroke={lit ? STROKE : STROKE_DIM}
              strokeWidth={isLast && lit ? 1.6 : 1}
              style={{
                transform: `scaleY(${0.55 + pop * 0.45})`,
                transformOrigin: `${x}px 172px`,
              }}
            />
            <g
              transform={`translate(${x - 28}, ${142}) scale(${0.82 + pop * 0.12})`}
              opacity={lit ? 0.4 + pop * 0.6 : 0.2}
            >
              <path d={MINI_CARS[i]!} fill="none" stroke={lit ? STROKE : STROKE_DIM} strokeWidth="1.1" />
              <circle cx={9} cy={14} r={2.5} fill="none" stroke={STROKE_DIM} strokeWidth="0.8" />
              <circle cx={21} cy={14} r={2.5} fill="none" stroke={STROKE_DIM} strokeWidth="0.8" />
            </g>
            <circle
              cx={x}
              cy={240}
              r={isLast && lit ? 6 + pop * 2 : 4}
              fill={lit ? STROKE : "rgba(255,255,255,0.35)"}
            />
            {lit && pop > 0.5 ? (
              <circle
                cx={x}
                cy={240}
                r={10 + pop * 6}
                fill="none"
                stroke={STROKE}
                strokeWidth="0.5"
                style={{ opacity: (pop - 0.5) * 0.5 }}
              />
            ) : null}
          </g>
        );
      })}

      {active && b > 0.04 ? (
        <g>
          <line
            x1={travelX - 42}
            y1={240}
            x2={travelX}
            y2={240}
            stroke={STROKE}
            strokeWidth="2"
            strokeLinecap="round"
            style={{ opacity: 0.35 + b * 0.45 }}
          />
          <circle cx={travelX} cy={240} r={7} fill={STROKE} />
          <circle
            cx={travelX}
            cy={240}
            r={14 + b * 6}
            fill="none"
            stroke={STROKE}
            strokeWidth="0.7"
            style={{ opacity: 0.25 + b * 0.35 }}
          />
          <circle
            cx={travelX}
            cy={240}
            r={22 + b * 10}
            fill="none"
            stroke={STROKE}
            strokeWidth="0.4"
            style={{ opacity: 0.12 + b * 0.2 }}
          />
        </g>
      ) : null}

      <path
        d="M 360 240 C 410 240, 420 198, 468 198"
        fill="none"
        stroke={STROKE}
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeDasharray={120}
        style={{
          strokeDashoffset: 120 * (1 - Math.max(0, (b - 0.52) / 0.48)),
          opacity: b > 0.5 ? Math.min(1, (b - 0.5) * 4) : 0,
        }}
      />
      <path
        d="M 360 240 C 410 240, 420 282, 468 282"
        fill="none"
        stroke={STROKE_DIM}
        strokeWidth="1.2"
        strokeDasharray="4 4"
        strokeLinecap="round"
        style={{
          opacity: b > 0.62 ? Math.min(1, (b - 0.62) * 5) : 0,
        }}
      />
    </svg>
  );
}

function TogetherChapterVisual({ active, beat }: { active: boolean; beat: number }) {
  const b = active ? easeOutCubic(beat) : 0;

  return (
    <div
      className={`esi-stories__together-stage ${active ? "is-active" : ""}`}
      style={{ "--beat": b } as CSSProperties}
    >
      <svg viewBox="0 0 480 120" className="esi-stories__ripples" aria-hidden>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const ringBeat = Math.max(0, b - i * 0.07);
          const scale = 0.7 + ringBeat * 0.55 + i * 0.04;
          return (
            <ellipse
              key={i}
              cx={240}
              cy={60}
              rx={(28 + i * 22) * scale}
              ry={(12 + i * 7) * scale}
              fill="none"
              stroke="rgba(255,255,255,0.42)"
              strokeWidth={1.4 - i * 0.12}
              style={{
                opacity: ringBeat > 0 ? Math.min(0.65, ringBeat * 1.2) * (1 - i * 0.1) : 0,
                transformOrigin: "240px 60px",
              }}
            />
          );
        })}
      </svg>
      <div
        className="esi-stories__together-mock"
        style={{
          opacity: active ? 0.25 + b * 0.75 : 0.2,
          transform: active ? `scale(${0.92 + b * 0.08}) translateY(${(1 - b) * 12}px)` : undefined,
        }}
      >
        <LandingCollaborateHighlight
          toastVisible={b > 0.48}
          carReveal={b > 0.22}
        />
      </div>
    </div>
  );
}

function MergeChapterVisual({ active, beat }: { active: boolean; beat: number }) {
  const b = active ? easeOutCubic(beat) : 0;

  return (
    <div
      className={`esi-stories__merge-stage ${active ? "is-active" : ""}`}
      style={
        {
          "--beat": b,
          opacity: active ? 0.3 + b * 0.7 : 0.25,
          transform: active ? `translateY(${(1 - b) * 24}px) scale(${0.94 + b * 0.06})` : undefined,
          filter: active ? `blur(${(1 - b) * 2}px)` : undefined,
        } as CSSProperties
      }
    >
      <MergeCombineDiagram variant="highlights" drawProgress={b} />
    </div>
  );
}

function ChapterVisual({
  id,
  active,
  beat,
}: {
  id: string;
  active: boolean;
  beat: number;
}) {
  switch (id) {
    case "memory":
      return <MemoryChapterVisual active={active} beat={beat} />;
    case "together":
      return <TogetherChapterVisual active={active} beat={beat} />;
    case "merge":
      return <MergeChapterVisual active={active} beat={beat} />;
    default:
      return null;
  }
}

function StoryPanelStacked({ story }: { story: Story }) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      setBeat(1);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          setBeat(1);
        }
      },
      { threshold: 0.4, rootMargin: "-8% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <article
      ref={ref}
      id={`story-${story.id}`}
      className={`esi-landing__stories-panel esi-landing__stories-panel--stacked ${visible ? "is-visible" : ""}`}
      aria-label={story.title}
    >
      <p className="esi-landing__stories-index" aria-hidden>
        {story.index}
      </p>
      <div className="esi-landing__stories-visual esi-landing__stories-visual--hero">
        <ChapterVisual id={story.id} active={visible} beat={beat} />
      </div>
    </article>
  );
}

function StoriesScrollStage() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [beat, setBeat] = useState(0);
  const [useSticky, setUseSticky] = useState(false);

  const updateIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const scrollable = rect.height - window.innerHeight;
    if (scrollable <= 0) return;
    const p = Math.min(1, Math.max(0, -rect.top / scrollable));
    const raw = p * STORIES.length;
    const idx = Math.min(STORIES.length - 1, Math.floor(raw));
    const frac = Math.min(1, Math.max(0, raw - idx));
    setActive(idx);
    setBeat(frac);
  }, []);

  const scrollToBeat = useCallback((i: number) => {
    const track = trackRef.current;
    if (!track) return;
    setActive(i);
    setBeat(0);
    const top = track.offsetTop + (i / STORIES.length) * (track.offsetHeight - window.innerHeight);
    window.scrollTo({ top, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setUseSticky(mq.matches && !motion.matches);
    apply();
    mq.addEventListener("change", apply);
    motion.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      motion.removeEventListener("change", apply);
    };
  }, []);

  useEffect(() => {
    if (!useSticky) return;
    updateIndex();
    window.addEventListener("scroll", updateIndex, { passive: true });
    window.addEventListener("resize", updateIndex, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateIndex);
      window.removeEventListener("resize", updateIndex);
    };
  }, [useSticky, updateIndex]);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash.startsWith("story-")) return;
    const idx = STORIES.findIndex((s) => `story-${s.id}` === hash);
    if (idx < 0) return;
    if (useSticky) {
      requestAnimationFrame(() => scrollToBeat(idx));
    } else {
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [useSticky, scrollToBeat]);

  if (!useSticky) {
    return (
      <div className="esi-landing__stories-stack">
        {STORIES.map((story) => (
          <StoryPanelStacked key={story.id} story={story} />
        ))}
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      className="esi-landing__stories-track"
      style={{ height: `${STORIES.length * SCROLL_VH_PER_STORY}vh` }}
    >
      <div className="esi-landing__stories-sticky">
        <nav className="esi-landing__stories-dots" aria-label="Chapters">
          {STORIES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`esi-landing__stories-dot ${i === active ? "is-active" : ""}`}
              aria-label={s.title}
              aria-current={i === active ? "step" : undefined}
              onClick={() => scrollToBeat(i)}
            />
          ))}
        </nav>

        <p className="esi-landing__stories-index esi-landing__stories-index--sticky" aria-hidden>
          {STORIES[active]!.index}
        </p>

        <div className="esi-landing__stories-hero">
          {STORIES.map((s, i) => (
            <div
              key={s.id}
              className={`esi-landing__stories-hero-slide ${i === active ? "is-active" : ""}`}
              aria-hidden={i !== active}
            >
              <ChapterVisual id={s.id} active={i === active} beat={i === active ? beat : 0} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LandingFeatureStories() {
  return (
    <section className="esi-landing__stories" aria-label="Three chapters">
      <StoriesScrollStage />
    </section>
  );
}

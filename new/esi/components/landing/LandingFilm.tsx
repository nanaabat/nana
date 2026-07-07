"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Landing — "Love at first version." cinematic moment.
 *
 * Apple's "Love at first Mac." pattern, in monochrome and with design
 * artifacts instead of laptops. Four mini canvases (v01 sketch, v05
 * wireframe, v08 composition, v12 final) animate in diagonally from the
 * four outside corners while the headline + subtitle + CTA fade up in the
 * center.
 *
 * Scroll-triggered: animation only fires when the section enters view, so
 * the entrance has theatre.
 */

type Props = {
  ctaHref: string;
  ctaLabel: string;
};

const STROKE = "rgba(255,255,255,0.7)";
const STROKE_DIM = "rgba(255,255,255,0.4)";

/**
 * The 4 canvases tell ONE design's journey through Esi's time machine:
 * v01 orthographic views → v05 rough massing → v08 refined surface →
 * v12 motion simulation. A car is the example, but the pattern reads to
 * any maker — building, robot, product, prop.
 */

function CanvasV01() {
  // v01 — orthographic four-up: FRONT · TOP · LEFT · PERSPECTIVE
  return (
    <svg viewBox="0 0 300 200" className="h-full w-full" aria-hidden>
      {/* Quadrant dividers */}
      <line x1="150" y1="14" x2="150" y2="190" stroke="rgba(255,255,255,0.16)" strokeWidth="1" strokeDasharray="2 3" />
      <line x1="20" y1="100" x2="280" y2="100" stroke="rgba(255,255,255,0.16)" strokeWidth="1" strokeDasharray="2 3" />

      {/* Quadrant labels */}
      <text x="22" y="24" fontSize="6.5" letterSpacing="2" fill="rgba(255,255,255,0.55)">FRONT</text>
      <text x="152" y="24" fontSize="6.5" letterSpacing="2" fill="rgba(255,255,255,0.55)">TOP</text>
      <text x="22" y="114" fontSize="6.5" letterSpacing="2" fill="rgba(255,255,255,0.55)">LEFT</text>
      <text x="152" y="114" fontSize="6.5" letterSpacing="2" fill="rgba(255,255,255,0.55)">PERSP</text>

      {/* FRONT view — narrow rectangle with two wheel circles */}
      <g>
        <rect x="56" y="50" width="64" height="34" fill="none" stroke={STROKE} strokeWidth="1.2" />
        <circle cx="66" cy="86" r="5" fill="none" stroke={STROKE} strokeWidth="1" />
        <circle cx="110" cy="86" r="5" fill="none" stroke={STROKE} strokeWidth="1" />
      </g>

      {/* TOP view — long rectangle */}
      <g>
        <rect x="178" y="55" width="86" height="30" rx="6" fill="none" stroke={STROKE} strokeWidth="1.2" />
        <line x1="220" y1="55" x2="220" y2="85" stroke={STROKE_DIM} strokeWidth="1" strokeDasharray="2 2" />
      </g>

      {/* LEFT view — side profile silhouette */}
      <g>
        <path d="M 30 158 L 30 142 L 50 142 L 60 130 L 100 130 L 110 142 L 130 142 L 130 158 Z"
              fill="none" stroke={STROKE} strokeWidth="1.2" />
        <circle cx="50" cy="158" r="5" fill="none" stroke={STROKE} strokeWidth="1" />
        <circle cx="110" cy="158" r="5" fill="none" stroke={STROKE} strokeWidth="1" />
      </g>

      {/* PERSPECTIVE — angled cube */}
      <g>
        <rect x="180" y="142" width="60" height="30" fill="none" stroke={STROKE} strokeWidth="1.2" />
        <rect x="194" y="132" width="60" height="30" fill="none" stroke={STROKE} strokeWidth="1.2" />
        <line x1="180" y1="142" x2="194" y2="132" stroke={STROKE} strokeWidth="1.2" />
        <line x1="240" y1="142" x2="254" y2="132" stroke={STROKE} strokeWidth="1.2" />
        <line x1="240" y1="172" x2="254" y2="162" stroke={STROKE} strokeWidth="1.2" />
      </g>
    </svg>
  );
}

function CanvasV05() {
  // v05 — rough massing of a car form, side profile with construction lines
  return (
    <svg viewBox="0 0 300 200" className="h-full w-full" aria-hidden>
      {/* Construction baselines */}
      <line x1="20" y1="148" x2="280" y2="148" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      <line x1="20" y1="86" x2="280" y2="86" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="2 3" />
      <line x1="20" y1="116" x2="280" y2="116" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="2 3" />

      {/* Boxy massing */}
      <path d="M 38 148 L 38 114 L 78 114 L 100 76 L 200 76 L 222 114 L 262 114 L 262 148 Z"
            fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="1.4" strokeLinejoin="round" />
      {/* Window block */}
      <rect x="108" y="86" width="84" height="28" fill="none" stroke={STROKE_DIM} strokeWidth="1" />
      {/* Wheels */}
      <circle cx="80" cy="148" r="13" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
      <circle cx="220" cy="148" r="13" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />

      {/* Dimension marker */}
      <line x1="38" y1="178" x2="262" y2="178" stroke={STROKE_DIM} strokeWidth="1" />
      <line x1="38" y1="175" x2="38" y2="181" stroke={STROKE_DIM} strokeWidth="1" />
      <line x1="262" y1="175" x2="262" y2="181" stroke={STROKE_DIM} strokeWidth="1" />
    </svg>
  );
}

function CanvasV08() {
  // v08 — refined surface, smoother curves, finer detail
  return (
    <svg viewBox="0 0 300 200" className="h-full w-full" aria-hidden>
      <line x1="20" y1="160" x2="280" y2="160" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />

      {/* Smooth car body */}
      <path d="M 32 158 C 32 134, 52 124, 72 124 C 86 124, 102 92, 130 80 C 162 70, 204 70, 226 92 C 240 104, 256 124, 268 130 L 268 158 Z"
            fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="1.4" />

      {/* Window curve */}
      <path d="M 100 116 C 130 80, 200 80, 228 116 Z"
            fill="rgba(20,22,28,0.55)" stroke={STROKE_DIM} strokeWidth="1" />

      {/* Door split */}
      <line x1="155" y1="116" x2="155" y2="156" stroke={STROKE_DIM} strokeWidth="1" />
      <line x1="155" y1="116" x2="160" y2="100" stroke={STROKE_DIM} strokeWidth="1" />

      {/* Wheels with hub detail */}
      <circle cx="80" cy="160" r="14" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
      <circle cx="80" cy="160" r="6" fill="none" stroke={STROKE_DIM} strokeWidth="1" />
      <circle cx="80" cy="160" r="2" fill={STROKE} />
      <circle cx="220" cy="160" r="14" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
      <circle cx="220" cy="160" r="6" fill="none" stroke={STROKE_DIM} strokeWidth="1" />
      <circle cx="220" cy="160" r="2" fill={STROKE} />

      {/* Headlight */}
      <ellipse cx="56" cy="138" rx="6" ry="3" fill="none" stroke={STROKE} strokeWidth="1" />
      {/* Side mirror */}
      <path d="M 100 110 L 96 100 L 104 100 Z" fill={STROKE} stroke="none" />
    </svg>
  );
}

function CanvasV12() {
  // v12 — final presentation, car in motion (simulation/drive test)
  return (
    <svg viewBox="0 0 300 200" className="h-full w-full" aria-hidden>
      {/* Ground line */}
      <line x1="20" y1="172" x2="280" y2="172" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />

      {/* Speed lines trailing behind */}
      <line x1="0"  y1="106" x2="36" y2="106" stroke="rgba(255,255,255,0.32)" strokeWidth="1" strokeLinecap="round" />
      <line x1="0"  y1="124" x2="48" y2="124" stroke="rgba(255,255,255,0.5)"  strokeWidth="1" strokeLinecap="round" />
      <line x1="0"  y1="142" x2="32" y2="142" stroke="rgba(255,255,255,0.3)"  strokeWidth="1" strokeLinecap="round" />
      <line x1="6"  y1="158" x2="44" y2="158" strokeOpacity="0.6" stroke="rgba(255,255,255,0.55)" strokeWidth="1" strokeLinecap="round" />

      {/* Refined car body */}
      <path d="M 60 160 C 60 140, 78 132, 96 132 C 108 132, 122 106, 146 96 C 174 86, 212 86, 232 106 C 246 118, 260 132, 272 134 L 272 160 Z"
            fill="rgba(255,255,255,0.08)" stroke={STROKE} strokeWidth="1.4" />

      {/* Window */}
      <path d="M 116 124 C 146 96, 212 96, 234 124 Z"
            fill="rgba(20,22,28,0.7)" stroke={STROKE_DIM} strokeWidth="1" />

      {/* Wheels — extra ring suggests motion blur */}
      <circle cx="100" cy="162" r="13" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
      <circle cx="100" cy="162" r="6"  fill="none" stroke={STROKE_DIM} strokeWidth="0.8" />
      <circle cx="100" cy="162" r="10" fill="none" stroke={STROKE_DIM} strokeWidth="0.6" strokeDasharray="2 2" />
      <circle cx="232" cy="162" r="13" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
      <circle cx="232" cy="162" r="6"  fill="none" stroke={STROKE_DIM} strokeWidth="0.8" />
      <circle cx="232" cy="162" r="10" fill="none" stroke={STROKE_DIM} strokeWidth="0.6" strokeDasharray="2 2" />

      {/* Headlight glow + beams */}
      <circle cx="270" cy="140" r="3.5" fill="rgba(255,255,255,0.95)" />
      <line x1="272" y1="138" x2="288" y2="134" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeLinecap="round" />
      <line x1="272" y1="142" x2="288" y2="142" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeLinecap="round" />

      {/* Tiny "DRIVE" label */}
      <text x="150" y="192" textAnchor="middle" fontSize="6.5" letterSpacing="3.5" fill="rgba(255,255,255,0.5)">
        DRIVE TEST
      </text>
    </svg>
  );
}

const CORNERS = [
  { id: "tl", label: "v01", Visual: CanvasV01 },
  { id: "tr", label: "v05", Visual: CanvasV05 },
  { id: "bl", label: "v08", Visual: CanvasV08 },
  { id: "br", label: "v12", Visual: CanvasV12 },
] as const;

export function LandingFilm({ ctaHref, ctaLabel }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const el = ref.current;
    if (!el) return;

    // If reduced-motion is on, just mark active immediately so content shows.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setActive(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={ref}
      className={`esi-landing__film ${active ? "is-active" : ""}`}
      aria-labelledby="film-title"
    >
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="esi-landing__film-stage">
          {CORNERS.map((c) => (
            <figure key={c.id} className={`esi-landing__film-canvas esi-landing__film-canvas--${c.id}`}>
              <div className="esi-landing__film-canvas-frame">
                <span className="esi-landing__film-canvas-tag">{c.label}</span>
                <div className="esi-landing__film-canvas-art">
                  <c.Visual />
                </div>
              </div>
            </figure>
          ))}

          <div className="esi-landing__film-text">
            <h2 id="film-title" className="esi-landing__film-headline">
              Every memory, finally yours.
            </h2>
            <p className="esi-landing__film-sub">
              Capture every save. Travel any version. Restore in one click.
            </p>
            <Link href={ctaHref} className="esi-landing__film-cta">
              <span className="esi-landing__film-cta-bracket" aria-hidden>[</span>
              <span className="esi-landing__film-cta-label">{ctaLabel}</span>
              <span className="esi-landing__film-cta-bracket" aria-hidden>]</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

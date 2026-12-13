"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { Chakra_Petch } from "next/font/google";
import { usePathname, useRouter } from "next/navigation";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { PHYSICAL_OS, type LandingVoice } from "@/lib/copy/physical-os";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";
import "./dark-hue-hero.css";

const chakraPetch = Chakra_Petch({
  weight: "700",
  subsets: ["latin"],
  display: "swap",
});

const MASCOT_DARK = "/doud-film/poster.png";
const MASCOT_LIGHT = "/doud-film/poster-light.png?v=2";

const ROLES = [
  "engineer",
  "architectural designer",
  "industrial designer",
  "machinist",
  "making buddy",
  "Everything",
  "woodworker",
  "electronics tech",
  "fabricator",
  "prototype shop",
  "making buddy",
  "Everything",
  "product designer",
  "game designer",
  "builder",
  "maker",
  "making buddy",
  "Everything",
] as const;

/**
 * Chakra Petch Bold, unitsPerEm 1000, drawn at FONT_SIZE with no tracking.
 * Pen x is the glyph origin. Vertical guides are the outline edges
 * (d/o xMin 50 xMax 542, u xMin 55 xMax 531). Horizontal guides are the
 * d ascender (yMax 714), the o/u top (yMax 498), and the baseline (yMin 0).
 * Gaps between those ink boxes are 70. Side margins are 27.
 */
const FONT_SIZE = 500;
const VIEW_W = 1240;
const VIEW_H = 404;
const BASE_Y = 380;
const CAP_Y = 23;
const X_Y = 131;
const LETTERS = [
  { ch: "d", x: 2 },
  { ch: "o", x: 318 },
  { ch: "u", x: 631.5 },
  { ch: "d", x: 942 },
] as const;
const INK_EDGES = [27, 273, 343, 589, 659, 897, 967, 1213] as const;

type SplashMode = "pending" | "play" | "settled";
type WordPhase = "hold" | "draft" | "rest";
type RoleMotion = "enter" | "show" | "exit";

function HueRoles({ paused }: { paused: boolean }) {
  const [index, setIndex] = useState(0);
  const [motion, setMotion] = useState<RoleMotion>("enter");

  useEffect(() => {
    if (paused) return;
    if (motion === "enter") {
      const frame = requestAnimationFrame(() => setMotion("show"));
      return () => cancelAnimationFrame(frame);
    }
    if (motion === "show") {
      const hold = window.setTimeout(() => setMotion("exit"), 2000);
      return () => clearTimeout(hold);
    }
    const exit = window.setTimeout(() => {
      setIndex((value) => (value + 1) % ROLES.length);
      setMotion("enter");
    }, 400);
    return () => clearTimeout(exit);
  }, [motion, paused]);

  const role = ROLES[index];
  const motionClass = paused ? "is-show" : `is-${motion}`;

  return (
    <span className="esi-hue-roles">
      {ROLES.map((item, itemIndex) => (
        <span key={`${item}-${itemIndex}`} className="esi-hue-roles__spacer" aria-hidden="true">
          {item}
        </span>
      ))}
      <span className="esi-hue-roles__active">
        <span
          className={`esi-hue-role ${motionClass}`}
          style={{ color: role === "Everything" ? "#ff4200" : "#8a8a8a" }}
          aria-live="polite"
        >
          {role}
        </span>
      </span>
    </span>
  );
}

/**
 * Orange construction points. Desktop only, and only for a fine pointer.
 * They pop in left to right on the ink corners while the wordmark drafts,
 * then fade at rest. Phone keeps the existing letter nodes and does not
 * mount this layer.
 */
function OrangePoints({ phase, paused }: { phase: WordPhase; paused: boolean }) {
  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)");
    const sync = () => setDesktop(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  if (paused || !desktop) return null;

  const corners = INK_EDGES.flatMap((x) => [CAP_Y, BASE_Y].map((y) => ({ x, y })));
  const motion = phase === "draft" ? " is-on" : phase === "rest" ? " is-rest" : "";

  return (
    <span className={`esi-hue-points${motion}`} aria-hidden="true">
      {corners.map((point) => (
        <span
          key={`${point.x}-${point.y}`}
          className="esi-hue-point"
          style={{
            left: `${(point.x / VIEW_W) * 100}%`,
            top: `${(point.y / VIEW_H) * 100}%`,
            animationDelay: `${(point.x / VIEW_W) * 0.6}s`,
          }}
        />
      ))}
    </span>
  );
}

function DoudWordmark({ phase, paused }: { phase: WordPhase; paused: boolean }) {
  const corners = INK_EDGES.flatMap((x) => [
    { x, y: CAP_Y },
    { x, y: BASE_Y },
  ]);

  return (
    <div className="esi-hue-wordmark" role="img" aria-label="doud">
      <span className="sr-only">doud</span>
      <div className="esi-hue-word-fit">
      <svg
        className={`esi-hue-word${phase === "hold" ? "" : ` is-${phase}`}`}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        aria-hidden="true"
        style={{ "--esi-hue-word-font": chakraPetch.style.fontFamily } as CSSProperties}
      >
        <g className="esi-hue-word__guides">
          {[CAP_Y, X_Y, BASE_Y].map((y) => (
            <line key={`h-${y}`} className="esi-hue-guide" x1="0" y1={y} x2={VIEW_W} y2={y} pathLength={1} />
          ))}
          {INK_EDGES.map((x) => (
            <line
              key={`v-${x}`}
              className="esi-hue-guide esi-hue-guide--tick"
              x1={x}
              y1="0"
              x2={x}
              y2={VIEW_H}
              pathLength={1}
            />
          ))}
        </g>
        <g className="esi-hue-word__strokes">
          {LETTERS.map((letter, index) => (
            <text
              key={`stroke-${letter.x}`}
              className="esi-hue-letter esi-hue-stroke"
              x={letter.x}
              y={BASE_Y}
              fontSize={FONT_SIZE}
              pathLength={1}
              style={{ "--i": index } as CSSProperties}
            >
              {letter.ch}
            </text>
          ))}
        </g>
        <g className="esi-hue-word__fills">
          {LETTERS.map((letter) => (
            <text
              key={`fill-${letter.x}`}
              className="esi-hue-letter"
              x={letter.x}
              y={BASE_Y}
              fontSize={FONT_SIZE}
              fill="currentColor"
            >
              {letter.ch}
            </text>
          ))}
        </g>
        <g>
          {corners.map((node) => (
            <rect
              key={`${node.x}-${node.y}`}
              className="esi-hue-node"
              x={node.x - 2.25}
              y={node.y - 2.25}
              width="4.5"
              height="4.5"
              style={{ "--nx": node.x / VIEW_W } as CSSProperties}
            />
          ))}
        </g>
      </svg>
      <OrangePoints phase={phase} paused={paused} />
      </div>
    </div>
  );
}

/**
 * Dark homepage opening. Light keeps LandingHeroBand.
 * Splash uses the transparent Doud still at /doud-film/poster.png.
 */
export function DarkHueHero({
  serverTheme = "dark",
  chrome = "esi",
  voice = "doud",
}: {
  serverTheme?: EsiTheme;
  /** Doud refresh is the mascot alone. ESI refresh keeps the ESI mark and the mascot. */
  chrome?: "esi" | "doud";
  /** esixvv.com reads as the physical operating system. Other hosts stay Doud. */
  voice?: LandingVoice;
}) {
  const theme = useEsiTheme(serverTheme);
  const { me, ready } = useLandingMe();
  const pathname = usePathname();
  const router = useRouter();
  const [mode, setMode] = useState<SplashMode>("pending");
  const [fade, setFade] = useState(false);
  const [phase, setPhase] = useState<WordPhase>("hold");
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    if (!ready || !me) return;
    if (pathname === "/") router.replace("/workspace");
  }, [ready, me, pathname, router]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduce(reduced);
    if (reduced) setPhase("rest");
    setMode("play");
  }, []);

  useEffect(() => {
    if (mode !== "play") return;
    const fadeAt = reduce ? 900 : 1800;
    const doneAt = reduce ? 1400 : 2300;
    const fadeTimer = window.setTimeout(() => {
      setFade(true);
      setPhase((current) => (current === "rest" ? current : "draft"));
    }, fadeAt);
    const doneTimer = window.setTimeout(() => setMode("settled"), doneAt);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [mode, reduce]);

  useEffect(() => {
    if (phase !== "draft") return;
    const settle = window.setTimeout(() => setPhase("rest"), 1500);
    return () => window.clearTimeout(settle);
  }, [phase]);

  return (
    <section className={`esi-landing__hero esi-hue-hero ${chakraPetch.className}`} data-hue-hero={theme}>
      <div className="esi-hue-hero__canvas">
        <div className="esi-hue-hero__stage">
          <div className="esi-hue-hero__copy">
            {voice === "esi-os" ? (
              <h1 className="esi-hue-hero__title">
                <span className="esi-hue-hero__your">{PHYSICAL_OS.headline}</span>
                <span className="esi-hue-os-line">{PHYSICAL_OS.line}</span>
              </h1>
            ) : (
              <h1 className="esi-hue-hero__title">
                <span className="esi-hue-hero__your">Your</span>
                <HueRoles paused={reduce} />
              </h1>
            )}
            {voice === "esi-os" ? <p className="esi-hue-os-sub">{PHYSICAL_OS.subline}</p> : null}
          </div>
          {voice === "esi-os" ? null : <DoudWordmark phase={phase} paused={reduce} />}
          <p className="esi-hue-douds esi-landing__memory-actions">
            {voice === "esi-os" ? (
              <>
                <Link href="/book" className="esi-landing__begin esi-landing__begin--quiet group">
                  <span className="esi-landing__begin-bracket" aria-hidden="true">[</span>
                  <span className="esi-landing__begin-label">Book a time</span>
                  <span className="esi-landing__begin-bracket" aria-hidden="true">]</span>
                </Link>
                <Link href="/start" className="esi-landing__begin esi-landing__begin--quiet esi-hue-join group">
                  <span className="esi-landing__begin-bracket" aria-hidden="true">[</span>
                  <span className="esi-landing__begin-label">Join</span>
                  <span className="esi-landing__begin-bracket" aria-hidden="true">]</span>
                </Link>
              </>
            ) : (
              <>
                <Link href="/meet-doud" className="esi-landing__begin esi-landing__begin--quiet group">
                  <span className="esi-landing__begin-bracket" aria-hidden="true">[</span>
                  <span className="esi-landing__begin-label">meet doud</span>
                  <span className="esi-landing__begin-bracket" aria-hidden="true">]</span>
                </Link>
                <Link href="/waitlist" className="esi-landing__begin esi-landing__begin--quiet esi-hue-join group">
                  <span className="esi-landing__begin-bracket" aria-hidden="true">[</span>
                  <span className="esi-landing__begin-label">join douds</span>
                  <span className="esi-landing__begin-bracket" aria-hidden="true">]</span>
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="esi-hue-bevel-wrap drop-shadow-2xl">
          <div className="esi-hue-bevel" aria-hidden="true" />
        </div>
      </div>
      {mode === "settled" ? null : (
        <div
          className={`esi-hue-splash${chrome === "doud" ? " esi-hue-splash--doud" : ""}${mode === "play" && !reduce ? " is-live" : ""}${reduce ? " is-settled" : ""}${fade ? " is-out" : ""}`}
          aria-hidden="true"
        >
          <EsiLogoMark size={112} className="esi-hue-splash__mark" />
          {voice === "esi-os" ? null : (
            <img
              className="esi-hue-splash__mascot"
              src={theme === "light" ? MASCOT_LIGHT : MASCOT_DARK}
              alt=""
              draggable={false}
            />
          )}
        </div>
      )}
    </section>
  );
}

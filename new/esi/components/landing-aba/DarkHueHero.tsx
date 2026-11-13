"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { Chakra_Petch } from "next/font/google";
import { usePathname, useRouter } from "next/navigation";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";
import "./dark-hue-hero.css";

const chakraPetch = Chakra_Petch({
  weight: "700",
  subsets: ["latin"],
  display: "swap",
});

const SPLASH_KEY = "esi-doud-hue-splash";
const MASCOT_SRC = "/doud-film/poster.png";

const ROLES = [
  "engineer",
  "architectural designer",
  "industrial designer",
  "machinist",
  "Everything",
  "woodworker",
  "electronics tech",
  "fabricator",
  "prototype shop",
  "Everything",
  "product designer",
  "builder",
  "maker",
  "you",
  "Everything",
] as const;

const LETTERS = [
  { ch: "d", x: 8 },
  { ch: "o", x: 168 },
  { ch: "u", x: 328 },
  { ch: "d", x: 488 },
] as const;

const VIEW_W = 680;
const LETTER_W = 148;

type SplashMode = "pending" | "play" | "settled";
type WordPhase = "hold" | "draft" | "rest";
type RoleMotion = "enter" | "show" | "exit";

function splashAlreadyPlayed() {
  try {
    return sessionStorage.getItem(SPLASH_KEY) === "1";
  } catch {
    return false;
  }
}

function markSplashPlayed() {
  try {
    sessionStorage.setItem(SPLASH_KEY, "1");
  } catch {
    /* Private mode can block storage. The splash still plays this visit. */
  }
}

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
          style={{ color: role === "Everything" ? "#ff4200" : "#333333" }}
          aria-live="polite"
        >
          {role}
        </span>
      </span>
    </span>
  );
}

function DoudWordmark({ phase }: { phase: WordPhase }) {
  const nodes = LETTERS.flatMap((letter) => [
    { x: letter.x, y: 22 },
    { x: letter.x + LETTER_W - 4.5, y: 22 },
    { x: letter.x, y: 160 },
    { x: letter.x + LETTER_W - 4.5, y: 160 },
  ]);

  return (
    <div className="esi-hue-wordmark">
      <svg
        className={`esi-hue-word${phase === "hold" ? "" : ` is-${phase}`}`}
        viewBox={`0 0 ${VIEW_W} 190`}
        role="img"
        aria-label="doud"
      >
        <g className="esi-hue-word__guides" aria-hidden="true">
          {[24, 86, 168].map((y) => (
            <line key={`h-${y}`} className="esi-hue-guide" x1="0" y1={y} x2={VIEW_W} y2={y} pathLength={1} />
          ))}
          {LETTERS.flatMap((letter) => [letter.x, letter.x + LETTER_W]).map((x) => (
            <line key={`v-${x}`} className="esi-hue-guide" x1={x} y1="0" x2={x} y2="190" pathLength={1} />
          ))}
        </g>
        <g className="esi-hue-word__strokes" aria-hidden="true">
          {LETTERS.map((letter) => (
            <text
              key={`stroke-${letter.x}`}
              className="esi-hue-letter esi-hue-stroke"
              x={letter.x}
              y="164"
              fontSize="150"
              textLength={LETTER_W}
              lengthAdjust="spacingAndGlyphs"
              pathLength={1}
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
              y="164"
              fontSize="150"
              textLength={LETTER_W}
              lengthAdjust="spacingAndGlyphs"
              fill="currentColor"
            >
              {letter.ch}
            </text>
          ))}
        </g>
        <g aria-hidden="true">
          {nodes.map((node) => (
            <rect
              key={`${node.x}-${node.y}`}
              className="esi-hue-node"
              x={node.x}
              y={node.y}
              width="4.5"
              height="4.5"
              style={{ "--nx": node.x / VIEW_W } as CSSProperties}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

/**
 * Dark homepage opening. Light keeps LandingHeroBand.
 * Splash uses the transparent Doud still at /doud-film/poster.png.
 */
export function DarkHueHero({ serverTheme = "dark" }: { serverTheme?: EsiTheme }) {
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
    if (reduced || splashAlreadyPlayed()) {
      setMode("settled");
      setPhase("rest");
      return;
    }
    markSplashPlayed();
    setMode("play");
  }, []);

  useEffect(() => {
    if (mode !== "play") return;
    const fadeTimer = window.setTimeout(() => {
      setFade(true);
      setPhase("draft");
    }, 1800);
    const doneTimer = window.setTimeout(() => setMode("settled"), 2300);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [mode]);

  useEffect(() => {
    if (phase !== "draft") return;
    const settle = window.setTimeout(() => setPhase("rest"), 1500);
    return () => window.clearTimeout(settle);
  }, [phase]);

  if (theme !== "dark") return null;

  return (
    <section className={`esi-landing__hero esi-hue-hero ${chakraPetch.className}`} data-hue-hero="dark">
      <div className="esi-hue-hero__canvas">
        <div className="esi-hue-hero__stage">
          <h1 className="esi-hue-hero__title">
            <span className="esi-hue-hero__your">Your</span>
            <HueRoles paused={reduce || phase === "hold"} />
          </h1>
          <DoudWordmark phase={phase} />
          <p className="esi-hue-hero__links">
            <Link href="/waitlist">for doud</Link>
            <Link href="/joindoudcampus">for douds</Link>
          </p>
        </div>
        <div className="esi-hue-bevel-wrap drop-shadow-2xl">
          <div className="esi-hue-bevel" aria-hidden="true" />
        </div>
      </div>
      {mode === "settled" ? null : (
        <div className={`esi-hue-splash${mode === "play" ? " is-live" : ""}${fade ? " is-out" : ""}`} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- transparent mascot still, no layout frame */}
          <img className="esi-hue-splash__mark" src={MASCOT_SRC} alt="" width={120} height={120} draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element -- transparent mascot still, no layout frame */}
          <img className="esi-hue-splash__mascot" src={MASCOT_SRC} alt="" draggable={false} />
        </div>
      )}
    </section>
  );
}

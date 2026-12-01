"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { Chakra_Petch } from "next/font/google";
import { usePathname, useRouter } from "next/navigation";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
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
  "builder",
  "maker",
  "you",
  "making buddy",
  "Everything",
] as const;

/** "doud" set like a full-width construction drawing. */
const LETTERS = [
  { ch: "d", x: 70 },
  { ch: "o", x: 350 },
  { ch: "u", x: 630 },
  { ch: "d", x: 910 },
] as const;

const VIEW_W = 1240;
const VIEW_H = 248;
const LETTER_W = 240;
const CAP_Y = 28;
const MID_Y = 118;
const BASE_Y = 214;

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

function DoudWordmark({ phase }: { phase: WordPhase }) {
  const ticks = LETTERS.flatMap((letter) => [letter.x, letter.x + LETTER_W]);
  const nodes = LETTERS.flatMap((letter) => [
    { x: letter.x, y: CAP_Y - 2 },
    { x: letter.x + LETTER_W - 4.5, y: CAP_Y - 2 },
    { x: letter.x, y: BASE_Y - 6 },
    { x: letter.x + LETTER_W - 4.5, y: BASE_Y - 6 },
  ]);

  return (
    <div className="esi-hue-wordmark" role="img" aria-label="doud">
      <span className="sr-only">doud</span>
      <svg
        className={`esi-hue-word${phase === "hold" ? "" : ` is-${phase}`}`}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        aria-hidden="true"
      >
        <g className="esi-hue-word__guides">
          {[CAP_Y, MID_Y, BASE_Y].map((y) => (
            <line key={`h-${y}`} className="esi-hue-guide" x1="0" y1={y} x2={VIEW_W} y2={y} pathLength={1} />
          ))}
          {ticks.map((x, index) => (
            <line
              key={`v-${x}-${index}`}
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
              y={BASE_Y - 8}
              fontSize="196"
              textLength={LETTER_W}
              lengthAdjust="spacingAndGlyphs"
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
              y={BASE_Y - 8}
              fontSize="196"
              textLength={LETTER_W}
              lengthAdjust="spacingAndGlyphs"
              fill="currentColor"
            >
              {letter.ch}
            </text>
          ))}
        </g>
        <g>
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
export function DarkHueHero({
  serverTheme = "dark",
  chrome = "esi",
}: {
  serverTheme?: EsiTheme;
  /** Doud refresh is the mascot alone. ESI refresh keeps the ESI mark and the mascot. */
  chrome?: "esi" | "doud";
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
            <h1 className="esi-hue-hero__title">
              <span className="esi-hue-hero__your">Your</span>
              <HueRoles paused={reduce} />
            </h1>
          </div>
          <DoudWordmark phase={phase} />
          <p className="esi-hue-hero__promise">
            Build physical things faster. Rewind mistakes. Fast-forward ideas.
          </p>
          <p className="esi-hue-douds esi-landing__memory-actions">
            <Link href="/meet-doud" className="esi-landing__begin esi-landing__begin--quiet group">
              <span className="esi-landing__begin-bracket" aria-hidden="true">
                [
              </span>
              <span className="esi-landing__begin-label">meet doud</span>
              <span className="esi-landing__begin-bracket" aria-hidden="true">
                ]
              </span>
            </Link>
            <Link href="/waitlist" className="esi-landing__begin esi-landing__begin--quiet group">
              <span className="esi-landing__begin-bracket" aria-hidden="true">
                [
              </span>
              <span className="esi-landing__begin-label">join douds</span>
              <span className="esi-landing__begin-bracket" aria-hidden="true">
                ]
              </span>
            </Link>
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
          {/* eslint-disable-next-line @next/next/no-img-element -- transparent mascot still, no layout frame */}
          <img
            className="esi-hue-splash__mascot"
            src={theme === "light" ? MASCOT_LIGHT : MASCOT_DARK}
            alt=""
            draggable={false}
          />
        </div>
      )}
    </section>
  );
}

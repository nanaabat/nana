"use client";

import type { CadStage } from "@/lib/landing/chronicle-timeline";
import type { CSSProperties } from "react";

/** Laptop CAD branch focus — what actually diverges in the design file. */
export type LaptopVariant = "main" | "display" | "chassis" | "merged" | "ship";

type Props = {
  stage: CadStage;
  lit: number;
  variant?: LaptopVariant;
  compact?: boolean;
  idSuffix?: string;
};

const STROKE = (lit: number) => `rgba(255,255,255,${0.65 + lit * 0.35})`;
const DIM = (lit: number) => `rgba(255,255,255,${0.35 + lit * 0.35})`;
const DISPLAY = (lit: number) => `rgba(56,189,248,${0.88 + lit * 0.12})`;
const CHASSIS = (lit: number) => `rgba(251,191,36,${0.92 + lit * 0.08})`;
const SHIP = (lit: number) => `rgba(52,211,153,${0.92 + lit * 0.08})`;

const HINGE = { x: 158, y: 138 };

/** Side-view open laptop CAD — display lid vs keyboard chassis read instantly. */
export function LaptopCadWireframe({
  stage,
  lit,
  variant = "main",
  compact = false,
  idSuffix = "",
}: Props) {
  const o = 0.38 + lit * 0.62;
  const gid = idSuffix.replace(/\W/g, "") || "a";
  const stroke = STROKE(lit);
  const dim = DIM(lit);
  const sw = compact ? 2.6 : 2.2;
  const swDim = compact ? 1.25 : 0.9;

  const showChassis = variant === "chassis" || variant === "merged" || variant === "ship" || variant === "main";
  const showDisplay = variant === "display" || variant === "merged" || variant === "ship" || variant === "main";
  const chassisFocus = variant === "chassis";
  const displayFocus = variant === "display";
  const shipFocus = variant === "ship";

  const chassisStroke = chassisFocus || shipFocus ? CHASSIS(lit) : stroke;
  const displayStroke = displayFocus || shipFocus ? DISPLAY(lit) : stroke;
  const chassisOp = chassisFocus ? o : showChassis ? o * (variant === "main" ? 0.72 : 0.95) : 0;
  const displayOp = displayFocus ? o : showDisplay ? o * (variant === "main" ? 0.72 : 0.95) : 0;

  const keyCols = compact ? 7 : 10;
  const keyRows = compact ? 2 : 3;

  return (
    <svg
      viewBox="0 0 320 200"
      className={`esi-chronicle-tm__cad${compact ? " esi-chronicle-tm__cad--compact" : ""}`}
      style={{ "--cad-lit": lit } as CSSProperties}
      aria-hidden
    >
      <defs>
        <linearGradient id={`esi-cad-glow-${gid}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(139,92,246,0.35)" />
          <stop offset="100%" stopColor="rgba(59,130,246,0.18)" />
        </linearGradient>
        <linearGradient id={`esi-cad-screen-${gid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(147,197,253,0.22)" />
          <stop offset="100%" stopColor="rgba(59,130,246,0.08)" />
        </linearGradient>
      </defs>

      <ellipse cx="160" cy="184" rx="96" ry="9" fill={`url(#esi-cad-glow-${gid})`} opacity={0.28 + lit * 0.4} />

      {/* ── Chassis / keyboard deck (wedge base) ── */}
      {showChassis ? (
        <g opacity={chassisOp}>
          <path
            d="M 48 156 L 58 142 L 262 142 L 272 156 L 266 168 L 54 168 Z"
            fill={chassisFocus ? "rgba(251,191,36,0.08)" : "none"}
            stroke={chassisStroke}
            strokeWidth={chassisFocus ? sw + 0.4 : sw}
            strokeLinejoin="round"
          />
          <path
            d="M 58 142 L 68 138 L 252 138 L 262 142"
            fill="none"
            stroke={chassisFocus ? CHASSIS(lit) : dim}
            strokeWidth={swDim}
          />
          {(chassisFocus || stage !== "shell") && (
            <>
              {Array.from({ length: keyRows }, (_, row) =>
                Array.from({ length: keyCols }, (_, col) => (
                  <rect
                    key={`${row}-${col}`}
                    x={72 + col * (compact ? 22 : 18)}
                    y={146 + row * (compact ? 12 : 10)}
                    width={compact ? 18 : 14}
                    height={compact ? 9 : 7}
                    rx={1.5}
                    fill="none"
                    stroke={chassisFocus ? CHASSIS(lit) : dim}
                    strokeWidth={swDim}
                    opacity={chassisFocus ? 0.9 : 0.65}
                  />
                )),
              )}
              <rect
                x="118"
                y="172"
                width="84"
                height={compact ? 18 : 16}
                rx="4"
                fill={chassisFocus ? "rgba(251,191,36,0.06)" : "none"}
                stroke={chassisFocus ? CHASSIS(lit) : dim}
                strokeWidth={chassisFocus ? swDim + 0.3 : swDim}
              />
            </>
          )}
          <circle cx={HINGE.x} cy={HINGE.y} r={compact ? 5 : 4} fill="none" stroke={chassisStroke} strokeWidth={swDim} />
        </g>
      ) : null}

      {/* ── Display / lid (open screen assembly) ── */}
      {showDisplay ? (
        <g opacity={displayOp}>
          <path
            d="M 72 138 L 78 58 L 248 52 L 254 138 Z"
            fill={displayFocus ? "rgba(147,197,253,0.1)" : "none"}
            stroke={displayStroke}
            strokeWidth={displayFocus ? sw + 0.4 : sw}
            strokeLinejoin="round"
          />
          <rect
            x="88"
            y="72"
            width="144"
            height={compact ? 52 : 58}
            rx="3"
            fill={`url(#esi-cad-screen-${gid})`}
            stroke={displayFocus ? DISPLAY(lit) : dim}
            strokeWidth={displayFocus ? sw : swDim + 0.2}
          />
          {displayFocus || variant === "merged" || variant === "ship" ? (
            <>
              <rect x="138" y="62" width="44" height="11" rx="5.5" fill="none" stroke={DISPLAY(lit)} strokeWidth={swDim + 0.2} />
              <circle cx="160" cy="67.5" r="2.2" fill={DISPLAY(lit)} />
              <line x1="88" y1="98" x2="232" y2="98" stroke={dim} strokeWidth="0.7" strokeDasharray="5 4" opacity={0.7} />
            </>
          ) : null}
          <line x1="72" y1="138" x2="254" y2="138" stroke={displayStroke} strokeWidth={swDim} />
        </g>
      ) : null}

      {variant === "merged" && !compact ? (
        <g opacity={o}>
          <line x1="52" y1="154" x2="30" y2="154" stroke={CHASSIS(lit)} strokeWidth="1.2" />
          <line x1="258" y1="88" x2="280" y2="88" stroke={DISPLAY(lit)} strokeWidth="1.2" />
        </g>
      ) : null}

      {shipFocus ? (
        <g opacity={o}>
          <path d="M 92 126 L 160 120 L 228 126" fill="none" stroke={SHIP(lit)} strokeWidth="1.6" />
        </g>
      ) : null}

      <line x1="160" y1="52" x2="160" y2="162" stroke={dim} strokeWidth="0.55" strokeDasharray="3 5" opacity={0.4 * o} />
    </svg>
  );
}

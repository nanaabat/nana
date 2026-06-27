import type { ChapterId } from "@/lib/copy/chapters";
import { CHAPTER_META } from "@/lib/landing/chapter-branch-ui";
import { fade, pathReveal } from "@/lib/landing/chapter-tablet-motion";

type ProgressProps = {
  drawProgress?: number;
};

type SceneTheme = {
  id: string;
  accent: string;
  highlight: string;
  deep: string;
  surface: string;
};

function themeFor(chapterId: ChapterId): SceneTheme {
  const m = CHAPTER_META[chapterId];
  return { id: chapterId, accent: m.accent, highlight: m.highlight, deep: m.deep, surface: m.surface };
}

function ProVoid({ theme }: { theme: SceneTheme }) {
  const { id, accent, highlight, deep } = theme;
  return (
    <>
      <defs>
        <linearGradient id={`${id}-void`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#000000" />
          <stop offset="55%" stopColor={deep} />
          <stop offset="100%" stopColor="#000000" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="transparent" />
          <stop offset="42%" stopColor={accent} stopOpacity="0.12" />
          <stop offset="50%" stopColor={highlight} stopOpacity="0.22" />
          <stop offset="58%" stopColor={accent} stopOpacity="0.08" />
          <stop offset="100%" stopColor="transparent" />
        </linearGradient>
        <linearGradient id={`${id}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.surface} />
          <stop offset="35%" stopColor={deep} />
          <stop offset="100%" stopColor="#000000" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={highlight} stopOpacity="0.95" />
          <stop offset="18%" stopColor={accent} stopOpacity="0.7" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.15" />
        </linearGradient>
        <linearGradient id={`${id}-conduit`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={deep} />
          <stop offset="50%" stopColor={accent} />
          <stop offset="100%" stopColor={highlight} />
        </linearGradient>
      </defs>
      <rect width={360} height={480} fill={`url(#${id}-void)`} />
      <rect width={360} height={480} fill={`url(#${id}-rim)`} />
    </>
  );
}

function Conduit({
  x1,
  y1,
  x2,
  y2,
  p,
  delay,
  theme,
  dashed,
  width = 5,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  p: number;
  delay: number;
  theme: SceneTheme;
  dashed?: boolean;
  width?: number;
}) {
  const lit = fade(p, delay, 0.2);
  return (
    <g style={{ opacity: lit }}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeWidth={width + 2} strokeLinecap="round" strokeDasharray={dashed ? "6 5" : undefined} />
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={theme.deep}
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray={dashed ? "6 5" : undefined}
        pathLength={1}
        style={pathReveal(p, delay)}
      />
      <line
        x1={x1}
        y1={y1 - 0.8}
        x2={x2}
        y2={y2 - 0.8}
        stroke={`url(#${theme.id}-conduit)`}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeDasharray={dashed ? "6 5" : undefined}
        pathLength={1}
        style={pathReveal(p, delay + 0.02)}
      />
      <line
        x1={x1}
        y1={y1 - 1.2}
        x2={x2}
        y2={y2 - 1.2}
        stroke={theme.highlight}
        strokeWidth={0.5}
        strokeLinecap="round"
        strokeOpacity={0.85}
        strokeDasharray={dashed ? "6 5" : undefined}
        pathLength={1}
        style={pathReveal(p, delay + 0.03)}
      />
    </g>
  );
}

function ConduitPath({
  d,
  p,
  delay,
  theme,
  dashed,
}: {
  d: string;
  p: number;
  delay: number;
  theme: SceneTheme;
  dashed?: boolean;
}) {
  const lit = fade(p, delay, 0.2);
  return (
    <g style={{ opacity: lit }}>
      <path d={d} fill="none" stroke="#000" strokeWidth="6" strokeLinecap="round" strokeDasharray={dashed ? "6 5" : undefined} />
      <path
        d={d}
        fill="none"
        stroke={theme.deep}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={dashed ? "6 5" : undefined}
        pathLength={1}
        style={pathReveal(p, delay, 0.28)}
      />
      <path
        d={d}
        fill="none"
        stroke={`url(#${theme.id}-conduit)`}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray={dashed ? "6 5" : undefined}
        pathLength={1}
        style={pathReveal(p, delay + 0.02, 0.28)}
      />
      <path
        d={d}
        fill="none"
        stroke={theme.highlight}
        strokeWidth="0.55"
        strokeLinecap="round"
        strokeOpacity={0.9}
        strokeDasharray={dashed ? "6 5" : undefined}
        pathLength={1}
        style={pathReveal(p, delay + 0.04, 0.28)}
      />
    </g>
  );
}

function Monolith({
  cx,
  cy,
  h,
  w,
  p,
  delay,
  theme,
  muted,
  extension,
  floors = 5,
}: {
  cx: number;
  cy: number;
  h: number;
  w: number;
  p: number;
  delay: number;
  theme: SceneTheme;
  muted?: boolean;
  extension?: boolean;
  floors?: number;
}) {
  const lit = muted ? 0.42 + fade(p, delay) * 0.5 : fade(p, delay, 0.12);
  const top = cy - h;
  const left = cx - w / 2;
  const right = cx + w / 2;
  const face = `M ${left} ${cy} L ${left} ${top + 20} L ${cx} ${top} L ${right} ${top + 20} L ${right} ${cy} Z`;
  const leftFace = `M ${left} ${cy} L ${left} ${top + 20} L ${cx} ${top} L ${cx} ${cy} Z`;

  return (
    <g style={{ opacity: lit }}>
      <path d={face} fill={`url(#${theme.id}-metal)`} stroke="none" />
      <path d={leftFace} fill="#000" fillOpacity={0.35} stroke="none" />
      <path d={face} fill="none" stroke={`url(#${theme.id}-edge)`} strokeWidth="1.6" pathLength={1} style={pathReveal(p, delay)} />
      <line x1={cx} y1={top} x2={cx} y2={top + 20} stroke={theme.highlight} strokeWidth="0.7" strokeOpacity={0.75} pathLength={1} style={pathReveal(p, delay + 0.04)} />

      {Array.from({ length: floors }, (_, i) => {
        const y = top + 26 + i * ((h - 40) / floors);
        return (
          <g key={i}>
            <line x1={left + 5} y1={y} x2={right - 5} y2={y} stroke="#000" strokeWidth="1.2" pathLength={1} style={pathReveal(p, delay + 0.05 + i * 0.03)} />
            <line
              x1={left + 5}
              y1={y - 0.5}
              x2={right - 5}
              y2={y - 0.5}
              stroke={theme.accent}
              strokeWidth="0.45"
              strokeOpacity={0.55}
              pathLength={1}
              style={pathReveal(p, delay + 0.06 + i * 0.03)}
            />
          </g>
        );
      })}

      <line x1={left - 10} y1={cy} x2={right + 10} y2={cy} stroke={theme.accent} strokeWidth="1.2" strokeOpacity={0.65} style={{ opacity: fade(p, delay + 0.08) }} />
      <line x1={left - 10} y1={cy - 0.6} x2={right + 10} y2={cy - 0.6} stroke={theme.highlight} strokeWidth="0.4" strokeOpacity={0.8} style={{ opacity: fade(p, delay + 0.08) }} />

      {extension ? (
        <g style={{ opacity: fade(p, delay + 0.2) }}>
          <rect x={right - 8} y={top + 6} width={w * 0.5} height={24} rx={1} fill={theme.surface} stroke={theme.accent} strokeWidth="1.2" />
          <path
            d={`M ${right} ${top + 18} L ${right + w * 0.38} ${top + 2} L ${right + w * 0.58} ${top + 18}`}
            fill="none"
            stroke={theme.highlight}
            strokeWidth="1"
            pathLength={1}
            style={pathReveal(p, delay + 0.22)}
          />
        </g>
      ) : null}
    </g>
  );
}

function Node({ cx, cy, r, p, delay, theme, hot }: { cx: number; cy: number; r: number; p: number; delay: number; theme: SceneTheme; hot?: boolean }) {
  const lit = fade(p, delay);
  return (
    <g style={{ opacity: lit }}>
      <circle cx={cx} cy={cy} r={r + 2} fill="#000" />
      <circle cx={cx} cy={cy} r={r} fill={hot ? theme.highlight : theme.surface} stroke={theme.accent} strokeWidth="1.2" />
      <circle cx={cx - r * 0.25} cy={cy - r * 0.3} r={r * 0.35} fill={theme.highlight} fillOpacity={0.55} />
    </g>
  );
}

/** Ch 1 — cobalt monoliths on a liquid-metal trunk. */
export function InheritArchitectureScene({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const theme = themeFor("inherit");
  const y = 368;

  return (
    <svg viewBox="0 0 360 480" className="esi-chapter-arch h-full w-full" aria-hidden data-chapter="inherit">
      <ProVoid theme={theme} />
      <Conduit x1={72} y1={y} x2={288} y2={y} p={p} delay={0.06} theme={theme} width={6} />
      <Conduit x1={108} y1={y} x2={168} y2={y} p={p} delay={0.14} theme={theme} />
      <Conduit x1={192} y1={y} x2={252} y2={y} p={p} delay={0.32} theme={theme} />
      <Monolith cx={84} cy={y} h={122} w={42} p={p} delay={0.1} floors={4} theme={theme} />
      <Monolith cx={180} cy={y} h={152} w={48} p={p} delay={0.26} floors={5} theme={theme} />
      <Monolith cx={276} cy={y} h={178} w={52} p={p} delay={0.44} extension floors={6} theme={theme} />
      <Node cx={108} cy={y} r={4} p={p} delay={0.52} theme={theme} />
      <Node cx={192} cy={y} r={4} p={p} delay={0.54} theme={theme} />
      <Node cx={252} cy={y} r={5} p={p} delay={0.56} theme={theme} hot />
    </svg>
  );
}

/** Ch 2 — molten peel, solo wing, amber rejoin. */
export function RejoinArchitectureScene({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const theme = themeFor("rejoin");
  const trunkY = 372;
  const soloX = 196;
  const soloY = 168;

  return (
    <svg viewBox="0 0 360 480" className="esi-chapter-arch h-full w-full" aria-hidden data-chapter="rejoin">
      <ProVoid theme={theme} />
      <Conduit x1={48} y1={trunkY} x2={312} y2={trunkY} p={p} delay={0.04} theme={theme} width={6} />
      <Monolith cx={108} cy={trunkY} h={160} w={50} p={p} delay={0.08} floors={5} theme={theme} />
      <ConduitPath d={`M 132 ${trunkY} Q 148 260 ${soloX} ${soloY + 48}`} p={p} delay={0.18} theme={theme} dashed />
      <g style={{ opacity: fade(p, 0.28) }}>
        <Monolith cx={soloX} cy={soloY + 48} h={76} w={36} p={p} delay={0.32} floors={3} theme={theme} />
      </g>
      <ConduitPath d={`M ${soloX + 24} ${soloY + 52} Q 248 300 280 ${trunkY}`} p={p} delay={0.5} theme={theme} />
      <g style={{ opacity: fade(p, 0.62) }}>
        <Monolith cx={272} cy={trunkY} h={168} w={52} p={p} delay={0.58} extension floors={6} theme={theme} />
      </g>
      <Node cx={132} cy={trunkY} r={4} p={p} delay={0.12} theme={theme} />
      <Node cx={soloX} cy={soloY + 48} r={4} p={p} delay={0.38} theme={theme} hot />
      <Node cx={280} cy={trunkY} r={5} p={p} delay={0.68} theme={theme} hot />
    </svg>
  );
}

/** Ch 3 — chrome fork from published monolith. */
export function ForkArchitectureScene({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const theme = themeFor("fork");
  const y = 360;

  return (
    <svg viewBox="0 0 360 480" className="esi-chapter-arch h-full w-full" aria-hidden data-chapter="fork">
      <ProVoid theme={theme} />
      <Conduit x1={72} y1={y} x2={168} y2={y} p={p} delay={0.1} theme={theme} />
      <Node cx={180} cy={y} r={6} p={p} delay={0.18} theme={theme} hot />
      <Conduit x1={192} y1={y} x2={288} y2={y} p={p} delay={0.28} theme={theme} width={6} />
      <Monolith cx={96} cy={y} h={132} w={44} p={p} delay={0.06} muted floors={4} theme={theme} />
      <Monolith cx={264} cy={y} h={182} w={54} p={p} delay={0.4} extension floors={6} theme={theme} />
    </svg>
  );
}

export { chapterSceneProgress, chapterTabletTurn } from "@/lib/landing/chapter-tablet-motion";

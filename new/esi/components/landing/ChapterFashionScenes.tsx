import {
  FIGURE_COLORS as C,
  fade,
  fashionFigurePaths,
  pathReveal,
  seg,
  tulleScribbles,
} from "@/lib/landing/chapter-fashion-figure";

type ProgressProps = {
  drawProgress?: number;
};

const MUTED = "rgba(44,44,44,0.42)";
const DIM = "rgba(44,44,44,0.16)";
const STROKE = "rgba(28,28,28,0.82)";

function PencilPath({
  d,
  p,
  delay,
  dur,
  width = 1.4,
  light,
}: {
  d: string;
  p: number;
  delay: number;
  dur?: number;
  width?: number;
  light?: boolean;
}) {
  return (
    <>
      <path d={d} fill="none" stroke={DIM} strokeWidth={width * 0.9} pathLength={1} />
      <path
        d={d}
        fill="none"
        stroke={light ? C.inkLight : C.ink}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        style={pathReveal(p, delay, dur)}
      />
    </>
  );
}

function ColorWash({
  children,
  p,
  delay,
  dur,
}: {
  children: React.ReactNode;
  p: number;
  delay: number;
  dur?: number;
}) {
  return <g style={{ opacity: fade(p, delay, dur) }}>{children}</g>;
}

function FashionFigure({
  pose,
  p,
  pencilDelay,
  colorDelay,
  muted,
  extendedSkirt,
  showBeret = true,
  ghost,
}: {
  pose: Parameters<typeof fashionFigurePaths>[0];
  p: number;
  pencilDelay: number;
  colorDelay: number;
  muted?: boolean;
  extendedSkirt?: boolean;
  showBeret?: boolean;
  ghost?: boolean;
}) {
  const f = fashionFigurePaths(pose);
  const scribbles = tulleScribbles(pose.cx, pose.cy, (pose.skirtSpread ?? 1) * (extendedSkirt ? 1.35 : 1) * 48, extendedSkirt ? 14 : 9, pose.cx * 7);
  const colorMul = muted ? 0.4 : ghost ? 0.22 : 1;

  return (
    <g style={{ opacity: ghost ? fade(p, pencilDelay) * 0.35 : muted ? 0.5 + fade(p, colorDelay) * 0.5 : 1 }}>
      {!ghost ? (
        <>
          <PencilPath d={f.head} p={p} delay={pencilDelay} />
          <PencilPath d={f.neck} p={p} delay={pencilDelay + 0.02} light />
          <PencilPath d={f.bodice} p={p} delay={pencilDelay + 0.04} />
          <PencilPath d={f.waist} p={p} delay={pencilDelay + 0.06} light />
          <PencilPath d={f.skirtL} p={p} delay={pencilDelay + 0.08} />
          <PencilPath d={f.skirtR} p={p} delay={pencilDelay + 0.1} />
          <PencilPath d={f.skirtMid} p={p} delay={pencilDelay + 0.09} light />
          {scribbles.map((d, i) => (
            <PencilPath key={i} d={d} p={p} delay={pencilDelay + 0.12 + i * 0.015} width={1.1} light />
          ))}
          <PencilPath d={f.armL} p={p} delay={pencilDelay + 0.05} light />
          <PencilPath d={f.armR} p={p} delay={pencilDelay + 0.05} light />
          {showBeret ? <PencilPath d={f.beret} p={p} delay={pencilDelay + 0.03} /> : null}
          {f.hair.map((d, i) => (
            <PencilPath key={i} d={d} p={p} delay={pencilDelay + 0.04 + i * 0.01} width={1.2} light />
          ))}
        </>
      ) : (
        <>
          <path d={f.bodice} fill="none" stroke={DIM} strokeWidth="1" />
          <path d={f.skirtL} fill="none" stroke={DIM} strokeWidth="1" />
          <path d={f.skirtR} fill="none" stroke={DIM} strokeWidth="1" />
        </>
      )}

      <ColorWash p={p} delay={colorDelay}>
        <ellipse cx={pose.cx} cy={pose.cy - 42 * (pose.scale ?? 1)} rx={16 * (pose.scale ?? 1)} ry={18 * (pose.scale ?? 1)} fill={C.skin} opacity={0.85 * colorMul} />
        {!ghost ? (
          <>
            <path d={f.faceEyeL} fill="none" stroke={C.ink} strokeWidth="1.2" opacity={colorMul} />
            <path d={f.faceEyeR} fill="none" stroke={C.ink} strokeWidth="1.2" opacity={colorMul} />
            <path d={f.lip} fill="none" stroke="#8b4545" strokeWidth="1.4" opacity={0.8 * colorMul} />
            {f.hair.map((d, i) => (
              <path key={i} d={d} fill="none" stroke={C.hair} strokeWidth={2.2} opacity={0.75 * colorMul} />
            ))}
            {showBeret ? <path d={f.beret} fill={C.beret} stroke={C.ink} strokeWidth="0.8" opacity={0.92 * colorMul} /> : null}
          </>
        ) : null}
        <path d={f.bodice} fill={C.bodice} stroke={C.ink} strokeWidth="0.6" opacity={0.9 * colorMul} />
        <path d={f.skirtL} fill={C.tulle} stroke="none" opacity={0.5 * colorMul} />
        <path d={f.skirtR} fill={C.tulleDeep} stroke="none" opacity={0.55 * colorMul} />
        {!ghost
          ? scribbles.map((d, i) => (
              <path key={`c-${i}`} d={d} fill="none" stroke={C.inkLight} strokeWidth="1" opacity={0.35 * colorMul} />
            ))
          : null}
        {!ghost ? <path d={f.leg} fill="none" stroke={C.skinShadow} strokeWidth="2.5" opacity={0.5 * colorMul} /> : null}
      </ColorWash>
    </g>
  );
}

function Ver({ x, y, label, p, delay }: { x: number; y: number; label: string; p: number; delay: number }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={7} letterSpacing="1.5" fill={MUTED} fontFamily="ui-monospace, monospace" style={{ opacity: fade(p, delay) }}>
      {label}
    </text>
  );
}

const HERO = { cx: 180, cy: 228, scale: 1.05, armOut: true as const, skirtSpread: 1.2 };

/** Ch 1 — one look, lineage ghosts, skirt extends. */
export function InheritFashionScene({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const w = 360;
  const h = 480;
  const skirt = 1 + fade(p, 0.55) * 0.35;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapter-fashion h-full w-full" aria-hidden>
      <rect width={w} height={h} fill="#ffffff" />

      <g style={{ opacity: fade(p, 0.08) * 0.5 }}>
        <FashionFigure pose={{ ...HERO, cx: 148, scale: 0.82, skirtSpread: 0.9 }} p={p} pencilDelay={0} colorDelay={0.15} ghost />
      </g>
      <g style={{ opacity: fade(p, 0.22) * 0.45 }}>
        <FashionFigure pose={{ ...HERO, cx: 164, scale: 0.92, skirtSpread: 1.05 }} p={p} pencilDelay={0} colorDelay={0.3} ghost />
      </g>

      <FashionFigure pose={{ ...HERO, skirtSpread: skirt }} p={p} pencilDelay={0.06} colorDelay={0.38} extendedSkirt={skirt > 1.2} />

      <line x1={100} y1={448} x2={260} y2={448} stroke={DIM} strokeWidth="1" style={{ opacity: fade(p, 0.5) }} />
      <Ver x={120} y={462} label="v01" p={p} delay={0.42} />
      <Ver x={180} y={462} label="v02" p={p} delay={0.52} />
      <Ver x={240} y={462} label="v03" p={p} delay={0.62} />
    </svg>
  );
}

/** Ch 2 — peel, solo detail, rejoin. */
export function RejoinFashionScene({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const w = 360;
  const h = 480;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapter-fashion h-full w-full" aria-hidden>
      <rect width={w} height={h} fill="#ffffff" />

      <line x1={48} y1={430} x2={312} y2={430} stroke={DIM} strokeWidth="1" pathLength={1} style={{ ...pathReveal(p, 0.04), opacity: fade(p, 0.04) }} />

      <path
        d="M 120 430 Q 140 280 200 160"
        fill="none"
        stroke={MUTED}
        strokeWidth="1.1"
        strokeDasharray="4 4"
        pathLength={1}
        style={pathReveal(p, 0.2, 0.28)}
      />

      <g style={{ opacity: fade(p, 0.32) }}>
        <FashionFigure pose={{ cx: 200, cy: 148, scale: 0.62, skirtSpread: 0.8 }} p={p} pencilDelay={0.28} colorDelay={0.48} showBeret={false} />
      </g>

      <path
        d="M 220 220 Q 260 320 280 430"
        fill="none"
        stroke={STROKE}
        strokeWidth="1.2"
        pathLength={1}
        style={pathReveal(p, 0.52, 0.28)}
      />

      <FashionFigure pose={HERO} p={p} pencilDelay={0.06} colorDelay={0.24} />
    </svg>
  );
}

/** Ch 3 — theirs → fork → yours. */
export function ForkFashionScene({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const w = 360;
  const h = 480;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapter-fashion h-full w-full" aria-hidden>
      <rect width={w} height={h} fill="#ffffff" />

      <line x1={72} y1={400} x2={180} y2={400} stroke={STROKE} strokeWidth="1.1" pathLength={1} style={pathReveal(p, 0.1)} />
      <circle cx={180} cy={400} r={4} fill={STROKE} style={{ opacity: fade(p, 0.18) }} />
      <line x1={196} y1={400} x2={300} y2={400} stroke={STROKE} strokeWidth="1.1" pathLength={1} style={pathReveal(p, 0.28)} />

      <FashionFigure pose={{ cx: 100, cy: 248, scale: 0.68 }} p={p} pencilDelay={0.06} colorDelay={0.18} muted />
      <FashionFigure pose={{ ...HERO, cx: 262, scale: 0.98, skirtSpread: 1.3 }} p={p} pencilDelay={0.36} colorDelay={0.55} extendedSkirt />

      <Ver x={180} y={418} label="cite" p={p} delay={0.68} />
    </svg>
  );
}

/** Scroll-synced draw progress inside the tablet (turn completes first, then sketch + color). */
export function chapterSceneProgress(beat: number) {
  const turnDone = seg(beat, 0, 0.42);
  const draw = seg(beat, 0.12, 0.95);
  return Math.min(1, turnDone * 0.15 + draw * 0.85);
}

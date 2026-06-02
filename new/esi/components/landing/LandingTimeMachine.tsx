/**
 * Landing time machine — universal abstract chronograph.
 *
 * One dial, no naming. No literal cars/planes/robots — just abstract design
 * artifacts that any maker reads into their own work:
 *   plan · 3D cube · spline · schematic · keyframe · frame · gear ·
 *   pen path · surface · layers · code · exploded view.
 *
 * The metaphor lives in the geometry:
 *   - 12 glyphs orbit slowly (saved versions over time)
 *   - the pointer at the top marks NOW
 *   - the small "v04" stamp above the pointer anchors the "version" idea
 *   - cardinal phases SKETCH / BUILD / REFINE / LAUNCH narrate the journey
 *
 * Pure SVG + CSS keyframes. Monochrome.
 */

type GlyphKind =
  | "plan"
  | "cube"
  | "spline"
  | "schematic"
  | "keyframe"
  | "filmframe"
  | "gear"
  | "penpath"
  | "surface"
  | "layers"
  | "code"
  | "exploded";

const STROKE = "rgba(255,255,255,0.85)";
const STROKE_DIM = "rgba(255,255,255,0.45)";

const PHASES = ["SKETCH", "BUILD", "REFINE", "LAUNCH"] as const;

/** 12 abstract universal glyphs — same set for every maker. */
const GLYPHS: GlyphKind[] = [
  "plan",       // 12 o'clock — active "NOW"
  "cube",
  "spline",
  "schematic",
  "keyframe",
  "filmframe",
  "gear",       // 6 o'clock
  "penpath",
  "surface",
  "layers",
  "code",
  "exploded",
];

function Glyph({ kind }: { kind: GlyphKind }) {
  const sw = 1;
  switch (kind) {
    case "plan":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <rect x="-7" y="-5" width="14" height="10" />
          <line x1="-1" y1="-5" x2="-1" y2="5" />
          <line x1="-1" y1="0" x2="7" y2="0" />
        </g>
      );
    case "cube":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw} strokeLinejoin="round">
          <rect x="-6" y="-3" width="9" height="9" />
          <rect x="-3" y="-6" width="9" height="9" />
          <line x1="-6" y1="-3" x2="-3" y2="-6" />
          <line x1="3" y1="-3" x2="6" y2="-6" />
          <line x1="3" y1="6" x2="6" y2="3" />
        </g>
      );
    case "spline":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <path d="M-7 5 C -3 -8, 3 8, 7 -5" />
          <rect x="-8.5" y="3.5" width="3" height="3" fill={STROKE} stroke="none" />
          <rect x="5.5" y="-6.5" width="3" height="3" fill={STROKE} stroke="none" />
        </g>
      );
    case "schematic":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <circle cx="-7" cy="0" r="1.5" fill={STROKE} />
          <line x1="-5.5" y1="0" x2="-1.5" y2="0" />
          <rect x="-1.5" y="-2" width="3" height="4" />
          <line x1="1.5" y1="0" x2="5.5" y2="0" />
          <circle cx="7" cy="0" r="1.5" fill={STROKE} />
        </g>
      );
    case "keyframe":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw} strokeLinejoin="round">
          <path d="M0 -7 L 7 0 L 0 7 L -7 0 Z" />
          <circle cx="0" cy="0" r="1.4" fill={STROKE} />
        </g>
      );
    case "filmframe":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <rect x="-7" y="-5" width="14" height="10" />
          <rect x="-7" y="-5" width="2" height="2" fill={STROKE} stroke="none" />
          <rect x="-7" y="3" width="2" height="2" fill={STROKE} stroke="none" />
          <rect x="5" y="-5" width="2" height="2" fill={STROKE} stroke="none" />
          <rect x="5" y="3" width="2" height="2" fill={STROKE} stroke="none" />
        </g>
      );
    case "gear":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <circle cx="0" cy="0" r="4.2" />
          <circle cx="0" cy="0" r="1.4" fill={STROKE} stroke="none" />
          {Array.from({ length: 8 }, (_, i) => {
            const angle = (i * 360) / 8;
            const rad = (angle * Math.PI) / 180;
            const x1 = Math.cos(rad) * 4.6;
            const y1 = Math.sin(rad) * 4.6;
            const x2 = Math.cos(rad) * 7;
            const y2 = Math.sin(rad) * 7;
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeLinecap="round" />;
          })}
        </g>
      );
    case "penpath":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <path d="M-7 7 L 3 -3" />
          <path d="M3 -3 L 7 -7" strokeDasharray="2 2" />
          <rect x="1.5" y="-4.5" width="3" height="3" />
          <circle cx="-7" cy="7" r="1.4" fill={STROKE} />
        </g>
      );
    case "surface":
      // Curved surface patch with isoparams — universal "form/surface"
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <path d="M-7 -2 C -3 -5.5, 3 -5.5, 7 -2 C 7 1.5, 3 4, -3 3.5 C -7 3, -7 1, -7 -2 Z" />
          <path d="M-5 -2 C -3 -0.5, 3 -0.5, 5 -2" stroke={STROKE_DIM} />
          <path d="M-5 1 C -3 2.5, 3 2.5, 5 1" stroke={STROKE_DIM} />
        </g>
      );
    case "layers":
      // Three offset planes — universal "layered work / history"
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw} strokeLinejoin="round">
          <path d="M-7 4 L -1 7 L 7 3 L 1 0 Z" />
          <path d="M-7 0 L -1 3 L 7 -1 L 1 -4 Z" />
          <path d="M-7 -4 L -1 -1 L 7 -5 L 1 -8 Z" />
        </g>
      );
    case "code":
      return (
        <g stroke={STROKE} strokeWidth={sw} strokeLinecap="round">
          <line x1="-6" y1="-4" x2="3" y2="-4" />
          <line x1="-3" y1="0" x2="6" y2="0" />
          <line x1="-6" y1="4" x2="0" y2="4" />
        </g>
      );
    case "exploded":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <rect x="-7.5" y="-7.5" width="5" height="5" />
          <rect x="2.5" y="-7.5" width="5" height="5" />
          <rect x="-7.5" y="2.5" width="5" height="5" />
          <rect x="2.5" y="2.5" width="5" height="5" />
        </g>
      );
  }
}

export function LandingTimeMachine() {
  const cx = 300;
  const cy = 300;
  const ringR = {
    phase: 280,
    tick: 248,
    moment: 200,
    midDash: 156,
    inner: 110,
  };

  const ticks = Array.from({ length: 60 }, (_, i) => i);
  const polar = (deg: number, r: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r] as const;
  };

  return (
    <div className="esi-landing__time-machine relative mx-auto w-full">
      <div className="aspect-square w-full">
        <svg viewBox="0 0 600 600" className="esi-landing__time-machine-svg h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="esi-tm-sweep" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
              <stop offset="60%" stopColor="rgba(255,255,255,0.05)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.7)" />
            </linearGradient>
          </defs>

          {/* Phase ring — labels engraved INSIDE so they never collide */}
          <g>
            <circle cx={cx} cy={cy} r={ringR.phase} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
            {[0, 90, 180, 270].map((angle, i) => {
              const [x, y] = polar(angle, ringR.phase - 18);
              return (
                <text
                  key={angle}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                 
                  fontSize={11}
                  letterSpacing={3}
                  fill="rgba(255,255,255,0.7)"
                >
                  {PHASES[i]}
                </text>
              );
            })}
          </g>

          {/* Outer dial ticks */}
          <g className="esi-landing__time-machine-ring esi-landing__time-machine-ring--outer">
            <circle cx={cx} cy={cy} r={ringR.tick} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={1} />
            {ticks.map((i) => {
              const angle = (i * 360) / 60;
              const long = i % 5 === 0;
              const innerR = long ? ringR.tick - 14 : ringR.tick - 6;
              const outerR = ringR.tick;
              const [x1, y1] = polar(angle, innerR);
              const [x2, y2] = polar(angle, outerR);
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={long ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.22)"}
                  strokeWidth={long ? 1.4 : 1}
                />
              );
            })}
          </g>

          {/* Moments ring — 12 universal glyphs orbiting */}
          <g className="esi-landing__time-machine-ring esi-landing__time-machine-ring--moments">
            <circle cx={cx} cy={cy} r={ringR.moment} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={1} strokeDasharray="1 4" />
            {GLYPHS.map((kind, idx) => {
              const angle = (idx * 360) / 12;
              const [x, y] = polar(angle, ringR.moment);
              const isActive = idx === 0;
              return (
                <g key={idx} transform={`translate(${x} ${y})`}>
                  {isActive ? (
                    <circle r="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.7)" strokeWidth={1} />
                  ) : (
                    <circle r="14" fill="rgba(20,22,28,0.85)" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
                  )}
                  <Glyph kind={kind} />
                </g>
              );
            })}
          </g>

          {/* Mid dashed ring */}
          <g className="esi-landing__time-machine-ring esi-landing__time-machine-ring--mid">
            <circle cx={cx} cy={cy} r={ringR.midDash} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={1} strokeDasharray="3 6" />
          </g>

          {/* Sweep beam */}
          <g className="esi-landing__time-machine-sweep">
            <rect x={cx - 4} y={cy - (ringR.tick - 8)} width="8" height={ringR.tick - 16} rx="3" fill="url(#esi-tm-sweep)" />
          </g>

          {/* Hour-hand pointer + tiny "v04" version stamp above the active glyph */}
          <g>
            <path
              d={`M ${cx - 5} ${cy - ringR.inner + 4} L ${cx + 5} ${cy - ringR.inner + 4} L ${cx} ${cy - (ringR.moment - 22)} Z`}
              fill="rgba(255,255,255,0.85)"
              stroke="rgba(255,255,255,0.95)"
              strokeWidth={0.8}
              strokeLinejoin="round"
            />
            <g transform={`translate(${cx} ${cy - ringR.moment + 32})`}>
              <rect x={-18} y={-8} width={36} height={16} rx={2} fill="rgba(20,22,28,0.95)" stroke="rgba(255,255,255,0.4)" strokeWidth={0.8} />
              <text
                x={0}
                y={3}
                textAnchor="middle"
               
                fontSize={9}
                letterSpacing={1.6}
                fill="rgba(255,255,255,0.95)"
              >
                v04
              </text>
            </g>
          </g>

          {/* Inner ring + sub-dial ticks */}
          <circle cx={cx} cy={cy} r={ringR.inner} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={1} />
          <g>
            {Array.from({ length: 24 }, (_, i) => i).map((i) => {
              const angle = i * 15;
              const long = i % 6 === 0;
              const innerR = long ? ringR.inner - 8 : ringR.inner - 4;
              const outerR = ringR.inner;
              const [x1, y1] = polar(angle, innerR);
              const [x2, y2] = polar(angle, outerR);
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={long ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.18)"}
                  strokeWidth={1}
                />
              );
            })}
          </g>

          {/* Crosshairs + NOW core */}
          <line x1={cx - 12} y1={cy} x2={cx + 12} y2={cy} stroke={STROKE_DIM} strokeWidth={1} />
          <line x1={cx} y1={cy - 12} x2={cx} y2={cy + 12} stroke={STROKE_DIM} strokeWidth={1} />
          <circle cx={cx} cy={cy} r={6.5} fill="rgba(255,255,255,0.95)" />
          <circle
            cx={cx}
            cy={cy}
            r={6.5}
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth={1.2}
            className="esi-landing__time-machine-pulse"
          />
        </svg>
      </div>
    </div>
  );
}

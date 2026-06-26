"use client";

const ESI_DEEP = "#0a0a0a";
const ESI_DIM = "#6b6b6b";
const ESI_ORANGE = "#ff4f00";
const ESI_ORANGE_HOT = "#ff6b1a";
const ESI_WHITE = "#ffffff";

type Variant = "v40" | "v80";

type Props = {
  variant: Variant;
};

const ORANGE = ESI_ORANGE;
const ORANGE_HOT = ESI_ORANGE_HOT;
const WHITE = ESI_WHITE;
const INK = "rgba(255,255,255,0.55)";
const WIRE = "rgba(255,255,255,0.38)";
const STONE = "#141414";
const STONE_HI = "#242424";

function IsoBox({
  cx,
  cy,
  w,
  d,
  h,
  top,
  left,
  right,
  stroke = ORANGE,
  wireframe,
  strokeDasharray,
  strokeWidth = 1.2,
}: {
  cx: number;
  cy: number;
  w: number;
  d: number;
  h: number;
  top: string;
  left: string;
  right: string;
  stroke?: string;
  wireframe?: boolean;
  strokeDasharray?: string;
  strokeWidth?: number;
}) {
  const hw = w / 2;
  const hd = d / 2;
  const topFace = `M ${cx} ${cy - h} L ${cx + hw} ${cy - h + hd * 0.5} L ${cx} ${cy - h + hd} L ${cx - hw} ${cy - h + hd * 0.5} Z`;
  const rightFace = `M ${cx + hw} ${cy - h + hd * 0.5} L ${cx + hw} ${cy + hd * 0.5} L ${cx} ${cy + hd} L ${cx} ${cy - h + hd} Z`;
  const leftFace = `M ${cx - hw} ${cy - h + hd * 0.5} L ${cx - hw} ${cy + hd * 0.5} L ${cx} ${cy + hd} L ${cx} ${cy - h + hd} Z`;

  if (wireframe) {
    return (
      <g fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" strokeDasharray={strokeDasharray}>
        <path d={topFace} />
        <path d={rightFace} />
        <path d={leftFace} />
      </g>
    );
  }

  return (
    <g stroke={stroke} strokeWidth="0.65" strokeOpacity={0.45}>
      <path d={leftFace} fill={left} />
      <path d={rightFace} fill={right} />
      <path d={topFace} fill={top} />
      <path d={topFace} fill="none" stroke={WHITE} strokeWidth="0.85" strokeOpacity={0.5} />
    </g>
  );
}

/** Scan lines — computer / CAD read */
function ScanLines() {
  return (
    <g stroke={WHITE} strokeWidth="0.5" opacity={0.14}>
      {[72, 108, 144, 180, 216].map((y) => (
        <line key={y} x1={0} y1={y} x2={400} y2={y} />
      ))}
    </g>
  );
}

/** v40 — blockout terminal: wire + solid cubes, orange platform, orbit ring */
function SkyHarborV40() {
  return (
    <svg viewBox="0 0 400 280" className="esi-sh-world esi-sh-world--v40" aria-hidden preserveAspectRatio="xMidYMax meet">
      <defs>
        <radialGradient id="sh40-floor" cx="50%" cy="80%" r="45%">
          <stop offset="0%" stopColor="rgba(255,79,0,0.2)" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
        <filter id="sh40-glow">
          <feGaussianBlur stdDeviation="1.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width={400} height={280} fill={ESI_DEEP} />
      <ScanLines />
      <ellipse cx={200} cy={232} rx={120} ry={36} fill="url(#sh40-floor)" />

      {/* Perspective floor */}
      <g stroke="rgba(255,255,255,0.06)" strokeWidth="0.5">
        {Array.from({ length: 10 }, (_, i) => (
          <line key={i} x1={24 + i * 36} y1={252} x2={100 + i * 22} y2={158} />
        ))}
      </g>

      {/* Orbit ring */}
      <ellipse cx={200} cy={118} rx={92} ry={26} fill="none" stroke={WIRE} strokeWidth="0.8" strokeDasharray="5 4" opacity={0.55} />

      {/* Orange horizon trace */}
      <line x1={0} y1={168} x2={400} y2={168} stroke={ORANGE} strokeWidth="0.6" opacity={0.35} filter="url(#sh40-glow)" />
      <circle cx={36} cy={168} r={3} fill={ORANGE} filter="url(#sh40-glow)" />

      {/* Platform — thick orange outline */}
      <IsoBox cx={200} cy={220} w={128} d={66} h={6} top="none" left="none" right="none" wireframe stroke={ORANGE} strokeWidth={2} />

      {/* Solid blockouts + wireframes */}
      <IsoBox cx={164} cy={214} w={26} d={20} h={32} top={STONE_HI} left={STONE} right="#1e1e1e" stroke={WIRE} />
      <IsoBox cx={200} cy={214} w={38} d={28} h={50} top={STONE_HI} left={STONE} right="#1e1e1e" stroke={WIRE} />
      <IsoBox cx={200} cy={214} w={38} d={28} h={50} top="none" left="none" right="none" wireframe stroke={ORANGE} strokeWidth={1.4} />
      <IsoBox cx={236} cy={214} w={22} d={18} h={24} top="none" left="none" right="none" wireframe stroke={WIRE} strokeDasharray="4 3" />

      <g stroke={WIRE} strokeWidth="0.7" fill="none" opacity={0.5}>
        <path d="M 174 202 L 174 162 L 226 162 L 226 202" strokeDasharray="3 2" />
        <line x1={174} y1={182} x2={226} y2={182} />
      </g>

      <IsoBox cx={76} cy={228} w={40} d={28} h={4} top="none" left="none" right="none" wireframe stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />

      <g className="esi-sh-world__hero esi-sh-world__hero--block">
        <rect x={192} y={178} width={12} height={16} fill={STONE} stroke={WIRE} strokeWidth="1" />
        <rect x={194} y={170} width={8} height={8} fill={STONE} stroke={WIRE} strokeWidth="1" />
      </g>

      <circle cx={272} cy={196} r={5} fill="none" stroke={ORANGE} strokeWidth="1.2" strokeDasharray="2 2" className="esi-sh-world__coin" />

      <text x={200} y={34} textAnchor="middle" fontSize={9} letterSpacing="3" fill={INK} fontFamily="ui-monospace, monospace">
        SKY HARBOR · v40
      </text>
      <text x={200} y={50} textAnchor="middle" fontSize={7} letterSpacing="1.5" fill={ESI_DIM} fontFamily="ui-monospace, monospace">
        blockout
      </text>
    </svg>
  );
}

/** v80 — Apple fluid metallic sculpture on black (Image 12) */
function SkyHarborV80() {
  return (
    <svg viewBox="0 0 400 280" className="esi-sh-world esi-sh-world--v80" aria-hidden preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="sh80-fluid-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5f0ff" />
          <stop offset="25%" stopColor="#e879f9" />
          <stop offset="55%" stopColor={ORANGE_HOT} />
          <stop offset="85%" stopColor="#ffc247" />
        </linearGradient>
        <linearGradient id="sh80-fluid-left" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="50%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id="sh80-fluid-right" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={ORANGE} />
          <stop offset="50%" stopColor="#ea580c" />
          <stop offset="100%" stopColor="#9333ea" />
        </linearGradient>
        <radialGradient id="sh80-bloom" cx="50%" cy="72%" r="42%">
          <stop offset="0%" stopColor="rgba(217,70,239,0.35)" />
          <stop offset="40%" stopColor="rgba(255,79,0,0.18)" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
        <filter id="sh80-spec">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <clipPath id="sh80-sculpt">
          <ellipse cx={200} cy={175} rx={118} ry={95} />
        </clipPath>
      </defs>

      <rect width={400} height={280} fill={ESI_DEEP} />
      <ellipse cx={200} cy={240} rx={140} ry={44} fill="url(#sh80-bloom)" />

      {/* Concentric ripples — fluid metal texture */}
      <g clipPath="url(#sh80-sculpt)" opacity={0.22}>
        {[28, 42, 58, 76, 96, 118].map((r, i) => (
          <ellipse
            key={r}
            cx={200}
            cy={168}
            rx={r * 1.1}
            ry={r * 0.42}
            fill="none"
            stroke={i % 2 === 0 ? "#e879f9" : ORANGE}
            strokeWidth="0.6"
          />
        ))}
      </g>

      <g className="esi-sh-world__citadel" filter="url(#sh80-spec)">
        <IsoBox cx={200} cy={228} w={172} d={88} h={12} top="url(#sh80-fluid-top)" left="url(#sh80-fluid-left)" right="url(#sh80-fluid-right)" stroke={WHITE} />
        <IsoBox cx={200} cy={214} w={148} d={76} h={8} top="#e879f9" left="#7c3aed" right={ORANGE} />

        <IsoBox cx={200} cy={202} w={52} d={36} h={82} top="url(#sh80-fluid-top)" left="url(#sh80-fluid-left)" right="url(#sh80-fluid-right)" />
        <IsoBox cx={200} cy={120} w={34} d={26} h={46} top="#f0abfc" left="#c026d3" right={ORANGE_HOT} />
        <IsoBox cx={200} cy={74} w={22} d={18} h={32} top={WHITE} left="#e879f9" right="#ffc247" />
        <path d="M 200 42 L 222 54 L 200 66 L 178 54 Z" fill="url(#sh80-fluid-top)" stroke={WHITE} strokeWidth="1.1" strokeOpacity={0.8} />
        <line x1={200} y1={42} x2={200} y2={26} stroke={WHITE} strokeWidth="1" strokeOpacity={0.7} />
        <circle cx={200} cy={24} r={3} fill={WHITE} className="esi-sh-world__spark" />

        <IsoBox cx={136} cy={214} w={36} d={26} h={54} top="#a78bfa" left="#6d28d9" right="#7c3aed" />
        <IsoBox cx={264} cy={214} w={40} d={28} h={64} top={ORANGE_HOT} left="#c2410c" right="#ea580c" />
        <IsoBox cx={272} cy={146} w={18} d={14} h={28} top="#f0abfc" left="#9333ea" right={ORANGE} />
      </g>

      {/* Specular highlights */}
      <path d="M 168 200 Q 200 188 232 200" fill="none" stroke={WHITE} strokeWidth="1.2" strokeOpacity={0.45} />
      <path d="M 182 148 Q 200 138 218 148" fill="none" stroke={WHITE} strokeWidth="0.9" strokeOpacity={0.35} />

      {[
        [186, 160], [204, 156], [196, 134], [208, 128], [200, 98],
        [130, 182], [146, 176], [252, 178], [266, 172],
      ].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width={4} height={5} rx={0.5} fill={WHITE} opacity={0.7 + (i % 3) * 0.1} />
      ))}

      <ellipse cx={200} cy={258} rx={130} ry={12} fill="rgba(124,58,237,0.12)" className="esi-sh-world__water" />

      <g className="esi-sh-world__hero esi-sh-world__hero--hd">
        <ellipse cx={212} cy={208} rx={12} ry={4} fill="rgba(217,70,239,0.35)" />
        <path d="M 208 192 L 212 178 L 216 192 Z" fill={ORANGE} />
        <rect x={209} y={192} width={6} height={12} rx={1} fill="#4c1d95" stroke={WHITE} strokeWidth="0.7" />
      </g>

      <g className="esi-sh-world__coin">
        <circle cx={280} cy={190} r={9} fill="url(#sh80-fluid-top)" stroke={WHITE} strokeWidth="1" />
        <text x={280} y={193} textAnchor="middle" fontSize={8} fill="#1a1a1a" fontWeight="bold">
          ★
        </text>
      </g>

      {[
        [64, 100], [330, 88], [350, 124],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.8} fill={WHITE} opacity={0.35} className="esi-sh-world__spark" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}

      <text x={200} y={30} textAnchor="middle" fontSize={9} letterSpacing="3" fill={INK} fontFamily="ui-monospace, monospace">
        SKY HARBOR · v80
      </text>
      <text x={200} y={46} textAnchor="middle" fontSize={7} letterSpacing="1.5" fill={ESI_DIM} fontFamily="ui-monospace, monospace">
        shipped
      </text>
    </svg>
  );
}

export function FloatingIsle2DScene({ variant }: Props) {
  return (
    <div className={`esi-gw-scene esi-gw-scene--${variant}`} aria-hidden>
      {variant === "v40" ? <SkyHarborV40 /> : <SkyHarborV80 />}
    </div>
  );
}

"use client";

/** Fashion dress sketches — editorial pencil → CAD lines. */
export type FashionSketchVariant = "raw" | "yours" | "theirs" | "merged";

type Props = {
  variant: FashionSketchVariant;
  cad?: boolean;
  editorial?: boolean;
  className?: string;
};

/** Editorial hero — couture pencil on paper (Robert Wun–inspired silhouette). */
function EditorialSketch() {
  return (
    <g className="esi-fc-sketch__editorial">
      <defs>
        <clipPath id="fc-skirt-clip">
          <path d="M 88 198 L 72 248 Q 64 310 78 368 L 140 378 L 202 368 Q 216 310 208 248 L 192 198 Z" />
        </clipPath>
        <clipPath id="fc-hat-clip">
          <path d="M 108 18 L 168 42 L 152 88 L 118 78 Z" />
        </clipPath>
      </defs>

      {/* Croquis ghost — long legs */}
      <g opacity={0.14} stroke="#1a1a1a" strokeWidth="0.5" fill="none">
        <line x1="140" y1="378" x2="132" y2="455" />
        <line x1="148" y1="378" x2="156" y2="455" />
        <ellipse cx="140" cy="52" rx="9" ry="11" />
      </g>

      {/* Skin wash */}
      <path
        d="M 124 62 Q 140 58 156 64 L 162 88 Q 164 108 158 124 L 152 138 Q 140 142 128 138 L 122 124 Q 116 108 118 88 Z"
        fill="rgba(210,165,130,0.22)"
      />
      <path
        d="M 128 138 L 124 168 Q 122 182 128 192 L 152 192 Q 158 182 156 168 L 152 138 Z"
        fill="rgba(200,155,120,0.18)"
      />

      {/* Conical striped headpiece */}
      <g clipPath="url(#fc-hat-clip)">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <line
            key={`hat-${i}`}
            x1={108 + i * 7}
            y1={12 + i * 2}
            x2={118 + i * 6}
            y2={92 - i}
            stroke={i % 2 === 0 ? "#1d1d1f" : "#fff"}
            strokeWidth={i % 2 === 0 ? 3.2 : 2.8}
          />
        ))}
      </g>
      <path
        d="M 108 18 L 168 42 L 152 88 L 118 78 Z"
        fill="none"
        stroke="#1d1d1f"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Face + earrings */}
      <path d="M 132 68 Q 140 64 148 68 Q 150 76 146 82 Q 140 86 134 82 Q 130 76 132 68" fill="none" stroke="#1d1d1f" strokeWidth="1.2" />
      <line x1="128" y1="74" x2="124" y2="88" stroke="#1d1d1f" strokeWidth="1" />
      <line x1="152" y1="74" x2="156" y2="88" stroke="#1d1d1f" strokeWidth="1" />

      {/* Bandeau */}
      <path
        d="M 122 124 L 118 138 L 162 138 L 158 124 Q 140 118 122 124 Z"
        fill="#fff"
        stroke="#1d1d1f"
        strokeWidth="1.6"
      />

      {/* Wing hips — architectural */}
      <path
        d="M 88 168 L 52 148 L 38 162 L 58 182 L 88 192 Z"
        fill="rgba(0,0,0,0.04)"
        stroke="#1d1d1f"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M 192 168 L 228 148 L 242 162 L 222 182 L 192 192 Z"
        fill="rgba(0,0,0,0.04)"
        stroke="#1d1d1f"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M 128 168 L 140 148 L 152 168 L 140 198 Z"
        fill="#fff"
        stroke="#1d1d1f"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />

      {/* Striped couture skirt */}
      <path
        d="M 88 198 L 72 248 Q 64 310 78 368 L 140 378 L 202 368 Q 216 310 208 248 L 192 198 Z"
        fill="#fafafa"
        stroke="#1d1d1f"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <g clipPath="url(#fc-skirt-clip)" opacity={0.92}>
        {Array.from({ length: 28 }, (_, i) => (
          <line
            key={`stripe-${i}`}
            x1={68 + i * 6.5}
            y1={192}
            x2={62 + i * 6.2}
            y2={382}
            stroke={i % 2 === 0 ? "#1d1d1f" : "transparent"}
            strokeWidth={3.2}
          />
        ))}
      </g>

      {/* Gloved arm */}
      <path
        d="M 52 148 Q 44 168 42 198 Q 40 218 48 232"
        fill="none"
        stroke="#1d1d1f"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <g clipPath="url(#fc-skirt-clip)" opacity={0.5}>
        {[0, 1, 2, 3].map((i) => (
          <line key={`glove-${i}`} x1={40 + i * 3} y1={198 + i * 8} x2={38 + i * 3} y2={228 + i * 8} stroke="#1d1d1f" strokeWidth="2" />
        ))}
      </g>

      {/* Other arm — hand on hip */}
      <path d="M 228 148 Q 236 168 238 192" fill="none" stroke="#1d1d1f" strokeWidth="2" strokeLinecap="round" />

      {/* Drape scribbles */}
      <g opacity={0.38} stroke="#1d1d1f" strokeWidth="0.9" fill="none">
        <path d="M 72 340 Q 58 352 48 368" />
        <path d="M 208 335 Q 222 348 232 362" />
        <path d="M 168 28 Q 178 22 188 30" />
        <path d="M 104 24 Q 96 18 88 26" />
      </g>

      {/* Heels */}
      <path d="M 128 455 L 124 468 M 152 455 L 158 468" fill="none" stroke="#1d1d1f" strokeWidth="1.6" strokeLinecap="round" />

      {/* Ink energy */}
      <g opacity={0.35}>
        <circle cx="34" cy="220" r="1.5" fill="#1d1d1f" />
        <circle cx="246" cy="200" r="1.2" fill="#1d1d1f" />
        <path d="M 28 180 L 32 184 M 252 260 L 256 256" stroke="#1d1d1f" strokeWidth="0.7" />
      </g>

      <line x1="48" y1="472" x2="232" y2="472" stroke="rgba(0,0,0,0.18)" strokeWidth="0.8" />
    </g>
  );
}

function CompactCoutureSketch({ stroke }: { stroke: string }) {
  return (
    <g className="esi-fc-sketch__couture-compact">
      <path d="M 88 22 L 118 32 L 108 52 L 98 48 Z" fill="none" stroke={stroke} strokeWidth="1.4" />
      <path d="M 92 52 L 88 62 L 112 62 L 108 52 Z" fill="#fff" stroke={stroke} strokeWidth="1.2" />
      <path d="M 78 68 L 58 62 L 52 72 L 68 78 Z" fill="none" stroke={stroke} strokeWidth="1.3" />
      <path d="M 122 68 L 142 62 L 148 72 L 132 78 Z" fill="none" stroke={stroke} strokeWidth="1.3" />
      <path d="M 88 78 L 82 98 L 118 98 L 112 78 Z" fill="#fff" stroke={stroke} strokeWidth="1.3" />
      <path d="M 82 98 L 72 148 L 78 198 L 100 204 L 100 98 Z" fill="none" stroke={stroke} strokeWidth="1.4" />
      <path d="M 118 98 L 128 148 L 122 198 L 100 204 L 100 98 Z" fill="none" stroke={stroke} strokeWidth="1.4" />
      <g opacity={0.4} stroke={stroke} strokeWidth="0.7">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <line key={i} x1={76 + i * 8} y1={102} x2={74 + i * 8} y2={196} />
        ))}
      </g>
    </g>
  );
}

function CroquisGuide({ stroke }: { stroke: string }) {
  return (
    <g opacity={0.3}>
      <ellipse cx="100" cy="28" rx="10" ry="12" fill="none" stroke={stroke} strokeWidth="0.6" />
      <line x1="100" y1="40" x2="100" y2="52" stroke={stroke} strokeWidth="0.5" />
      <line x1="78" y1="56" x2="122" y2="56" stroke={stroke} strokeWidth="0.5" />
      <line x1="88" y1="128" x2="86" y2="248" stroke={stroke} strokeWidth="0.4" />
      <line x1="112" y1="128" x2="114" y2="248" stroke={stroke} strokeWidth="0.4" />
    </g>
  );
}

function DressYours({ stroke, strokeDim, fill, cad }: { stroke: string; strokeDim: string; fill: string; cad: boolean }) {
  return (
    <g className="esi-fc-sketch__dress-yours">
      <path
        d="M 88 58 L 78 72 L 72 98 L 74 118 L 82 128 L 118 128 L 126 118 L 128 98 L 122 72 L 112 58 L 100 54 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={cad ? 1.6 : 2}
        strokeLinejoin="round"
      />
      <path
        d="M 82 128 Q 68 145 58 178 L 52 228 Q 68 238 88 242 L 100 244 L 112 242 L 132 238 Q 148 232 148 218 L 142 168 L 128 128 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={cad ? 1.7 : 2.1}
        strokeLinejoin="round"
      />
      <path d="M 100 132 Q 88 168 72 210" fill="none" stroke={strokeDim} strokeWidth={cad ? 0.9 : 1.1} />
      <path d="M 108 132 Q 118 175 128 215" fill="none" stroke={strokeDim} strokeWidth={cad ? 0.9 : 1.1} />
      {cad ? (
        <path d="M 72 98 L 128 98" fill="none" stroke="#ec4899" strokeWidth="1" strokeDasharray="3 2" />
      ) : null}
    </g>
  );
}

function DressTheirs({ stroke, strokeDim, fill, cad }: { stroke: string; strokeDim: string; fill: string; cad: boolean }) {
  return (
    <g className="esi-fc-sketch__dress-theirs">
      <path
        d="M 62 62 Q 48 58 38 72 L 32 88 Q 42 94 52 90 L 68 78 L 132 78 L 148 90 Q 158 94 168 88 L 162 72 Q 152 58 138 62 L 100 56 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={cad ? 1.7 : 2}
        strokeLinejoin="round"
      />
      <path
        d="M 68 78 L 64 108 L 66 128 L 134 128 L 136 108 L 132 78 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={cad ? 1.5 : 1.9}
      />
      <path
        d="M 66 128 Q 54 150 50 188 Q 48 220 62 238 Q 80 248 100 246 Q 120 248 138 238 Q 152 220 150 188 Q 146 150 134 128 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={cad ? 1.7 : 2.1}
        strokeLinejoin="round"
      />
      <path d="M 100 132 L 100 220" fill="none" stroke={strokeDim} strokeWidth="0.8" />
    </g>
  );
}

function DressMerged({ cad }: { cad: boolean }) {
  const stroke = cad ? "#2563eb" : "#1d1d1f";
  return (
    <g className="esi-fc-sketch__dress-merged">
      <path
        d="M 60 60 Q 46 56 34 70 L 28 86 Q 40 92 54 86 L 70 74 L 130 74 L 146 86 Q 160 92 172 86 L 166 70 Q 154 56 140 60 L 100 52 Z"
        fill="rgba(192,38,211,0.06)"
        stroke="#c026d3"
        strokeWidth={cad ? 1.6 : 2}
      />
      <path
        d="M 68 122 Q 56 148 50 182 L 48 224 Q 64 242 88 246 L 100 248 L 112 246 L 136 242 Q 152 228 150 198 L 144 158 L 132 122 Z"
        fill="rgba(236,72,153,0.06)"
        stroke="#ec4899"
        strokeWidth={cad ? 1.7 : 2.1}
      />
      <circle cx="100" cy="108" r="5" fill="#ff5722" opacity={0.9} />
    </g>
  );
}

export function FashionSketchArt({ variant, cad = false, editorial = false, className = "" }: Props) {
  const gid = `fc-${variant}-${cad ? "c" : "s"}-${editorial ? "e" : "n"}`;
  const stroke = cad ? "#2563eb" : "#1d1d1f";
  const strokeDim = cad ? "rgba(37,99,235,0.4)" : "rgba(0,0,0,0.28)";
  const fill = cad ? "rgba(37,99,235,0.05)" : "none";
  const vb = editorial ? "0 0 280 480" : "0 0 200 280";

  if (editorial && variant === "raw" && !cad) {
    return (
      <svg viewBox={vb} className={className} aria-hidden>
        <EditorialSketch />
      </svg>
    );
  }

  return (
    <svg viewBox={vb} className={className} aria-hidden>
      <defs>
        <pattern id={`${gid}-grid`} width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M 14 0 L 0 0 0 14" fill="none" stroke="rgba(37,99,235,0.14)" strokeWidth="0.45" />
        </pattern>
      </defs>
      {cad ? <rect width="200" height="280" fill={`url(#${gid}-grid)`} /> : null}
      {variant === "raw" && !cad ? (
        <CompactCoutureSketch stroke={stroke} />
      ) : variant === "merged" ? (
        <DressMerged cad={cad} />
      ) : variant === "theirs" ? (
        <DressTheirs stroke={stroke} strokeDim={strokeDim} fill={fill} cad={cad} />
      ) : (
        <DressYours stroke={stroke} strokeDim={strokeDim} fill={fill} cad={cad} />
      )}
      <ellipse cx="100" cy="254" rx="38" ry="5" fill={strokeDim} opacity={0.35} />
    </svg>
  );
}


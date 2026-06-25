import { TM_GLYPH_STROKE } from "@/lib/theme/svg-ink";

export type GlyphKind =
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

export const TIME_MACHINE_GLYPHS: GlyphKind[] = [
  "plan",
  "cube",
  "spline",
  "schematic",
  "keyframe",
  "filmframe",
  "gear",
  "penpath",
  "surface",
  "layers",
  "code",
  "exploded",
];

const STROKE = TM_GLYPH_STROKE;

export function TimeMachineGlyph({ kind }: { kind: GlyphKind }) {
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
            return (
              <line
                key={i}
                x1={Math.cos(rad) * 4.6}
                y1={Math.sin(rad) * 4.6}
                x2={Math.cos(rad) * 7}
                y2={Math.sin(rad) * 7}
              />
            );
          })}
        </g>
      );
    case "penpath":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <path d="M-7 4 L -2 -6 L 4 2 L 7 -4" />
          <circle cx="-2" cy="-6" r="1.2" fill={STROKE} stroke="none" />
          <circle cx="4" cy="2" r="1.2" fill={STROKE} stroke="none" />
        </g>
      );
    case "surface":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <ellipse cx="0" cy="2" rx="8" ry="3" />
          <path d="M-8 2 Q 0 -8 8 2" />
        </g>
      );
    case "layers":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw}>
          <rect x="-8" y="-6" width="16" height="4" rx="0.5" />
          <rect x="-8" y="0" width="16" height="4" rx="0.5" />
          <rect x="-8" y="6" width="16" height="4" rx="0.5" />
        </g>
      );
    case "code":
      return (
        <g fill="none" stroke={STROKE} strokeWidth={sw} fontFamily="monospace" fontSize={7}>
          <text x="-6" y="-2" fill={STROKE} stroke="none">
            {"{ }"}
          </text>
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

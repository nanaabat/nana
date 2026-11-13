import type { CSSProperties } from "react";

type DrawProps = {
  /** 0–1 top-to-bottom line reveal */
  draw: number;
};

function RhinoWire() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
      <path d="M28 168 C 90 150, 210 148, 292 170" opacity="0.4" />
      <path d="M48 164 L 160 196 L 274 162" opacity="0.28" />
      <path d="M70 158 L 118 92" opacity="0.28" />
      <path d="M250 156 L 206 90" opacity="0.28" />
      <path d="M118 92 C 132 78, 188 76, 206 90" />
      <path d="M118 92 C 108 118, 112 142, 128 162" />
      <path d="M206 90 C 218 116, 214 140, 198 160" />
      <path d="M128 162 C 148 174, 176 174, 198 160" />
      <path d="M132 108 C 150 100, 176 100, 194 110" opacity="0.7" />
      <path d="M130 128 C 150 120, 178 120, 196 130" opacity="0.7" />
      <path d="M128 148 C 150 142, 176 142, 196 150" opacity="0.7" />
      <path d="M160 84 L 162 168" opacity="0.35" />
    </g>
  );
}

function IlloCurves() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
      <path d="M78 118 C 96 62, 132 58, 150 96 C 164 126, 188 132, 214 86 C 228 64, 246 78, 252 108" />
      <path d="M92 128 C 120 104, 168 148, 214 112" opacity="0.75" />
      <path d="M70 92 C 108 140, 176 48, 236 120" opacity="0.45" />
      <circle cx="78" cy="118" r="2.2" fill="currentColor" stroke="none" />
      <circle cx="150" cy="96" r="2.2" fill="currentColor" stroke="none" />
      <circle cx="214" cy="86" r="2.2" fill="currentColor" stroke="none" />
      <circle cx="252" cy="108" r="2.2" fill="currentColor" stroke="none" />
    </g>
  );
}

function SheetLabel({ children, x }: { children: string; x: number }) {
  return (
    <text
      x={x}
      y="208"
      textAnchor="middle"
      fill="currentColor"
      stroke="none"
      fontSize={children.length > 12 ? 11 : 16}
      fontFamily="Palatino, Georgia, serif"
      fontStyle="italic"
    >
      {children}
    </text>
  );
}

/** White line sheet on the satellite screens. Ink follows the stage color. */
export function VerseSheetArt({ kind, draw }: DrawProps & { kind: "rhino" | "illustrator" }) {
  const style = { "--vf-draw": String(draw) } as CSSProperties;
  return (
    <div className="esi-vf-art" style={style}>
      <div className="esi-vf-art__draw">
        <svg viewBox="0 0 320 220" aria-hidden>
          {kind === "rhino" ? <RhinoWire /> : <IlloCurves />}
          <SheetLabel x={160}>
            {kind === "rhino" ? "Sheet 1" : "Doud on Illustrator · Sheet 2"}
          </SheetLabel>
        </svg>
      </div>
    </div>
  );
}

/** Center vault: the same two sheets, side by side. */
export function VerseVaultArt({
  rhino,
  illo,
  linked,
  preview = 0,
}: {
  rhino: number;
  illo: number;
  linked: number;
  preview?: number;
}) {
  const style = { "--vf-link": String(linked) } as CSSProperties;
  return (
    <div className="esi-vf-vault" style={style}>
      <p className="esi-vf-vault__kicker">Vault</p>
      <div className="esi-vf-vault__sheet">
        <VerseSheetArt kind="rhino" draw={rhino} />
      </div>
      <span className="esi-vf-vault__link" aria-hidden />
      <span className="esi-vf-vault__preview" style={{ opacity: preview }} aria-hidden>
        kept
      </span>
      <div className="esi-vf-vault__sheet">
        <VerseSheetArt kind="illustrator" draw={illo} />
      </div>
    </div>
  );
}

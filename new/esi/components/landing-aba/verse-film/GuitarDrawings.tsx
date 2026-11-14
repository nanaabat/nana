/**
 * One guitar, three drawings. Stroke stays at the original thin weight (1.35 / 0.9).
 * The viewBox is the guitar, so the artwork fills the screen when the SVG is scaled.
 */

const ink = {
  fill: "none" as const,
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** Horizontal acoustic guitar. Headstock, neck, body, sound hole. */
function GuitarFront() {
  return (
    <g>
      <path {...ink} strokeWidth={0.9} strokeDasharray="2.2 2.4" d="M28 90 H300" opacity={0.45} />
      <path {...ink} strokeWidth={1.35} d="M36 78c-8 4-12 10-10 18 2 8 10 12 18 8l6-4" />
      <path {...ink} strokeWidth={1.35} d="M48 74v32" />
      <path {...ink} strokeWidth={0.9} d="M40 82h8M40 90h8M40 98h8" />
      <path {...ink} strokeWidth={1.35} d="M48 78h78c2 0 4 4 4 12s-2 12-4 12H48" />
      <path {...ink} strokeWidth={0.9} d="M62 78v24M74 78v24M86 78v24M98 78v24M110 78v24" />
      <path
        {...ink}
        strokeWidth={1.35}
        d="M130 70c18-16 40-20 62-8 16 8 28 8 46 0 22-10 48-6 62 16 10 16 8 36-4 50-14 16-36 22-58 16-16-4-28-2-42 6-18 10-40 8-58-4-12-8-16-22-10-40 6-16 16-28 32-36z"
      />
      <circle {...ink} strokeWidth={1.35} cx="196" cy="90" r="14" />
      <circle {...ink} strokeWidth={0.9} cx="196" cy="90" r="4" />
      <path {...ink} strokeWidth={1.35} d="M214 82h22M214 98h22M214 82v16" />
      <path {...ink} strokeWidth={0.9} d="M48 86h168M48 94h168" />
    </g>
  );
}

/** Body and neck drawn apart. An Illustrator construction, not another copy of the front. */
export function IllustratorGuitar() {
  return (
    <svg viewBox="0 0 320 180" className="esi-vf-sketch" aria-hidden>
      <path {...ink} strokeWidth={0.9} strokeDasharray="2.2 2.4" d="M24 48 H150" opacity={0.5} />
      <path {...ink} strokeWidth={1.35} d="M28 36c-8 4-12 10-10 18 2 8 10 12 18 8l6-4" />
      <path {...ink} strokeWidth={1.35} d="M40 32v32" />
      <path {...ink} strokeWidth={1.35} d="M40 36h86c2 0 4 4 4 12s-2 12-4 12H40" />
      <path {...ink} strokeWidth={0.9} d="M56 36v24M70 36v24M84 36v24M98 36v24M112 36v24" />
      <path
        {...ink}
        strokeWidth={1.35}
        d="M150 96c16-18 38-22 58-8 14 10 26 10 42 2 20-10 44-4 56 16 8 14 6 32-6 44-14 14-34 18-54 12-14-4-24-2-38 6-16 8-36 6-52-6-10-8-14-20-8-34 6-16 16-26 32-32z"
      />
      <circle {...ink} strokeWidth={1.35} cx="214" cy="124" r="12" />
      <path {...ink} strokeWidth={0.9} d="M128 48c10 18 16 40 18 62" opacity={0.7} />
    </svg>
  );
}

export function RhinoGuitar() {
  return (
    <svg viewBox="0 0 320 180" className="esi-vf-sketch" aria-hidden>
      <GuitarFront />
    </svg>
  );
}

/** The front again, left of a history list drawn as lines the words sit beside. */
export function RhinoHistoryGuitar() {
  return (
    <svg viewBox="0 0 320 180" className="esi-vf-sketch" aria-hidden>
      <g transform="translate(-20 18) scale(0.72)">
        <GuitarFront />
      </g>
    </svg>
  );
}

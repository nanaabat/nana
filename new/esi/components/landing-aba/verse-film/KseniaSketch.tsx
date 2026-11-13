/**
 * Ksenia's coat. One design, drawn as clean line work.
 * Not the dress-film looks.
 */

const ink = {
  fill: "none" as const,
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function CoatFront() {
  return (
    <g>
      <path {...ink} strokeWidth={1.35} d="M78 46c-6-12-20-12-26 0l-8 18-16 8c-14 22-20 52-16 78 2 10 10 16 18 14l10-22" />
      <path {...ink} strokeWidth={1.35} d="M82 46c6-12 20-12 26 0l8 18 16 8c14 22 20 52 16 78-2 10-10 16-18 14l-10-22" />
      <path {...ink} strokeWidth={1.25} d="M62 64c-4 28-8 70-10 150-1 16 4 28 16 32h44c12-4 17-16 16-32-2-80-6-122-10-150" />
      <path {...ink} strokeWidth={1.15} d="M70 58c6 12 14 16 20 16s14-4 20-16" />
      <path {...ink} strokeWidth={1.15} d="M80 74c-4 40-8 90-8 168" />
      <path {...ink} strokeWidth={1.15} d="M48 168h64" />
      <path {...ink} strokeWidth={1.15} d="M70 160h20v16H70z" />
      <circle {...ink} strokeWidth={1.1} cx="92" cy="104" r="2.1" />
      <circle {...ink} strokeWidth={1.1} cx="92" cy="124" r="2.1" />
      <circle {...ink} strokeWidth={1.1} cx="92" cy="144" r="2.1" />
      <circle {...ink} strokeWidth={1.1} cx="70" cy="114" r="2.1" />
      <circle {...ink} strokeWidth={1.1} cx="70" cy="134" r="2.1" />
      <path {...ink} strokeWidth={1.1} d="M52 196h26v20H52zM82 196h26v20H82z" />
      <path {...ink} strokeWidth={1} d="M54 196v-7M106 196v-7" />
      <path {...ink} strokeWidth={1.05} d="M58 248c8 5 14 7 22 5M102 246c-6 7-14 9-24 5" />
    </g>
  );
}

function CuffStudy() {
  return (
    <g>
      <path {...ink} strokeWidth={1.2} d="M16 16h48c8 0 12 8 12 16v30c0 8-6 14-14 14H18c-8 0-14-6-14-14V32c0-8 4-16 12-16z" />
      <path {...ink} strokeWidth={1.05} d="M6 34h70M6 48h70" />
      <circle {...ink} strokeWidth={1.05} cx="40" cy="60" r="3" />
    </g>
  );
}

/** Built form, with the construction lines a model keeps. */
export function RhinoModel() {
  return (
    <svg viewBox="0 0 200 300" className="esi-vf-sketch" aria-hidden>
      <path {...ink} strokeWidth={0.75} strokeDasharray="2.4 3" d="M100 16v268" opacity={0.5} />
      <path {...ink} strokeWidth={0.75} strokeDasharray="2.4 3" d="M24 86h152" opacity={0.4} />
      <path {...ink} strokeWidth={0.75} strokeDasharray="2.4 3" d="M28 274h144" opacity={0.4} />
      <g transform="translate(20 10)">
        <CoatFront />
      </g>
      <path {...ink} strokeWidth={1.05} d="M152 96c14 10 20 32 18 58-2 34-8 72-12 104" opacity={0.8} />
      <path {...ink} strokeWidth={0.95} d="M136 132c12 4 22 8 34 10M134 206c14 2 26 6 36 10" opacity={0.65} />
    </svg>
  );
}

/** The same coat, drawn flat, with one cuff study. */
export function IllustratorDrawing() {
  return (
    <svg viewBox="0 0 200 300" className="esi-vf-sketch" aria-hidden>
      <g transform="translate(6 6) scale(0.9)">
        <CoatFront />
      </g>
      <g transform="translate(124 198) scale(0.72)">
        <CuffStudy />
      </g>
    </svg>
  );
}

/** The model again, with the drawing carried back beside it. */
export function RhinoHistory() {
  return (
    <svg viewBox="0 0 200 300" className="esi-vf-sketch" aria-hidden>
      <path {...ink} strokeWidth={0.75} strokeDasharray="2.4 3" d="M58 20v250" opacity={0.4} />
      <g transform="translate(-18 28) scale(0.7)">
        <CoatFront />
      </g>
      <path {...ink} strokeWidth={1} d="M96 86c18-12 32-10 46 4" opacity={0.75} />
      <circle {...ink} strokeWidth={1} cx="96" cy="86" r="1.5" />
      <circle {...ink} strokeWidth={1} cx="142" cy="90" r="1.5" />
      <g transform="translate(112 64) scale(0.4)">
        <CoatFront />
      </g>
    </svg>
  );
}

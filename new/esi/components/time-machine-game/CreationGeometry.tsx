import type { CreationForm } from "@/lib/time-machine-game/creation-history";
import { tmInk } from "@/lib/theme/svg-ink";

/** Line geometry that sits in the Time Machine hub. Same ink as the dial. */
export function CreationGeometry({ form }: { form: CreationForm }) {
  const ink = tmInk(0.92);
  const faint = tmInk(0.35);
  if (form === "idea") {
    return (
      <g fill="none" stroke={ink} strokeWidth={1.4}>
        <line x1={-18} y1={0} x2={18} y2={0} stroke={faint} />
        <line x1={0} y1={-18} x2={0} y2={18} stroke={faint} />
        <circle cx={0} cy={0} r={2.2} fill={ink} stroke="none" />
      </g>
    );
  }
  if (form === "assemble") {
    return (
      <g fill="none" stroke={ink} strokeWidth={1.5} strokeLinejoin="round">
        <path d="M0 -16 L14 -8 L14 8 L0 16 L-14 8 L-14 -8 Z" />
        <path d="M0 -16 L0 16 M-14 -8 L14 8 M14 -8 L-14 8" stroke={faint} />
      </g>
    );
  }
  if (form === "change") {
    return (
      <g fill="none" stroke={ink} strokeWidth={1.5} strokeLinejoin="round">
        <path d="M-4 -16 L14 -8 L14 8 L0 16 L-14 8 L-14 -2 Z" />
        <path d="M-4 -16 L-14 -2" />
        <path d="M0 -6 L0 16 M-14 8 L14 8" stroke={faint} />
      </g>
    );
  }
  return (
    <g fill="none" stroke={ink} strokeWidth={1.5} strokeLinejoin="round">
      <path d="M-16 -10 L-2 -14 L-2 2 L-16 8 Z" />
      <path d="M6 -6 L18 -2 L18 12 L6 8 Z" />
      <path d="M-2 -4 L6 0" stroke={faint} strokeDasharray="2 2" />
    </g>
  );
}

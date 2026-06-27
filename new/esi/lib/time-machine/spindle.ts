export const SPINDLE_CX = 300;
export const SPINDLE_CY = 300;

export const SPINDLE_RING = {
  echoA: 430,
  echoB: 370,
  echoC: 310,
  phase: 272,
  tick: 240,
  moment: 192,
  midDash: 152,
  inner: 108,
} as const;

export const VERSION_COUNT = 12;
export const DEG_PER_VERSION = 360 / VERSION_COUNT;

export function spindlePolar(cx: number, cy: number, deg: number, r: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r] as const;
}

export function indexFromPointer(cx: number, cy: number, clientX: number, clientY: number, rect: DOMRect) {
  const px = ((clientX - rect.left) / rect.width) * 600;
  const py = ((clientY - rect.top) / rect.height) * 600;
  const dx = px - cx;
  const dy = py - cy;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const norm = ((deg % 360) + 360) % 360;
  return Math.round(norm / DEG_PER_VERSION) % VERSION_COUNT;
}

export function phaseForIndex(index: number) {
  return Math.floor(index / 3) % 4;
}

export function versionStamp(index: number, isLive: boolean, scrubbing = false) {
  if (index === 0 && isLive && !scrubbing) return "live";
  return `v${String(index + 1).padStart(2, "0")}`;
}

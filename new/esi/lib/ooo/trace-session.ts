/**
 * Trace session slice (ADR-017).
 * overlay_enabled = active host has trace_overlay ∩ feature ring.
 */

export type TraceSessionInfo = {
  overlay_enabled: boolean;
};

export function buildTraceSessionInfo(opts: {
  capability: boolean;
  ringAllowed: boolean;
}): TraceSessionInfo {
  return {
    overlay_enabled: opts.capability && opts.ringAllowed,
  };
}

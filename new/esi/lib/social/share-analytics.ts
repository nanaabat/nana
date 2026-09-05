/**
 * II.I share analytics (no mesh bytes). Fire-and-forget via existing /api/analytics/events.
 */

import type { ShareAdapterName, SharePackageKind } from "@/lib/social/share-package";
import type { Ii1ShareMode } from "@/lib/social/share-modes";

export const SHARE_ANALYTICS_EVENTS = [
  "share.opened",
  "share.mode",
  "share.adapter",
  "share.landed",
] as const;

export type ShareAnalyticsEvent = (typeof SHARE_ANALYTICS_EVENTS)[number];

export type ShareAnalyticsProps = {
  kind?: SharePackageKind | string;
  mode?: Ii1ShareMode | string;
  adapter?: ShareAdapterName | string;
  id?: string;
  view?: string;
  still_index?: number;
  has_stamp?: boolean;
  has_state?: boolean;
};

function sanitizeProps(props: ShareAnalyticsProps): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (props.kind) out.kind = String(props.kind).slice(0, 64);
  if (props.mode) out.mode = String(props.mode).slice(0, 64);
  if (props.adapter) out.adapter = String(props.adapter).slice(0, 64);
  if (props.id) out.id = String(props.id).slice(0, 128);
  if (props.view) out.view = String(props.view).slice(0, 32);
  if (typeof props.still_index === "number" && Number.isFinite(props.still_index)) {
    out.still_index = Math.max(0, Math.floor(props.still_index));
  }
  if (props.has_stamp != null) out.has_stamp = Boolean(props.has_stamp);
  if (props.has_state != null) out.has_state = Boolean(props.has_state);
  return out;
}

/** Best-effort client track. No-ops when unsigned-in or offline. Never throws. */
export function trackShareEvent(
  event: ShareAnalyticsEvent,
  props: ShareAnalyticsProps = {},
): void {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({
    event,
    connector: "ii1",
    props: sanitizeProps(props),
  });
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const ok = navigator.sendBeacon(
        "/api/analytics/events",
        new Blob([body], { type: "application/json" }),
      );
      if (ok) return;
    }
    void fetch("/api/analytics/events", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* ignore */
  }
}

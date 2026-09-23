/**
 * Pure mapping from OOO activity onto Memory Engine Unit burns.
 * One synced OOO action is one Echo MEU. Scrub and genesis do not burn.
 */

import {
  MNEMS_PER_BRANCH,
  MNEMS_PER_MATERIALIZE,
  MNEMS_PER_SUGGEST,
} from "@/lib/billing/mnem-allowance";

export type PlannedMnemBurn = {
  channel: "echo" | "orwd";
  kind: "materialize" | "suggest" | "branch";
  mnems: number;
  sourceEvent: string;
  projectId: string | null;
  dedupeKey: string | null;
  props: Record<string, unknown>;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function echoMomentDedupeKey(recordId: string): string {
  return `echo:moment:${recordId.trim()}`;
}

export function isBillableEchoMoment(input: {
  clientEventId?: string | null;
  eventKind?: string | null;
}): boolean {
  const id = String(input.clientEventId || "").trim();
  if (!id || id.startsWith("genesis-")) return false;
  return String(input.eventKind || "action") === "action";
}

function projectIdFromProps(props: Record<string, unknown>): string | null {
  const id = typeof props.project_id === "string" ? props.project_id.trim() : "";
  return UUID_RE.test(id) ? id : null;
}

function recordIdFromProps(props: Record<string, unknown>): string | null {
  const id = typeof props.record_id === "string" ? props.record_id.trim() : "";
  return id ? id.slice(0, 128) : null;
}

export function planMnemBurnFromAnalyticsEvent(
  event: string,
  props?: Record<string, unknown>,
): PlannedMnemBurn | null {
  const p = props ?? {};
  const projectId = projectIdFromProps(p);

  if (event === "record.submitted") {
    const recordId = recordIdFromProps(p);
    if (!recordId) return null;
    return {
      channel: "echo",
      kind: "materialize",
      mnems: MNEMS_PER_MATERIALIZE,
      sourceEvent: event,
      projectId,
      dedupeKey: echoMomentDedupeKey(recordId),
      props: { record_id: recordId },
    };
  }

  if (event === "land.completed" || event === "share.landed") {
    const fetched =
      typeof p.pool_bytes_fetched === "number" && Number.isFinite(p.pool_bytes_fetched)
        ? Math.max(0, p.pool_bytes_fetched)
        : null;
    return {
      channel: "echo",
      kind: "materialize",
      mnems:
        fetched != null && fetched > 0
          ? Math.max(1, Math.ceil(fetched / (256 * 1024)))
          : MNEMS_PER_MATERIALIZE,
      sourceEvent: event,
      projectId,
      dedupeKey: null,
      props: { pool_bytes_fetched: fetched },
    };
  }

  if (event === "orwd.suggest" || event === "orwd.suggest.completed") {
    return {
      channel: "orwd",
      kind: "suggest",
      mnems: MNEMS_PER_SUGGEST,
      sourceEvent: event,
      projectId,
      dedupeKey: null,
      props: {},
    };
  }

  if (event === "echo.knife" || event === "branch.forked" || event === "orwd.explore") {
    return {
      channel: "orwd",
      kind: "branch",
      mnems: MNEMS_PER_BRANCH,
      sourceEvent: event,
      projectId,
      dedupeKey: null,
      props: {},
    };
  }

  return null;
}

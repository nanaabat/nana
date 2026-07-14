import { listInHouseCalendarEvents } from "@/lib/admin/inhouse-calendar";
import type { OpsTodoFeedItem } from "@/lib/admin/ops-todo-types";
import {
  isOpsTodoUndated,
  normalizeAnchorDate,
  opsTodoItemInPeriod,
  opsTodoPeriodFetchWindow,
  opsTodoPeriodRange,
  type OpsTodoPeriod,
  type OpsTodoPeriodRange,
} from "@/lib/admin/ops-todo-period";
import { bookingKindLabel } from "@/lib/beta/host-prep-templates";
import { etParts } from "@/lib/issues/et-time";
import {
  listOpsTodos,
  type OpsTodoCategory,
  type OpsTodoRow,
  type OpsTodoStatus,
} from "@/lib/db/ops-todos";
import { listProgramIssues } from "@/lib/db/program-issues";

export type { OpsTodoFeedItem, OpsTodoFeedOrigin } from "@/lib/admin/ops-todo-types";
export type { OpsTodoPeriod, OpsTodoPeriodRange } from "@/lib/admin/ops-todo-period";

function storedToFeed(row: OpsTodoRow): OpsTodoFeedItem {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    status: row.status,
    notes: row.notes,
    due_on: row.due_on,
    starts_at: row.starts_at,
    host_env: row.host_env,
    mvp_group_id: row.mvp_group_id,
    source: row.source,
    source_ref: row.source_ref,
    origin: "stored",
    editable: true,
    href: row.calendar_booking_id
      ? `/admin/ops?section=meetings&booking=${row.calendar_booking_id}`
      : null,
    kind_label: row.host_env
      ? row.host_env === "esi_test"
        ? "esi-test"
        : row.host_env
      : null,
  };
}

export async function listOpsTodoFeed(params?: {
  includeDone?: boolean;
  category?: OpsTodoCategory;
  /** When set, dated items must fall in this period (ET). Undated always included. */
  period?: OpsTodoPeriod;
  /** YYYY-MM-DD anchor in ET; defaults to today. */
  anchor?: string;
}): Promise<{ todos: OpsTodoFeedItem[]; period: OpsTodoPeriod; range: OpsTodoPeriodRange }> {
  const period = params?.period ?? "day";
  const anchor = normalizeAnchorDate(params?.anchor);
  const range = opsTodoPeriodRange(period, anchor);

  const stored = await listOpsTodos({
    includeDone: params?.includeDone,
    category: params?.category,
  });
  const linkedBookingIds = new Set(
    stored
      .map((t) => t.calendar_booking_id)
      .filter((id): id is string => Boolean(id)),
  );
  const linkedSourceRefs = new Set(
    stored.map((t) => t.source_ref).filter((r): r is string => Boolean(r)),
  );

  const items: OpsTodoFeedItem[] = stored.map(storedToFeed);

  const { from, to } = opsTodoPeriodFetchWindow(range);

  try {
    const events = await listInHouseCalendarEvents({ from, to });
    for (const ev of events) {
      if (ev.kind === "test_station") continue;
      if (ev.kind === "ops_block") continue;
      if (linkedBookingIds.has(ev.id)) continue;

      const due = etParts(new Date(ev.starts_at)).dateStr;
      const guest =
        ev.member_name ||
        (ev.member_email.includes("@tryesi.internal") ? "" : ev.member_email);
      const when = new Date(ev.starts_at).toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/New_York",
      });
      const bookingRef = `booking:${ev.id}`;
      if (!linkedSourceRefs.has(bookingRef)) {
        const bookingItem: OpsTodoFeedItem = {
          id: `proj-${bookingRef}`,
          title: `${bookingKindLabel(ev.kind)} · ${when}${guest ? ` - ${guest}` : ""}`,
          category: "meetings",
          status: "todo",
          notes: `Host ${ev.host_email}`,
          due_on: due,
          starts_at: ev.starts_at,
          host_env: null,
          mvp_group_id: null,
          source: "projected_calendar",
          source_ref: bookingRef,
          origin: "projected",
          editable: false,
          href: `/admin/ops?section=meetings&booking=${ev.id}`,
          kind_label: ev.kindLabel || bookingKindLabel(ev.kind),
        };
        if (!params?.category || params.category === "meetings") {
          items.push(bookingItem);
        }
      }

      for (const step of ev.prep.checklist) {
        if (step.done && !params?.includeDone) continue;
        const prepRef = `prep:${ev.id}:${step.id}`;
        if (linkedSourceRefs.has(prepRef)) continue;
        const prepItem: OpsTodoFeedItem = {
          id: `proj-${prepRef}`,
          title: `${step.label}`,
          category: "meetings",
          status: step.done ? "done" : "todo",
          notes: `${bookingKindLabel(ev.kind)} · ${when}${guest ? ` - ${guest}` : ""}`,
          due_on: due,
          starts_at: ev.starts_at,
          host_env: null,
          mvp_group_id: null,
          source: "projected_calendar",
          source_ref: prepRef,
          origin: "projected",
          editable: false,
          href: `/admin/ops?section=meetings&booking=${ev.id}`,
          kind_label: "Prep",
        };
        if (!params?.category || params.category === "meetings") {
          items.push(prepItem);
        }
      }
    }
  } catch (err) {
    console.error("[ops-todo-feed] calendar", err);
  }

  if (!params?.category || params.category === "issues") {
    try {
      const issues = await listProgramIssues(80);
      for (const issue of issues) {
        const open =
          issue.status === "open" ||
          issue.status === "triaging" ||
          issue.status === "need_info" ||
          issue.status === "in_progress";
        if (!open && !params?.includeDone) continue;
        const ref = `issue:${issue.id}`;
        if (linkedSourceRefs.has(ref)) continue;
        items.push({
          id: `proj-${ref}`,
          title: issue.title,
          category: "issues",
          status: open ? "todo" : "done",
          notes: [issue.product, issue.environment, issue.summary]
            .filter(Boolean)
            .join(" · ")
            .slice(0, 400) || null,
          due_on: null,
          starts_at: null,
          host_env: null,
          mvp_group_id: null,
          source: "projected_issue",
          source_ref: ref,
          origin: "projected",
          editable: false,
          href: `/admin/issues?id=${issue.id}`,
          kind_label: "Issue Care",
        });
      }
    } catch (err) {
      console.error("[ops-todo-feed] issues", err);
    }
  }

  items.sort((a, b) => {
    const statusRank = (s: OpsTodoStatus) => (s === "done" ? 2 : s === "doing" ? 1 : 0);
    const sr = statusRank(a.status) - statusRank(b.status);
    if (sr !== 0) return sr;
    const da = a.due_on || a.starts_at || "";
    const db = b.due_on || b.starts_at || "";
    if (da && db && da !== db) return da.localeCompare(db);
    return a.title.localeCompare(b.title);
  });

  const todos = items.filter(
    (item) => isOpsTodoUndated(item) || opsTodoItemInPeriod(item, range),
  );

  return { todos, period, range };
}

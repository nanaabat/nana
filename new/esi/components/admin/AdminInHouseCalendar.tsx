"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { InHouseCalendarEvent, InHouseBookingKind } from "@/lib/admin/inhouse-calendar";
import type { PrepChecklistItem } from "@/lib/beta/host-prep-templates";
import {
  buildTestWindowOptions,
  formatTestWindow,
  type TestWindow,
} from "@/lib/beta/join-beta-program";
import { testerInitials } from "@/lib/beta/tester-color";
import {
  testStationStatusClass,
  TEST_STATION_STATUS_LABELS,
  type TestStationChecklistItem,
  type TestStationSessionStatus,
} from "@/lib/beta/test-station-status";
import "@/app/admin-analytics.css";
import "@/app/admin-calendar.css";

type Props = {
  adminEmail: string;
  /** Meetings calendar vs dedicated testing-station surface. */
  mode?: "meetings" | "testing";
};

type MissingWindowsRow = {
  email: string;
  name: string | null;
  betaRequestId: string;
  testWindows: TestWindow[];
  missingWindows: boolean;
};

type ViewMode = "month" | "week" | "day";

const KIND_FILTERS: {
  id: InHouseBookingKind | "all" | "beta";
  label: string;
}[] = [
  { id: "all", label: "All meetings" },
  { id: "beta", label: "Beta intros" },
  { id: "sales_demo", label: "Sales" },
  { id: "office", label: "Office" },
  { id: "careers_interview", label: "Careers" },
  { id: "ops_block", label: "Ops todos" },
];

const WINDOW_OPTIONS = buildTestWindowOptions();

function kindsQueryParam(
  filter: InHouseBookingKind | "all" | "beta",
  mode: "meetings" | "testing",
): string | null {
  if (mode === "testing") return "test_station";
  if (filter === "all") return null;
  if (filter === "beta") return "intro,head_lead_screen";
  return filter;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function dayKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function dateKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
}

function formatDayHeading(d: Date): string {
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });
}

function startOfWeek(d: Date): Date {
  const x = new Date(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
}

function kindClass(kind: string, stationStatus?: string | null): string {
  if (kind === "test_station") {
    return testStationStatusClass(stationStatus);
  }
  if (kind === "sales_demo") return "is-sales";
  if (kind === "office") return "is-office";
  if (kind === "careers_interview" || kind === "head_lead_screen") return "is-careers";
  if (kind === "ops_block") return "is-ops";
  return "is-intro";
}

function statusLabel(status?: string | null): string {
  if (!status) return "";
  if (status in TEST_STATION_STATUS_LABELS) {
    return TEST_STATION_STATUS_LABELS[status as TestStationSessionStatus];
  }
  return status === "done" ? "Done" : status === "scheduled" ? "Scheduled" : status;
}

function windowKey(w: TestWindow): string {
  return `${w.weekday}|${w.hour}`;
}

function TesterChip({
  email,
  name,
  color,
}: {
  email: string;
  name?: string | null;
  color?: { bg: string; fg: string; border: string } | null;
}) {
  if (!color) {
    return <span>{name?.trim() || email}</span>;
  }
  const label = name?.trim() || email.split("@")[0] || email;
  return (
    <span className="esi-admin-cal__tester-chip" title={email}>
      <span
        className="esi-admin-cal__tester-dot"
        style={{ background: color.bg, borderColor: color.border, color: color.fg }}
        aria-hidden
      >
        {testerInitials(name, email)}
      </span>
      <span className="esi-admin-cal__tester-name">{label}</span>
    </span>
  );
}

const WEEKDAY_SHORT: Record<number, string> = {
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
  7: "Sun",
};

function etWeekdayAndHour(iso: string): { weekday: number; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      weekday: "short",
      hour: "numeric",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  const map: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };
  return {
    weekday: map[parts.weekday ?? ""] ?? 0,
    hour: Number(parts.hour),
  };
}

const FOCUS_BOOKING_KEY = "esi.inhouseCalendar.focusBookingId";

function readFocusBookingId(): string | null {
  if (typeof window === "undefined") return null;
  const fromUrl = new URLSearchParams(window.location.search).get("focus");
  if (fromUrl?.trim()) return fromUrl.trim();
  try {
    const stored = sessionStorage.getItem(FOCUS_BOOKING_KEY);
    return stored?.trim() || null;
  } catch {
    return null;
  }
}

export function AdminInHouseCalendar({
  adminEmail,
  mode = "meetings",
}: Props) {
  const [view, setView] = useState<ViewMode>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [kindFilter, setKindFilter] = useState<InHouseBookingKind | "all" | "beta">(
    mode === "testing" ? "test_station" : "all",
  );
  const [events, setEvents] = useState<InHouseCalendarEvent[]>([]);
  const [missingWindows, setMissingWindows] = useState<MissingWindowsRow[]>([]);
  const [icsUrl, setIcsUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(() => readFocusBookingId());
  const [editEmail, setEditEmail] = useState<string | null>(null);
  const [editWindows, setEditWindows] = useState<Set<string>>(() => new Set());
  const [editName, setEditName] = useState("");
  const [editRequestId, setEditRequestId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ month: monthKey(cursor) });
      const kinds = kindsQueryParam(kindFilter, mode);
      if (kinds) params.set("kinds", kinds);
      const res = await fetch(`/api/admin/calendar?${params}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not load calendar");
        setEvents([]);
        setMissingWindows([]);
        return;
      }
      const loaded = (data.events as InHouseCalendarEvent[]) ?? [];
      setEvents(loaded);
      setMissingWindows(
        mode === "testing" && Array.isArray(data.missing_windows)
          ? (data.missing_windows as MissingWindowsRow[])
          : [],
      );
      setIcsUrl(typeof data.ics_url === "string" ? data.ics_url : null);
      if (selectedId && !loaded.some((e) => e.id === selectedId)) {
        setSelectedId(null);
      }
    } catch {
      setError("Network error loading calendar");
    } finally {
      setLoading(false);
    }
  }, [cursor, kindFilter, selectedId, mode]);

  useEffect(() => {
    void load();
  }, [load]);

  // After a careers (or other) book from Applications, jump to that event.
  useEffect(() => {
    if (!pendingFocusId || loading) return;
    const match = events.find((e) => e.id === pendingFocusId);
    if (!match) {
      if (kindFilter !== "all") {
        setKindFilter("all");
        return;
      }
      // Outside this month range or already gone: stop retrying.
      setPendingFocusId(null);
      return;
    }
    setSelectedId(match.id);
    setCursor(new Date(match.starts_at));
    setView("day");
    setPendingFocusId(null);
    try {
      sessionStorage.removeItem(FOCUS_BOOKING_KEY);
    } catch {
      /* ignore */
    }
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("focus")) {
        url.searchParams.delete("focus");
        window.history.replaceState({}, "", url.toString());
      }
    }
  }, [pendingFocusId, events, loading, kindFilter]);
  const selected = useMemo(
    () => events.find((e) => e.id === selectedId) ?? null,
    [events, selectedId],
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, InHouseCalendarEvent[]>();
    for (const ev of events) {
      const key = dayKey(ev.starts_at);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const monthCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const start = startOfWeek(first);
    const cells: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      cells.push(d);
    }
    return cells;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const dayEvents = useMemo(() => {
    const key = dateKey(cursor);
    return eventsByDay.get(key) ?? [];
  }, [cursor, eventsByDay]);

  /** Weekly slot census for testing station (who chose which hour). */
  const testingSlotCensus = useMemo(() => {
    if (mode !== "testing") return [];
    const station = events.filter((e) => e.kind === "test_station");
    if (!station.length) return [];

    type Row = {
      weekday: number;
      hour: number;
      testers: {
        email: string;
        name: string | null;
        color: InHouseCalendarEvent["member_color"];
        done: boolean;
      }[];
    };
    const map = new Map<string, Row>();
    for (const ev of station) {
      const { weekday, hour } = etWeekdayAndHour(ev.starts_at);
      if (weekday < 1 || weekday > 7) continue;
      const key = `${weekday}|${hour}`;
      const row = map.get(key) ?? { weekday, hour, testers: [] };
      const existing = row.testers.find((t) => t.email === ev.member_email);
      if (!existing) {
        row.testers.push({
          email: ev.member_email,
          name: ev.member_name ?? null,
          color: ev.member_color ?? null,
          done: ev.testStationStatus === "done",
        });
      } else if (ev.testStationStatus === "done") {
        existing.done = true;
      }
      map.set(key, row);
    }
    return [...map.values()].sort(
      (a, b) => a.weekday - b.weekday || a.hour - b.hour,
    );
  }, [events, mode]);

  const dayTodos = useMemo(() => {
    const items: { bookingId: string; label: string; done: boolean; eventLabel: string }[] = [];
    for (const ev of dayEvents) {
      if (ev.kind === "test_station") continue;
      for (const c of ev.prep.checklist) {
        items.push({
          bookingId: ev.id,
          label: c.label,
          done: c.done,
          eventLabel: `${ev.kindLabel} · ${formatTime(ev.starts_at)}`,
        });
      }
    }
    return items;
  }, [dayEvents]);

  function shiftCursor(delta: number) {
    const next = new Date(cursor);
    if (view === "month") next.setMonth(next.getMonth() + delta);
    else if (view === "week") next.setDate(next.getDate() + delta * 7);
    else next.setDate(next.getDate() + delta);
    setCursor(next);
  }

  async function toggleTodo(bookingId: string, label: string) {
    const ev = events.find((e) => e.id === bookingId);
    if (!ev || ev.kind === "test_station") return;
    const checklist: PrepChecklistItem[] = ev.prep.checklist.map((c) =>
      c.label === label ? { ...c, done: !c.done } : c,
    );
    setBusy(true);
    try {
      const res = await fetch("/api/admin/calendar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ bookingId, checklist }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.message ?? "Could not save todo");
        return;
      }
      setEvents((prev) =>
        prev.map((e) => (e.id === bookingId ? { ...e, prep: { ...e.prep, checklist } } : e)),
      );
    } catch {
      setError("Network error saving todo");
    } finally {
      setBusy(false);
    }
  }

  const todayOps = useMemo(() => {
    if (mode !== "testing") return [];
    const today = dateKey(new Date());
    return events
      .filter((e) => e.kind === "test_station" && dayKey(e.starts_at) === today)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }, [events, mode]);

  function startEditWindows(
    row: MissingWindowsRow | {
      email: string;
      name?: string | null;
      betaRequestId?: string;
      testWindows?: TestWindow[];
    },
  ) {
    setEditEmail(row.email);
    setEditName(row.name?.trim() || "");
    setEditRequestId(
      "betaRequestId" in row && row.betaRequestId ? row.betaRequestId : null,
    );
    setEditWindows(new Set((row.testWindows ?? []).map((w) => windowKey(w))));
  }

  async function openEditWindowsForEmail(email: string, name?: string | null) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/test-station/windows", {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Could not load testers");
        return;
      }
      const list = (data.testers as MissingWindowsRow[]) ?? [];
      const row = list.find((t) => t.email === email.toLowerCase());
      startEditWindows(
        row ?? {
          email,
          name: name ?? null,
          betaRequestId: "",
          testWindows: [],
          missingWindows: true,
        },
      );
    } catch {
      setError("Network error loading windows");
    } finally {
      setBusy(false);
    }
  }

  function toggleEditWindow(w: TestWindow) {
    const key = windowKey(w);
    setEditWindows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function saveWindows() {
    if (!editEmail) return;
    const testWindows = [...editWindows].map((k) => {
      const [weekday, hour] = k.split("|").map(Number);
      return { weekday: weekday!, hour: hour! };
    });
    if (!testWindows.length) {
      setError("Pick at least one test window");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/test-station/windows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: editEmail,
          name: editName || null,
          betaRequestId: editRequestId,
          testWindows,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Could not save windows");
        return;
      }
      setEditEmail(null);
      await load();
    } catch {
      setError("Network error saving windows");
    } finally {
      setBusy(false);
    }
  }

  async function runStationAction(
    action: "send_pretest" | "mark_done",
    ev: InHouseCalendarEvent,
  ) {
    const etDate = String(ev.prep.member_context.et_date ?? dayKey(ev.starts_at));
    const hour = Number(ev.prep.member_context.hour);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/test-station/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action,
          email: ev.member_email,
          etDate,
          hour: Number.isFinite(hour) ? hour : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? `Could not ${action}`);
        return;
      }
      await load();
    } catch {
      setError("Network error running station action");
    } finally {
      setBusy(false);
    }
  }

  function opsChecklistFor(ev: InHouseCalendarEvent): TestStationChecklistItem[] {
    const raw = ev.prep.member_context.ops_checklist;
    if (Array.isArray(raw)) return raw as TestStationChecklistItem[];
    return [];
  }

  return (
    <div className="esi-admin-cal">
      <header className="esi-admin-cal__header">
        <div>
          <p className="esi-admin__eyebrow">
            {mode === "testing"
              ? "Ops · Tester hours (not meetings)"
              : "In-house · Shared with beta intros"}
          </p>
          <h2 className="esi-admin__panel-title">
            {mode === "testing" ? "Testing station" : "Meetings calendar"}
          </h2>
          <p className="esi-admin__lede">
            {mode === "testing"
              ? "Recurring hours on file. Colors: waiting · pretest due/missed · sent · about to start · live · awaiting done · done. Manual Send now if cron misses."
              : "Booked intros, sales demos, office hours, and careers. Prep todos live on the day view."}
          </p>
        </div>
        <div className="esi-admin-cal__header-actions">
          {mode === "meetings" && icsUrl ? (
            <a className="esi-admin__refresh" href={icsUrl} target="_blank" rel="noreferrer">
              Subscribe ICS
            </a>
          ) : null}
          <button type="button" className="esi-admin__refresh" onClick={() => void load()}>
            Refresh
          </button>
          <span className="esi-admin__whoami" title={adminEmail}>
            <span className="esi-admin__whoami-dot" aria-hidden />
            {adminEmail}
          </span>
        </div>
      </header>

      <div className="esi-admin-cal__toolbar">
        <div className="esi-admin-cal__toolbar-row">
          <div className="esi-admin-cal__nav">
            <button type="button" className="esi-admin__refresh" onClick={() => shiftCursor(-1)}>
              ←
            </button>
            <button
              type="button"
              className="esi-admin__refresh"
              onClick={() => setCursor(new Date())}
            >
              Today
            </button>
            <button type="button" className="esi-admin__refresh" onClick={() => shiftCursor(1)}>
              →
            </button>
            <strong className="esi-admin-cal__cursor-label">
              {view === "day"
                ? formatDayHeading(cursor)
                : cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </strong>
          </div>
        </div>
        <div className="esi-admin-cal__toolbar-row" role="tablist" aria-label="Calendar view">
          {(["month", "week", "day"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              className={`esi-admin-cal__chip${view === id ? " is-active" : ""}`}
              onClick={() => setView(id)}
            >
              {id[0]!.toUpperCase() + id.slice(1)}
            </button>
          ))}
        </div>
        {mode === "meetings" ? (
          <div className="esi-admin-cal__toolbar-row" role="tablist" aria-label="Meeting kinds">
            {KIND_FILTERS.map((k) => (
              <button
                key={k.id}
                type="button"
                role="tab"
                aria-selected={kindFilter === k.id}
                className={`esi-admin-cal__chip${kindFilter === k.id ? " is-active" : ""}`}
                onClick={() => setKindFilter(k.id)}
              >
                {k.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="esi-admin__error" role="alert">
          {error}
        </p>
      ) : null}

      {mode === "testing" && missingWindows.length ? (
        <section className="esi-admin-cal__missing" aria-label="Accepted testers missing windows">
          <h3 className="esi-admin-cal__section-title">Accepted · missing test hours</h3>
          <p className="esi-admin-cal__count">
            These people are accepted but have no windows on file, so they never appear on the
            calendar. Set hours here.
          </p>
          <ul className="esi-admin-cal__ops-list">
            {missingWindows.map((row) => (
              <li key={row.email} className="esi-admin-cal__ops-row">
                <TesterChip email={row.email} name={row.name} color={null} />
                <button
                  type="button"
                  className="esi-admin__refresh"
                  disabled={busy}
                  onClick={() => startEditWindows(row)}
                >
                  Set hours
                </button>
              </li>
            ))}
          </ul>
          {editEmail && missingWindows.some((m) => m.email === editEmail) ? (
            <div className="esi-admin-cal__windows-editor">
              <p className="esi-admin-cal__count">Editing {editEmail}</p>
              <div className="esi-admin-cal__windows-grid">
                {WINDOW_OPTIONS.filter((w) => w.hour >= 9 && w.hour <= 20).map((w) => {
                  const on = editWindows.has(windowKey(w));
                  return (
                    <button
                      key={windowKey(w)}
                      type="button"
                      className={`esi-admin-cal__window-chip${on ? " is-on" : ""}`}
                      onClick={() => toggleEditWindow(w)}
                    >
                      {formatTestWindow(w)}
                    </button>
                  );
                })}
              </div>
              <div className="esi-admin-cal__action-row">
                <button
                  type="button"
                  className="esi-admin__refresh"
                  disabled={busy}
                  onClick={() => void saveWindows()}
                >
                  Save windows
                </button>
                <button
                  type="button"
                  className="esi-admin__refresh"
                  disabled={busy}
                  onClick={() => setEditEmail(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {mode === "testing" && todayOps.length ? (
        <section className="esi-admin-cal__ops-strip" aria-label="Today testing ops checklist">
          <h3 className="esi-admin-cal__section-title">Today · email &amp; mark-done checklist</h3>
          <p className="esi-admin-cal__count">
            Cron sends pretest at 8 AM ET. If something is missed, use Send now / Mark done.
          </p>
          <ul className="esi-admin-cal__ops-list">
            {todayOps.map((ev) => {
              const items = opsChecklistFor(ev);
              return (
                <li key={ev.id} className="esi-admin-cal__ops-row">
                  <button
                    type="button"
                    className="esi-admin__refresh"
                    onClick={() => {
                      setSelectedId(ev.id);
                      setCursor(new Date(ev.starts_at));
                      setView("day");
                    }}
                  >
                    {formatTime(ev.starts_at)}
                  </button>
                  <TesterChip
                    email={ev.member_email}
                    name={ev.member_name}
                    color={ev.member_color}
                  />
                  <span
                    className={`esi-admin-cal__status-pill ${kindClass(ev.kind, ev.testStationStatus)}`}
                  >
                    {ev.testStationStatusLabel ?? statusLabel(ev.testStationStatus)}
                  </span>
                  {items
                    .filter((c) => c.action)
                    .map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="esi-admin__refresh"
                        disabled={busy}
                        onClick={() =>
                          void runStationAction(
                            c.action as "send_pretest" | "mark_done",
                            ev,
                          )
                        }
                      >
                        {c.action === "send_pretest" ? "Send pretest" : "Mark done"}
                      </button>
                    ))}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {mode === "testing" && testingSlotCensus.length ? (
        <section className="esi-admin-cal__census" aria-label="Testing station weekly counts">
          <h3 className="esi-admin-cal__section-title">Who is testing · weekly slots</h3>
          <p className="esi-admin-cal__count">
            Overlaps allowed. Counts are unique testers per weekday·hour in this month load.
          </p>
          <ul className="esi-admin-cal__census-list">
            {testingSlotCensus.map((row) => {
              const done = row.testers.filter((t) => t.done).length;
              const start = new Date(Date.UTC(2020, 0, 1, row.hour, 0));
              const label = start.toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
                timeZone: "UTC",
              });
              return (
                <li key={`${row.weekday}-${row.hour}`} className="esi-admin-cal__census-row">
                  <div className="esi-admin-cal__census-head">
                    <strong>
                      {WEEKDAY_SHORT[row.weekday]} {label} ET
                    </strong>
                    <span>
                      {row.testers.length} tester{row.testers.length === 1 ? "" : "s"}
                      {done ? ` · ${done} done` : ""}
                    </span>
                  </div>
                  <div className="esi-admin-cal__census-people">
                    {row.testers.map((t) => (
                      <TesterChip
                        key={t.email}
                        email={t.email}
                        name={t.name}
                        color={t.color}
                      />
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {loading ? (
        <p className="esi-admin__lede">Loading calendar…</p>
      ) : (
        <div className="esi-admin-cal__layout">
          <div className="esi-admin-cal__main">
            {view === "month" ? (
              <div className="esi-admin-cal__month" role="grid">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d} className="esi-admin-cal__dow">
                    {d}
                  </div>
                ))}
                {monthCells.map((d) => {
                  const key = dateKey(d);
                  const dayEvs = eventsByDay.get(key) ?? [];
                  const inMonth = d.getMonth() === cursor.getMonth();
                  const isToday = dateKey(new Date()) === key;
                  return (
                    <button
                      key={`${key}-${d.getMonth()}`}
                      type="button"
                      className={`esi-admin-cal__cell${!inMonth ? " is-muted" : ""}${isToday ? " is-today" : ""}`}
                      onClick={() => {
                        setCursor(d);
                        setView("day");
                      }}
                    >
                      <span className="esi-admin-cal__cell-day">{d.getDate()}</span>
                      <span className="esi-admin-cal__dots">
                        {dayEvs.slice(0, 4).map((ev) => (
                          <span
                            key={ev.id}
                            className={`esi-admin-cal__dot ${kindClass(ev.kind, ev.testStationStatus)}`}
                            title={ev.kindLabel}
                          />
                        ))}
                        {dayEvs.length > 4 ? (
                          <span className="esi-admin-cal__more">+{dayEvs.length - 4}</span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {view === "week" ? (
              <div className="esi-admin-cal__week">
                {weekDays.map((d) => {
                  const key = dateKey(d);
                  const dayEvs = eventsByDay.get(key) ?? [];
                  return (
                    <div key={key} className="esi-admin-cal__week-col">
                      <button
                        type="button"
                        className="esi-admin-cal__week-head"
                        onClick={() => {
                          setCursor(d);
                          setView("day");
                        }}
                      >
                        {d.toLocaleDateString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          timeZone: "America/New_York",
                        })}
                      </button>
                      <ul className="esi-admin-cal__agenda">
                        {!dayEvs.length ? (
                          <li className="esi-admin-cal__empty">–</li>
                        ) : (
                          dayEvs.map((ev) => (
                            <li key={ev.id}>
                              <button
                                type="button"
                                className={`esi-admin-cal__event ${kindClass(ev.kind, ev.testStationStatus)}${
                                  selectedId === ev.id ? " is-selected" : ""
                                }`}
                                onClick={() => setSelectedId(ev.id)}
                              >
                                <span className="esi-admin-cal__event-time">
                                  {formatTime(ev.starts_at)}
                                </span>
                                <span className="esi-admin-cal__event-title">
                                  {ev.kind === "test_station" ? (
                                    <TesterChip
                                      email={ev.member_email}
                                      name={ev.member_name}
                                      color={ev.member_color}
                                    />
                                  ) : (
                                    <>
                                      {ev.kindLabel} · {ev.member_email}
                                    </>
                                  )}
                                </span>
                                {ev.kind === "test_station" &&
                                (ev.slot_overlap_count ?? 0) > 1 ? (
                                  <span className="esi-admin-cal__event-host">
                                    {ev.slot_overlap_count} on this hour ·{" "}
                                    {ev.testStationStatusLabel ??
                                      statusLabel(ev.testStationStatus)}
                                  </span>
                                ) : ev.kind === "test_station" ? (
                                  <span className="esi-admin-cal__event-host">
                                    {ev.testStationStatusLabel ??
                                      statusLabel(ev.testStationStatus)}
                                  </span>
                                ) : null}
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {view === "day" ? (
              <div className="esi-admin-cal__day">
                <section>
                  <h3 className="esi-admin-cal__section-title">
                    {mode === "testing" ? "Sessions" : "Meetings"}
                  </h3>
                  <p className="esi-admin-cal__count">
                    {dayEvents.length}{" "}
                    {mode === "testing" ? "session" : "meeting"}
                    {dayEvents.length === 1 ? "" : "s"} · {events.length} loaded this month
                  </p>
                  <ul className="esi-admin-cal__agenda">
                    {!dayEvents.length ? (
                      <li className="esi-admin-cal__empty">
                        No meetings this day. If you expected one, click Refresh or check Month for
                        blue dots.
                      </li>
                    ) : (
                      dayEvents.map((ev) => (
                        <li key={ev.id}>
                          <button
                            type="button"
                            className={`esi-admin-cal__event ${kindClass(ev.kind, ev.testStationStatus)}${
                              selectedId === ev.id ? " is-selected" : ""
                            }`}
                            onClick={() => setSelectedId(ev.id)}
                          >
                            <span className="esi-admin-cal__event-time">
                              {formatTime(ev.starts_at)}–{formatTime(ev.ends_at)}
                            </span>
                            <span className="esi-admin-cal__event-title">
                              {ev.kind === "test_station" ? (
                                <TesterChip
                                  email={ev.member_email}
                                  name={ev.member_name}
                                  color={ev.member_color}
                                />
                              ) : (
                                <>
                                  {ev.kindLabel} · {ev.member_email}
                                </>
                              )}
                            </span>
                            {ev.kind === "test_station" ? (
                              <span className="esi-admin-cal__event-host">
                                {(ev.slot_overlap_count ?? 1) > 1
                                  ? `${ev.slot_overlap_count} testers this hour · `
                                  : ""}
                                {ev.testStationStatusLabel ??
                                  statusLabel(ev.testStationStatus)}
                              </span>
                            ) : (
                              <span className="esi-admin-cal__event-host">
                                Host {ev.host_email}
                              </span>
                            )}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </section>
                <section>
                  <h3 className="esi-admin-cal__section-title">Daily todos</h3>
                  <ul className="esi-admin-cal__todos">
                    {!dayTodos.length ? (
                      <li className="esi-admin-cal__empty">No prep items for this day.</li>
                    ) : (
                      dayTodos.map((t, idx) => (
                        <li key={`${t.bookingId}-${idx}`}>
                          <label className="esi-admin-cal__todo">
                            <input
                              type="checkbox"
                              checked={t.done}
                              disabled={busy}
                              onChange={() => void toggleTodo(t.bookingId, t.label)}
                            />
                            <span>
                              <strong>{t.eventLabel}</strong>
                              <br />
                              {t.label}
                            </span>
                          </label>
                        </li>
                      ))
                    )}
                  </ul>
                </section>
              </div>
            ) : null}
          </div>

          <aside className="esi-admin-cal__detail">
            {!selected ? (
              <p className="esi-admin-cal__empty">
                {mode === "testing"
                  ? "Select a testing block for checklist and Send now."
                  : "Select a meeting to see prep and context."}
              </p>
            ) : (
              <>
                <h3 className="esi-admin-cal__section-title">{selected.kindLabel}</h3>
                <p className="esi-admin-cal__detail-meta">
                  {formatTime(selected.starts_at)} ·{" "}
                  {selected.kind === "test_station" ? (
                    <TesterChip
                      email={selected.member_email}
                      name={selected.member_name}
                      color={selected.member_color}
                    />
                  ) : (
                    selected.member_email
                  )}
                  <br />
                  {selected.kind === "test_station" ? (
                    <>
                      <span
                        className={`esi-admin-cal__status-pill ${kindClass(
                          selected.kind,
                          selected.testStationStatus,
                        )}`}
                      >
                        {selected.testStationStatusLabel ??
                          statusLabel(selected.testStationStatus)}
                      </span>
                      {(selected.slot_overlap_count ?? 1) > 1
                        ? ` · ${selected.slot_overlap_count} on this hour weekly`
                        : ""}
                    </>
                  ) : (
                    `Host ${selected.host_email}`
                  )}
                </p>
                {selected.prep.member_context.sales_company ||
                selected.prep.member_context.sales_topic ? (
                  <div className="esi-admin-cal__context">
                    {selected.prep.member_context.sales_company ? (
                      <p>
                        <strong>Company:</strong>{" "}
                        {String(selected.prep.member_context.sales_company)}
                      </p>
                    ) : null}
                    {selected.prep.member_context.sales_topic ? (
                      <p>
                        <strong>Topic:</strong>{" "}
                        {String(selected.prep.member_context.sales_topic)}
                      </p>
                    ) : null}
                    {selected.prep.member_context.sales_message ? (
                      <p style={{ whiteSpace: "pre-wrap" }}>
                        {String(selected.prep.member_context.sales_message)}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                {selected.kind === "test_station" ? (
                  <>
                    <ul className="esi-admin-cal__todos">
                      {opsChecklistFor(selected).map((c) => (
                        <li key={c.id}>
                          <label className="esi-admin-cal__todo">
                            <input type="checkbox" checked={c.done} disabled readOnly />
                            <span>
                              {c.label}
                              {c.overdue && !c.done ? " · overdue" : ""}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <div className="esi-admin-cal__action-row">
                      {opsChecklistFor(selected)
                        .filter((c) => c.action)
                        .map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() =>
                              void runStationAction(
                                c.action as "send_pretest" | "mark_done",
                                selected,
                              )
                            }
                          >
                            {c.action === "send_pretest" ? "Send pretest now" : "Mark done now"}
                          </button>
                        ))}
                      <button
                        type="button"
                        className="esi-admin__refresh"
                        disabled={busy}
                        onClick={() =>
                          void openEditWindowsForEmail(
                            selected.member_email,
                            selected.member_name,
                          )
                        }
                      >
                        Edit hours
                      </button>
                    </div>
                    {editEmail === selected.member_email ? (
                      <div className="esi-admin-cal__windows-editor">
                        <div className="esi-admin-cal__windows-grid">
                          {WINDOW_OPTIONS.map((w) => {
                            const on = editWindows.has(windowKey(w));
                            return (
                              <button
                                key={windowKey(w)}
                                type="button"
                                className={`esi-admin-cal__window-chip${on ? " is-on" : ""}`}
                                onClick={() => toggleEditWindow(w)}
                              >
                                {formatTestWindow(w)}
                              </button>
                            );
                          })}
                        </div>
                        <div className="esi-admin-cal__action-row">
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            disabled={busy}
                            onClick={() => void saveWindows()}
                          >
                            Save windows
                          </button>
                          <button
                            type="button"
                            className="esi-admin__refresh"
                            onClick={() => setEditEmail(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <ul className="esi-admin-cal__todos">
                    {selected.prep.checklist.map((c) => (
                      <li key={c.id}>
                        <label className="esi-admin-cal__todo">
                          <input
                            type="checkbox"
                            checked={c.done}
                            disabled={busy}
                            onChange={() => void toggleTodo(selected.id, c.label)}
                          />
                          <span>{c.label}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
                {selected.prep.host_notes ? (
                  <p className="esi-admin-cal__notes">{selected.prep.host_notes}</p>
                ) : null}
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { InHouseCalendarEvent, InHouseBookingKind } from "@/lib/admin/inhouse-calendar";
import type { PrepChecklistItem } from "@/lib/beta/host-prep-templates";
import "@/app/admin-analytics.css";
import "@/app/admin-calendar.css";

type Props = {
  adminEmail: string;
};

type ViewMode = "month" | "week" | "day";

const KIND_FILTERS: {
  id: InHouseBookingKind | "all" | "beta";
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "beta", label: "Beta intros" },
  { id: "test_station", label: "Testing station" },
  { id: "sales_demo", label: "Sales" },
  { id: "office", label: "Office" },
  { id: "careers_interview", label: "Careers" },
];

function kindsQueryParam(filter: InHouseBookingKind | "all" | "beta"): string | null {
  if (filter === "all") return null;
  // Beta lane includes member intros + Head Lead screens.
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
    return stationStatus === "done" ? "is-test-done" : "is-test-station";
  }
  if (kind === "sales_demo") return "is-sales";
  if (kind === "office") return "is-office";
  if (kind === "careers_interview" || kind === "head_lead_screen") return "is-careers";
  return "is-intro";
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

export function AdminInHouseCalendar({ adminEmail }: Props) {
  const [view, setView] = useState<ViewMode>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [kindFilter, setKindFilter] = useState<InHouseBookingKind | "all" | "beta">("all");
  const [events, setEvents] = useState<InHouseCalendarEvent[]>([]);
  const [icsUrl, setIcsUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(() => readFocusBookingId());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ month: monthKey(cursor) });
      const kinds = kindsQueryParam(kindFilter);
      if (kinds) params.set("kinds", kinds);
      const res = await fetch(`/api/admin/calendar?${params}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not load calendar");
        setEvents([]);
        return;
      }
      const loaded = (data.events as InHouseCalendarEvent[]) ?? [];
      setEvents(loaded);
      setIcsUrl(typeof data.ics_url === "string" ? data.ics_url : null);
      if (selectedId && !loaded.some((e) => e.id === selectedId)) {
        setSelectedId(null);
      }
    } catch {
      setError("Network error loading calendar");
    } finally {
      setLoading(false);
    }
  }, [cursor, kindFilter, selectedId]);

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
      // Outside this month range or already gone — stop retrying.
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

  return (
    <div className="esi-admin-cal">
      <header className="esi-admin-cal__header">
        <div>
          <p className="esi-admin__eyebrow">In-house · Shared with beta intros</p>
          <h2 className="esi-admin__panel-title">Calendar</h2>
          <p className="esi-admin__lede">
            Month, week, and day views for beta intros, sales demos, office hours, and careers.
            Prep todos live on the day view.
          </p>
        </div>
        <div className="esi-admin-cal__header-actions">
          {icsUrl ? (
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
      </div>

      {error ? (
        <p className="esi-admin__error" role="alert">
          {error}
        </p>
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
                          <li className="esi-admin-cal__empty">—</li>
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
                                  {ev.kindLabel} · {ev.member_email}
                                </span>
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
                  <h3 className="esi-admin-cal__section-title">Meetings</h3>
                  <p className="esi-admin-cal__count">
                    {dayEvents.length} meeting{dayEvents.length === 1 ? "" : "s"} · {events.length}{" "}
                    loaded this month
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
                              {ev.kindLabel} · {ev.member_email}
                            </span>
                            {ev.kind === "test_station" ? (
                              <span className="esi-admin-cal__event-host">
                                {ev.testStationStatus === "done"
                                  ? "Marked done"
                                  : "Overlap OK · awaiting mark done"}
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
              <p className="esi-admin-cal__empty">Select a meeting to see prep and context.</p>
            ) : (
              <>
                <h3 className="esi-admin-cal__section-title">{selected.kindLabel}</h3>
                <p className="esi-admin-cal__detail-meta">
                  {formatTime(selected.starts_at)} · {selected.member_email}
                  <br />
                  {selected.kind === "test_station"
                    ? selected.testStationStatus === "done"
                      ? "Tester marked this block done"
                      : "Overlap allowed · waiting for mark-done from email"
                    : `Host ${selected.host_email}`}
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
                <ul className="esi-admin-cal__todos">
                  {selected.prep.checklist.map((c) => (
                    <li key={c.id}>
                      <label className="esi-admin-cal__todo">
                        <input
                          type="checkbox"
                          checked={c.done}
                          disabled={busy || selected.kind === "test_station"}
                          onChange={() => void toggleTodo(selected.id, c.label)}
                        />
                        <span>{c.label}</span>
                      </label>
                    </li>
                  ))}
                </ul>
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

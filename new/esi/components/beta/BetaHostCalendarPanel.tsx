"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PrepChecklistItem, PrepBookingKind } from "@/lib/beta/host-prep-templates";
import { bookingKindLabel } from "@/lib/beta/host-prep-templates";

type HostEvent = {
  id: string;
  kind: PrepBookingKind;
  starts_at: string;
  ends_at: string;
  member_email: string;
  prep: {
    checklist: PrepChecklistItem[];
    host_notes: string;
    member_context: Record<string, unknown>;
  };
};

type Props = {
  hostEmail: string;
};

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

async function readJsonResponse(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error("Invalid response from server");
  }
}

export function BetaHostCalendarPanel({ hostEmail }: Props) {
  const [events, setEvents] = useState<HostEvent[]>([]);
  const [icsUrl, setIcsUrl] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/host/calendar", { credentials: "include" });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Could not load calendar");
      }
      const loaded = (data.events as HostEvent[] | undefined) ?? [];
      setEvents(loaded);
      setIcsUrl(typeof data.ics_url === "string" ? data.ics_url : null);
      if (!selectedId && loaded[0]?.id) setSelectedId(loaded[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = events.find((e) => e.id === selectedId) ?? events[0] ?? null;

  function scheduleSave(bookingId: string, checklist: PrepChecklistItem[], host_notes: string) {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void fetch(`/api/beta/host/prep/${bookingId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checklist, host_notes }),
      });
    }, 600);
  }

  function toggleItem(itemId: string) {
    if (!selected) return;
    const checklist = selected.prep.checklist.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    setEvents((prev) =>
      prev.map((e) =>
        e.id === selected.id ? { ...e, prep: { ...e.prep, checklist } } : e
      )
    );
    scheduleSave(selected.id, checklist, selected.prep.host_notes);
  }

  function updateNotes(notes: string) {
    if (!selected) return;
    setEvents((prev) =>
      prev.map((e) =>
        e.id === selected.id ? { ...e, prep: { ...e.prep, host_notes: notes } } : e
      )
    );
    scheduleSave(selected.id, selected.prep.checklist, notes);
  }

  return (
    <div className="esi-beta-host-cal">
      <header className="esi-beta-host-cal__head">
        <div>
          <h2>Team lead calendar</h2>
          <p className="esi-beta-host-cal__lede">
            Upcoming meetings for <strong>{hostEmail}</strong> (intros, sales, office, careers). Prep
            to-dos sync here; full month/week/day lives under Admin → Calendar.
          </p>
        </div>
        <button type="button" className="esi-beta-lounge__btn" onClick={() => void load()} disabled={loading}>
          Refresh
        </button>
      </header>

      {error ? <p className="esi-beta-lounge__error">{error}</p> : null}

      {icsUrl ? (
        <div className="esi-beta-host-cal__sync">
          <p className="esi-beta-host-cal__sync-label">Sync to Google / Outlook</p>
          <code className="esi-beta-host-cal__sync-url">{icsUrl}</code>
          <p className="esi-beta-host-cal__hint">
            Google Calendar → Other calendars → From URL. Outlook → Add calendar → Subscribe from web.
            Events include prep checklists in the description.
          </p>
        </div>
      ) : null}

      {loading && !events.length ? (
        <p className="esi-beta-lounge__empty">Loading calendar…</p>
      ) : !events.length ? (
        <p className="esi-beta-lounge__empty">No upcoming sessions slots appear when beta engineers book.</p>
      ) : (
        <div className="esi-beta-host-cal__grid">
          <ul className="esi-beta-host-cal__list">
            {events.map((ev) => (
              <li key={ev.id}>
                <button
                  type="button"
                  className={`esi-beta-host-cal__item${selected?.id === ev.id ? " is-active" : ""}`}
                  onClick={() => setSelectedId(ev.id)}
                >
                  <span className="esi-beta-host-cal__kind">{bookingKindLabel(ev.kind)}</span>
                  <span className="esi-beta-host-cal__when">{formatWhen(ev.starts_at)}</span>
                  <span className="esi-beta-host-cal__who">{ev.member_email}</span>
                  <span className="esi-beta-host-cal__progress">
                    {ev.prep.checklist.filter((c) => c.done).length}/{ev.prep.checklist.length} prep
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <div className="esi-beta-host-cal__prep">
              <h3>Prep for {formatWhen(selected.starts_at)}</h3>
              <p className="esi-beta-host-cal__hint">
                {bookingKindLabel(selected.kind)} with {selected.member_email}
              </p>

              {(selected.prep.member_context.open_threads as { title: string; kind: string }[] | undefined)
                ?.length ? (
                <div className="esi-beta-host-cal__context">
                  <p className="esi-beta-host-cal__context-title">Open lounge threads</p>
                  <ul>
                    {(
                      selected.prep.member_context.open_threads as {
                        title: string;
                        kind: string;
                      }[]
                    ).map((t, i) => (
                      <li key={i}>
                        #{t.kind} {t.title}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <ul className="esi-beta-host-cal__checklist">
                {selected.prep.checklist.map((item) => (
                  <li key={item.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={item.done}
                        disabled={busy}
                        onChange={() => toggleItem(item.id)}
                      />
                      <span>{item.label}</span>
                    </label>
                  </li>
                ))}
              </ul>

              <label className="esi-beta-host-cal__notes">
                Host notes
                <textarea
                  rows={4}
                  value={selected.prep.host_notes}
                  onChange={(e) => updateNotes(e.target.value)}
                  placeholder="Talking points, links, follow-ups…"
                />
              </label>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

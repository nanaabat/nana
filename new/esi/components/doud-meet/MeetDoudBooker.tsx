"use client";

import { useEffect, useMemo, useState } from "react";
import { MEET_DOUD_TIME_ZONE } from "@/lib/doud-meet/slots";

type Slot = { startsAt: string; endsAt: string };

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;

function dayKeyFromIso(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: MEET_DOUD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function monthLabel(year: number, month: number): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: MEET_DOUD_TIME_ZONE,
  });
}

function dayHeading(key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  const label = new Date(Date.UTC(year, (month || 1) - 1, day || 1)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return label.replace(",", "");
}

function longWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: MEET_DOUD_TIME_ZONE,
  });
}

export function MeetDoudBooker() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadError, setLoadError] = useState("");
  const [cursor, setCursor] = useState(() => {
    const now = new Intl.DateTimeFormat("en-US", {
      timeZone: MEET_DOUD_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date());
    const get = (type: string) => now.find((part) => part.type === type)?.value ?? "1";
    return { year: Number(get("year")), month: Number(get("month")) };
  });
  const [day, setDay] = useState<string | null>(null);
  const [picked, setPicked] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [booked, setBooked] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/doud/meet")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!Array.isArray(data.slots)) {
          setLoadError("Times are not available yet.");
          return;
        }
        setSlots(data.slots);
        const first = data.slots[0] as Slot | undefined;
        if (first) setDay(dayKeyFromIso(first.startsAt));
      })
      .catch(() => {
        if (!cancelled) setLoadError("Times are not available yet.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const byDay = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of slots) {
      const key = dayKeyFromIso(slot.startsAt);
      const list = map.get(key) ?? [];
      list.push(slot);
      map.set(key, list);
    }
    return map;
  }, [slots]);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(cursor.year, cursor.month - 1, 1));
    const startPad = first.getUTCDay();
    const daysInMonth = new Date(Date.UTC(cursor.year, cursor.month, 0)).getUTCDate();
    const items: Array<{ key: string; label: number; open: boolean } | null> = [];
    for (let i = 0; i < startPad; i += 1) items.push(null);
    for (let date = 1; date <= daysInMonth; date += 1) {
      const key = `${cursor.year}-${String(cursor.month).padStart(2, "0")}-${String(date).padStart(2, "0")}`;
      items.push({ key, label: date, open: byDay.has(key) });
    }
    return items;
  }, [byDay, cursor]);

  const daySlots = day ? (byDay.get(day) ?? []) : [];

  useEffect(() => {
    const prefix = `${cursor.year}-${String(cursor.month).padStart(2, "0")}-`;
    if (day?.startsWith(prefix)) return;
    const first = [...byDay.keys()].filter((key) => key.startsWith(prefix)).sort()[0] ?? null;
    setDay(first);
  }, [byDay, cursor, day]);

  function shiftMonth(delta: number) {
    setCursor((current) => {
      const next = new Date(Date.UTC(current.year, current.month - 1 + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 };
    });
    setPicked(null);
  }

  async function confirm() {
    if (!picked || pending) return;
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/doud/meet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, startsAt: picked.startsAt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not book that time.");
        return;
      }
      setBooked(picked.startsAt);
    } catch {
      setError("Could not book that time.");
    } finally {
      setPending(false);
    }
  }

  if (booked) {
    return (
      <section className="esi-meet-doud__done" aria-live="polite">
        <p className="esi-meet-doud__kicker">Meet Doud</p>
        <h1>You are on the calendar.</h1>
        <p>{longWhen(booked)} Eastern.</p>
        <p>We sent this time to the Esi admins.</p>
      </section>
    );
  }

  return (
    <section className="esi-meet-doud__card" aria-label="Meet Doud">
      <div className="esi-meet-doud__about">
        <p className="esi-meet-doud__kicker">Esi</p>
        <h1>Meet Doud</h1>
        <p>A 30 minute look at how Doud keeps the memory of your work.</p>
        <p className="esi-meet-doud__meta">30 min</p>
        <p className="esi-meet-doud__meta">Eastern Time</p>
      </div>

      <div className="esi-meet-doud__cal">
        <div className="esi-meet-doud__month">
          <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            ‹
          </button>
          <h2>{monthLabel(cursor.year, cursor.month)}</h2>
          <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month">
            ›
          </button>
        </div>
        <div className="esi-meet-doud__week" aria-hidden>
          {WEEKDAYS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div className="esi-meet-doud__days" role="grid" aria-label="Days">
          {cells.map((cell, index) =>
            cell ? (
              <button
                key={cell.key}
                type="button"
                role="gridcell"
                className={cell.key === day ? "is-selected" : undefined}
                disabled={!cell.open}
                onClick={() => {
                  setDay(cell.key);
                  setPicked(null);
                }}
              >
                {cell.label}
              </button>
            ) : (
              <span key={`pad-${index}`} />
            ),
          )}
        </div>
      </div>

      <div className="esi-meet-doud__times">
        {day ? <p className="esi-meet-doud__day">{dayHeading(day)}</p> : null}
        {loadError ? <p>{loadError}</p> : null}
        {!loadError && !day ? <p>No open times this month.</p> : null}
        {picked ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void confirm();
            }}
          >
            <p className="esi-meet-doud__picked">
              {new Date(picked.startsAt).toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                timeZone: MEET_DOUD_TIME_ZONE,
              })}
              <span>{timeLabel(picked.startsAt)}</span>
            </p>
            <label>
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} />
            </label>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
              />
            </label>
            {error ? <p className="esi-meet-doud__error">{error}</p> : null}
            <button type="submit" className="esi-meet-doud__confirm" disabled={pending}>
              {pending ? "Booking…" : "Confirm"}
            </button>
            <button type="button" className="esi-meet-doud__back" onClick={() => setPicked(null)}>
              Back
            </button>
          </form>
        ) : (
          <ul>
            {daySlots.map((slot) => (
              <li key={slot.startsAt}>
                <button type="button" onClick={() => setPicked(slot)}>
                  {timeLabel(slot.startsAt)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

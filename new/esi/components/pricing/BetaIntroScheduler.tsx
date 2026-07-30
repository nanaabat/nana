"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { readApiJson } from "@/lib/api/read-api-json";
import { joinBetaProgram as joinCopy } from "@/lib/beta/join-beta-program";
import { filterFutureKickoffSlots, weekMondayKey } from "@/lib/beta/join-beta-slots";
import { getZonedParts } from "@/lib/scheduling/beta-intro-slots";
import { betaProgramCopy } from "@/lib/pricing/beta-program";

export type IntroBooking = {
  /** Server hold/confirmed id after pick; empty only while a request is in flight. */
  id: string;
  startsAt: string;
  endsAt: string;
  /** Display-only host label — never a private email. */
  hostName: string;
};

type Slot = {
  startsAt: string;
  endsAt: string;
  hostName: string;
};

type Props = {
  email: string;
  booking: IntroBooking | null;
  onBooked: (booking: IntroBooking) => void;
  onClear: () => void;
  /** Optional slots endpoint override, e.g. /api/beta/intro-slots?startOffsetDays=7 */
  slotsUrl?: string;
  /** booking_kind for the soft-hold (default intro). */
  bookingKind?: "intro" | "head_lead_screen" | "sales_demo";
  /** Group days into This week / Next week and offer a custom open-time picker. */
  twoWeekKickoff?: boolean;
};

const TZ = "America/New_York";

function formatSlotLabel(iso: string, timeZone = TZ): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
}

function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: TZ,
  });
}

function groupSlotsByDay(slots: Slot[]): Map<string, Slot[]> {
  const groups = new Map<string, Slot[]>();
  for (const slot of slots) {
    const key = dayLabel(slot.startsAt);
    const list = groups.get(key) ?? [];
    list.push(slot);
    groups.set(key, list);
  }
  return groups;
}

function thisWeekMondayKey(now = new Date()): string {
  const p = getZonedParts(now, TZ);
  return weekMondayKey(p.year, p.month, p.day, p.weekday);
}

function slotWeekBucket(iso: string, thisMonday: string): "this" | "next" {
  const p = getZonedParts(new Date(iso), TZ);
  const key = weekMondayKey(p.year, p.month, p.day, p.weekday);
  return key === thisMonday ? "this" : "next";
}

function formatHourOption(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export function BetaIntroScheduler({
  email,
  booking,
  onBooked,
  onClear,
  slotsUrl = "/api/beta/intro-slots",
  bookingKind = "intro",
  twoWeekKickoff = false,
}: Props) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [holding, setHolding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCustom, setShowCustom] = useState(false);
  const [customDayKey, setCustomDayKey] = useState("");
  const [customStartsAt, setCustomStartsAt] = useState("");

  const loadSlots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(slotsUrl);
      const parsed = await readApiJson<{ slots?: Slot[] }>(res);
      if (!parsed.ok) {
        setError(parsed.error || betaProgramCopy.calendarLoadError);
        setSlots([]);
        return;
      }
      setSlots(parsed.data.slots ?? []);
    } catch {
      setError(betaProgramCopy.calendarLoadError);
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }, [slotsUrl]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const thisMonday = useMemo(() => thisWeekMondayKey(), []);

  // Recompute on an interval so past times disappear without a full reload.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const { thisWeekSlots, nextWeekSlots, dayOptions, openSlots } = useMemo(() => {
    const open = filterFutureKickoffSlots(slots, new Date(nowMs));
    const thisWeek: Slot[] = [];
    const nextWeek: Slot[] = [];
    for (const slot of open) {
      if (slotWeekBucket(slot.startsAt, thisMonday) === "this") thisWeek.push(slot);
      else nextWeek.push(slot);
    }
    const days = [...groupSlotsByDay(open).entries()].map(([label, daySlots]) => ({
      label,
      startsAt: daySlots[0]!.startsAt,
      slots: daySlots,
    }));
    return {
      openSlots: open,
      thisWeekSlots: thisWeek,
      nextWeekSlots: nextWeek,
      dayOptions: days,
    };
  }, [slots, thisMonday, nowMs]);

  useEffect(() => {
    if (!dayOptions.length) {
      setCustomDayKey("");
      setCustomStartsAt("");
      return;
    }
    const stillValid = dayOptions.some((d) => d.label === customDayKey);
    const nextDay = stillValid ? customDayKey : dayOptions[0]!.label;
    if (nextDay !== customDayKey) setCustomDayKey(nextDay);
    const daySlots = dayOptions.find((d) => d.label === nextDay)?.slots ?? [];
    if (!daySlots.some((s) => s.startsAt === customStartsAt)) {
      setCustomStartsAt(daySlots[0]?.startsAt ?? "");
    }
  }, [dayOptions, customDayKey, customStartsAt]);

  const customDaySlots = useMemo(
    () => dayOptions.find((d) => d.label === customDayKey)?.slots ?? [],
    [dayOptions, customDayKey],
  );

  async function pickSlot(slot: Slot) {
    if (!email.trim()) {
      setError(betaProgramCopy.calendarNeedEmail);
      return;
    }
    setError(null);
    setHolding(true);
    try {
      const res = await fetch("/api/beta/intro-book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          startsAt: slot.startsAt,
          previousHoldId: booking?.id || undefined,
          bookingKind,
        }),
      });
      const parsed = await readApiJson<{
        booking?: {
          id?: string;
          startsAt?: string;
          endsAt?: string;
          hostName?: string;
        };
      }>(res);
      if (!parsed.ok) {
        setError(
          parsed.error ||
            (parsed.status === 409
              ? "That time was just taken. Pick another open slot."
              : "Could not reserve that time. Try another slot."),
        );
        if (parsed.status === 409) {
          onClear();
          await loadSlots();
        }
        return;
      }
      onBooked({
        id: parsed.data.booking?.id ?? "",
        startsAt: parsed.data.booking?.startsAt ?? slot.startsAt,
        endsAt: parsed.data.booking?.endsAt ?? slot.endsAt,
        hostName: parsed.data.booking?.hostName ?? slot.hostName ?? "Esi Team",
      });
      setSlots((prev) => prev.filter((s) => s.startsAt !== slot.startsAt));
      setShowCustom(false);
    } catch {
      setError("Network error. Try another slot.");
    } finally {
      setHolding(false);
    }
  }

  async function changeTime() {
    if (booking?.id) {
      await fetch("/api/beta/intro-book", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, email }),
      }).catch(() => undefined);
    }
    onClear();
    void loadSlots();
  }

  function renderDayGroups(daySlots: Slot[]) {
    const grouped = groupSlotsByDay(daySlots);
    return [...grouped.entries()].map(([day, list]) => (
      <div key={day} className="esi-beta-scheduler__day">
        <p className="esi-beta-scheduler__day-label">{day}</p>
        <ul className="esi-beta-scheduler__slots">
          {list.map((slot) => {
            const timeLabel = formatHourOption(slot.startsAt);
            return (
              <li key={slot.startsAt}>
                <button
                  type="button"
                  className="esi-beta-scheduler__slot esi-beta-scheduler__slot--time-only"
                  onClick={() => void pickSlot(slot)}
                  disabled={holding}
                >
                  {timeLabel}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    ));
  }

  if (booking) {
    return (
      <div className="esi-beta-scheduler esi-beta-scheduler--booked">
        <p className="esi-beta-program__booked">
          <strong>{formatSlotLabel(booking.startsAt)}</strong>
          <span>with {booking.hostName || "Esi Team"}</span>
        </p>
        <p className="esi-beta-program__hint">{betaProgramCopy.calendarSelectedHint}</p>
        <button type="button" className="esi-beta-scheduler__change" onClick={() => void changeTime()}>
          {betaProgramCopy.calendarChange}
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="esi-beta-scheduler esi-beta-scheduler--loading" aria-busy="true">
        <p className="esi-beta-program__hint">{betaProgramCopy.calendarLoading}</p>
      </div>
    );
  }

  if (error && !slots.length && !holding) {
    return (
      <div className="esi-beta-scheduler">
        <p className="esi-beta-program__alert">{error}</p>
        <button type="button" className="esi-beta-scheduler__retry" onClick={() => void loadSlots()}>
          Try again
        </button>
      </div>
    );
  }

  if (!openSlots.length && !holding) {
    return <p className="esi-beta-program__hint">{betaProgramCopy.calendarEmpty}</p>;
  }

  const customSlot = customDaySlots.find((s) => s.startsAt === customStartsAt) ?? null;

  return (
    <div className="esi-beta-scheduler">
      <p className="esi-beta-program__hint esi-beta-scheduler__pick-label">
        {holding ? "Reserving that time…" : betaProgramCopy.calendarPick}
      </p>
      {error ? <p className="esi-beta-program__error">{error}</p> : null}

      {twoWeekKickoff ? (
        <>
          {thisWeekSlots.length ? (
            <section className="esi-beta-scheduler__week" aria-label={joinCopy.kickoffThisWeek}>
              <h3 className="esi-beta-scheduler__week-title">{joinCopy.kickoffThisWeek}</h3>
              {renderDayGroups(thisWeekSlots)}
            </section>
          ) : null}
          {nextWeekSlots.length ? (
            <section className="esi-beta-scheduler__week" aria-label={joinCopy.kickoffNextWeek}>
              <h3 className="esi-beta-scheduler__week-title">{joinCopy.kickoffNextWeek}</h3>
              {renderDayGroups(nextWeekSlots)}
            </section>
          ) : null}
        </>
      ) : (
        renderDayGroups(openSlots)
      )}

      {twoWeekKickoff ? (
        <div className="esi-beta-scheduler__custom">
          <button
            type="button"
            className="esi-beta-scheduler__custom-toggle"
            onClick={() => setShowCustom((v) => !v)}
            aria-expanded={showCustom}
          >
            {showCustom ? joinCopy.kickoffCustomHide : joinCopy.kickoffCustomShow}
          </button>
          {showCustom ? (
            <div className="esi-beta-scheduler__custom-panel">
              <p className="esi-beta-scheduler__custom-title">{joinCopy.kickoffCustomTitle}</p>
              <p className="esi-beta-program__hint">{joinCopy.kickoffCustomLede}</p>
              <div className="esi-beta-scheduler__custom-row">
                <label className="esi-careers-field">
                  <span className="esi-careers-field__label">Day</span>
                  <select
                    className="esi-careers-field__input"
                    value={customDayKey}
                    disabled={holding}
                    onChange={(e) => setCustomDayKey(e.target.value)}
                  >
                    {dayOptions.map((d) => (
                      <option key={d.label} value={d.label}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="esi-careers-field">
                  <span className="esi-careers-field__label">Time (ET)</span>
                  <select
                    className="esi-careers-field__input"
                    value={customStartsAt}
                    disabled={holding || !customDaySlots.length}
                    onChange={(e) => setCustomStartsAt(e.target.value)}
                  >
                    {customDaySlots.map((s) => (
                      <option key={s.startsAt} value={s.startsAt}>
                        {formatHourOption(s.startsAt)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="esi-beta-scheduler__custom-reserve"
                  disabled={holding || !customSlot}
                  onClick={() => {
                    if (customSlot) void pickSlot(customSlot);
                  }}
                >
                  {joinCopy.kickoffCustomCta}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { betaProgramCopy } from "@/lib/pricing/beta-program";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";

export type IntroBooking = {
  /** Server hold/confirmed id after pick; empty only while a request is in flight. */
  id: string;
  startsAt: string;
  endsAt: string;
  hostEmail: string;
};

type Slot = {
  startsAt: string;
  endsAt: string;
  hostEmail: string;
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
};

function formatSlotLabel(iso: string, timeZone = "America/New_York"): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
}

function groupSlotsByDay(slots: Slot[]): Map<string, Slot[]> {
  const groups = new Map<string, Slot[]>();
  for (const slot of slots) {
    const dayKey = new Date(slot.startsAt).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: "America/New_York",
    });
    const list = groups.get(dayKey) ?? [];
    list.push(slot);
    groups.set(dayKey, list);
  }
  return groups;
}

export function BetaIntroScheduler({
  email,
  booking,
  onBooked,
  onClear,
  slotsUrl = "/api/beta/intro-slots",
  bookingKind = "intro",
}: Props) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [holding, setHolding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSlots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(slotsUrl);
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? data.error ?? betaProgramCopy.calendarLoadError);
        setSlots([]);
        return;
      }
      setSlots(data.slots ?? []);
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

  const grouped = useMemo(() => groupSlotsByDay(slots), [slots]);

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
      let data: {
        message?: string;
        error?: string;
        code?: string;
        booking?: {
          id?: string;
          startsAt?: string;
          endsAt?: string;
          hostEmail?: string;
        };
      } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        setError(`Could not reserve that time (HTTP ${res.status}). Try another slot.`);
        return;
      }
      if (!res.ok) {
        setError(
          data.message ??
            data.error ??
            (res.status === 409
              ? "That time was just taken. Pick another open slot."
              : "Could not reserve that time. Try another slot."),
        );
        if (res.status === 409) {
          onClear();
          await loadSlots();
        }
        // Pre-migration / misconfig: allow soft-select so apply can still confirm at submit.
        if (res.status === 503 && data.code === "not_configured") {
          onBooked({
            id: "",
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            hostEmail: slot.hostEmail,
          });
          setError(null);
        }
        return;
      }
      onBooked({
        id: data.booking?.id ?? "",
        startsAt: data.booking?.startsAt ?? slot.startsAt,
        endsAt: data.booking?.endsAt ?? slot.endsAt,
        hostEmail: data.booking?.hostEmail ?? slot.hostEmail,
      });
      // Drop the reserved time from the local list immediately.
      setSlots((prev) => prev.filter((s) => s.startsAt !== slot.startsAt));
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

  if (booking) {
    return (
      <div className="esi-beta-scheduler esi-beta-scheduler--booked">
        <p className="esi-beta-program__booked">
          <strong>{formatSlotLabel(booking.startsAt)}</strong>
          <span>with {hostDisplayName(booking.hostEmail)}</span>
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

  if (!slots.length && !holding) {
    return <p className="esi-beta-program__hint">{betaProgramCopy.calendarEmpty}</p>;
  }

  return (
    <div className="esi-beta-scheduler">
      <p className="esi-beta-program__hint esi-beta-scheduler__pick-label">
        {holding ? "Reserving that time…" : betaProgramCopy.calendarPick}
      </p>
      {error ? <p className="esi-beta-program__error">{error}</p> : null}
      {[...grouped.entries()].map(([day, daySlots]) => (
        <div key={day} className="esi-beta-scheduler__day">
          <p className="esi-beta-scheduler__day-label">{day}</p>
          <ul className="esi-beta-scheduler__slots">
            {daySlots.map((slot) => {
              const timeLabel = new Date(slot.startsAt).toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
                timeZone: "America/New_York",
              });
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
      ))}
    </div>
  );
}

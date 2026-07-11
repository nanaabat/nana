"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BetaIntroScheduler, type IntroBooking } from "@/components/pricing/BetaIntroScheduler";
import {
  contactSalesTopicLabel,
  isContactSalesTopicId,
} from "@/lib/contact-sales/contact-sales-content";
import "@/app/contact-sales.css";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
}

export function ContactSalesBookClient() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [email, setEmail] = useState("");
  const [topicLabel, setTopicLabel] = useState("Sales");
  const [company, setCompany] = useState<string | null>(null);
  const [selection, setSelection] = useState<IntroBooking | null>(null);
  const [confirmed, setConfirmed] = useState<IntroBooking | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  const slotsUrl = useMemo(
    () => (token ? `/api/contact-sales/slots?token=${encodeURIComponent(token)}` : ""),
    [token],
  );

  const loadMeta = useCallback(async () => {
    if (!token) {
      setError("Missing booking link. Use the link from your email.");
      setLoadingMeta(false);
      return;
    }
    setLoadingMeta(true);
    setError(null);
    try {
      const res = await fetch(slotsUrl);
      const data = await res.json();
      if (res.status === 410) {
        setClosed(true);
        setError(data.message ?? "This inquiry is closed.");
        return;
      }
      if (!res.ok) {
        setError(data.message ?? data.error ?? "Could not load booking");
        return;
      }
      const inquiry = data.inquiry as {
        email?: string;
        company?: string | null;
        topic?: string;
        status?: string;
      };
      setEmail(inquiry.email ?? "");
      setCompany(inquiry.company ?? null);
      if (inquiry.topic && isContactSalesTopicId(inquiry.topic)) {
        setTopicLabel(contactSalesTopicLabel(inquiry.topic));
      }
      if (data.booking?.startsAt) {
        setConfirmed({
          id: data.booking.id ?? "",
          startsAt: data.booking.startsAt,
          endsAt: data.booking.endsAt,
          hostEmail: data.booking.hostEmail ?? "",
        });
      }
    } catch {
      setError("Network error loading booking");
    } finally {
      setLoadingMeta(false);
    }
  }, [slotsUrl, token]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  async function confirmBooking() {
    if (!token || !selection?.startsAt) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/contact-sales/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          startsAt: selection.startsAt,
          bookingId: selection.id || undefined,
        }),
      });
      let data: {
        message?: string;
        error?: string;
        bookingId?: string;
        startsAt?: string;
        endsAt?: string;
      } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        setError(
          res.ok
            ? "Booked, but the response was unclear. Check your email."
            : `Could not book that time (HTTP ${res.status}). Try again or pick another slot.`,
        );
        return;
      }
      if (!res.ok) {
        setError(
          data.message ??
            data.error ??
            (res.status === 409
              ? "That time was just taken. Pick another open slot."
              : "Could not book that time"),
        );
        // Hold may have expired — clear so they can re-pick.
        if (res.status === 409 || res.status === 410) {
          setSelection(null);
        }
        return;
      }
      setConfirmed({
        id: data.bookingId ?? selection.id,
        startsAt: data.startsAt ?? selection.startsAt,
        endsAt: data.endsAt ?? selection.endsAt,
        hostEmail: selection.hostEmail,
      });
      setSelection(null);
    } catch {
      setError("Network error booking time. Check connection and try Confirm again.");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <div className="esi-contact-sales-book">
        <h1 className="esi-contact-sales-book__title">Book your call</h1>
        <p className="esi-contact-sales-book__body">
          Missing booking link. Open the link from your enquiry confirmation email.
        </p>
      </div>
    );
  }

  if (loadingMeta) {
    return (
      <div className="esi-contact-sales-book">
        <p className="esi-contact-sales-book__body">Loading open times…</p>
      </div>
    );
  }

  if (closed) {
    return (
      <div className="esi-contact-sales-book">
        <h1 className="esi-contact-sales-book__title">Booking unavailable</h1>
        <p className="esi-contact-sales-book__body">{error}</p>
      </div>
    );
  }

  if (confirmed) {
    return (
      <div className="esi-contact-sales-book esi-contact-sales-book--done">
        <h1 className="esi-contact-sales-book__title">You&apos;re booked</h1>
        <p className="esi-contact-sales-book__body">
          {topicLabel}
          {company ? ` · ${company}` : ""} · {formatWhen(confirmed.startsAt)} ET
        </p>
        <p className="esi-contact-sales-book__meta">
          Check your email for the Zoom link and calendar invite.
        </p>
      </div>
    );
  }

  return (
    <div className="esi-contact-sales-book">
      <h1 className="esi-contact-sales-book__title">Pick a time</h1>
      <p className="esi-contact-sales-book__body">
        {topicLabel}
        {company ? ` · ${company}` : ""} · {email}
      </p>
      {error ? (
        <p className="esi-contact-sales-form__error" role="alert">
          {error}
        </p>
      ) : null}
      <BetaIntroScheduler
        email={email}
        booking={selection}
        onBooked={setSelection}
        onClear={() => setSelection(null)}
        slotsUrl={slotsUrl}
        bookingKind="sales_demo"
      />
      {selection ? (
        <button
          type="button"
          className="esi-contact-sales-form__submit"
          disabled={busy}
          onClick={() => void confirmBooking()}
        >
          {busy ? "Booking…" : "Confirm this time →"}
        </button>
      ) : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  BetaIntroScheduler,
  type IntroBooking,
} from "@/components/pricing/BetaIntroScheduler";
import { betaProgramCopy } from "@/lib/pricing/beta-program";

type Props = {
  userEmail?: string | null;
  schedulerConfigured?: boolean;
  /** Where to send users who want to skip beta apply (e.g. after free signup). */
  skipHref?: string | null;
};

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function BetaProgramJoin({ userEmail, schedulerConfigured = true, skipHref }: Props) {
  const [email, setEmail] = useState(userEmail ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [booking, setBooking] = useState<IntroBooking | null>(null);

  const emailValid = isValidEmail(email);
  const callBooked = Boolean(booking);
  const canSubmit =
    emailValid && callBooked && schedulerConfigured && !loading && !submitted;

  const onBooked = useCallback((next: IntroBooking) => {
    setBooking(next);
    setError(null);
  }, []);

  const onClearBooking = useCallback(() => {
    setBooking(null);
  }, []);

  async function handleEmailChange(next: string) {
    if (booking && isValidEmail(email)) {
      await fetch("/api/beta/intro-book", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, email: email.trim().toLowerCase() }),
      }).catch(() => undefined);
    }
    setEmail(next);
    setBooking(null);
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !booking) return;

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/beta/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          bookingId: booking.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? "Could not submit application");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error — try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="esi-beta-program">
      <header className="esi-beta-program__head">
        <p className="esi-beta-program__kicker">{betaProgramCopy.kicker}</p>
        <h1 className="esi-beta-program__title">{betaProgramCopy.title}</h1>
        <p className="esi-beta-program__lede">{betaProgramCopy.lede}</p>
      </header>

      {submitted ? (
        <div className="esi-beta-program__success-card" role="status">
          <p className="esi-beta-program__success">{betaProgramCopy.emailSuccess}</p>
        </div>
      ) : (
        <form onSubmit={submit} className="esi-beta-program__form">
          <section
            className={`esi-beta-program__step${emailValid ? " is-complete" : " is-active"}`}
            aria-labelledby="beta-email-heading"
          >
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {emailValid ? "✓" : "1"}
              </span>
              <h2 id="beta-email-heading" className="esi-beta-program__step-title">
                Your email
              </h2>
            </div>
            <div className="esi-beta-program__step-body">
              <label className="esi-beta-program__field">
                <span className="sr-only">{betaProgramCopy.emailLabel}</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => void handleEmailChange(e.target.value)}
                  placeholder="you@studio.com"
                  className="esi-beta-program__input"
                  autoComplete="email"
                  required
                />
              </label>
              <p className="esi-beta-program__hint">{betaProgramCopy.emailHint}</p>
            </div>
          </section>

          <section
            className={`esi-beta-program__step${
              callBooked ? " is-complete" : emailValid ? " is-active" : " is-pending"
            }`}
            aria-labelledby="beta-calendar-heading"
          >
            <div className="esi-beta-program__step-head">
              <span className="esi-beta-program__step-num" aria-hidden>
                {callBooked ? "✓" : "2"}
              </span>
              <h2 id="beta-calendar-heading" className="esi-beta-program__step-title">
                {betaProgramCopy.calendarTitle}
              </h2>
            </div>
            <div className="esi-beta-program__step-body">
              <p className="esi-beta-program__step-lede">{betaProgramCopy.calendarLede}</p>

              {!schedulerConfigured ? (
                <p className="esi-beta-program__alert">{betaProgramCopy.calendarMissing}</p>
              ) : !emailValid ? (
                <p className="esi-beta-program__hint">{betaProgramCopy.calendarNeedEmail}</p>
              ) : (
                <BetaIntroScheduler
                  email={email.trim().toLowerCase()}
                  booking={booking}
                  onBooked={onBooked}
                  onClear={onClearBooking}
                />
              )}
            </div>
          </section>

          <section className="esi-beta-program__submit-wrap" aria-labelledby="beta-submit-heading">
            <h2 id="beta-submit-heading" className="sr-only">
              Submit application
            </h2>
            <button
              type="submit"
              className="esi-beta-program__submit"
              disabled={!canSubmit}
              aria-describedby="beta-submit-hint"
            >
              {loading ? "Sending…" : betaProgramCopy.emailCta}
            </button>
            <p id="beta-submit-hint" className="esi-beta-program__hint esi-beta-program__submit-hint">
              {!emailValid
                ? betaProgramCopy.submitNeedEmail
                : !callBooked
                  ? betaProgramCopy.submitNeedCall
                  : "Both steps complete — send when ready."}
            </p>
            {error ? <p className="esi-beta-program__error">{error}</p> : null}
          </section>
        </form>
      )}

      <p className="esi-beta-program__have-code">
        {betaProgramCopy.haveCodeLabel}{" "}
        <Link href={betaProgramCopy.checkoutHref}>{betaProgramCopy.haveCodeCta} →</Link>
      </p>

      {skipHref ? (
        <p className="esi-beta-program__skip">
          Free account ready?{" "}
          <Link href={skipHref}>Continue to your portfolio →</Link>
        </p>
      ) : null}
    </div>
  );
}

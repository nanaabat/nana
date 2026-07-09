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
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <p className="esi-beta-program__kicker">{betaProgramCopy.kicker}</p>
          <h1 className="esi-careers-hero-grid__line">{betaProgramCopy.title}</h1>
          <p className="esi-careers-hero-grid__body">{betaProgramCopy.lede}</p>
          {!submitted ? (
            <a href="#apply" className="esi-careers-hero-grid__cta">
              {betaProgramCopy.applyCta}
              <span aria-hidden> →</span>
            </a>
          ) : null}
        </div>
        <div className="esi-careers-hero-grid__visual" aria-hidden>
          <div className="esi-careers-hero-grid__visual-frame">
            <p className="esi-careers-hero-grid__visual-caption">{betaProgramCopy.visualCaption}</p>
          </div>
        </div>
      </div>

      {submitted ? (
        <div className="esi-beta-program__success" role="status">
          <h2 className="esi-careers-roles__title">Application received</h2>
          <p className="esi-careers-hero-grid__body">{betaProgramCopy.emailSuccess}</p>
        </div>
      ) : (
        <section
          id="apply"
          className="esi-beta-program__apply"
          aria-labelledby="beta-apply-heading"
        >
          <h2 id="beta-apply-heading" className="esi-careers-roles__title">
            Application
          </h2>

          <form onSubmit={submit} className="esi-beta-program__form">
            <section
              className={`esi-beta-program__step${emailValid ? " is-complete" : " is-active"}`}
              aria-labelledby="beta-email-heading"
            >
              <div className="esi-beta-program__step-head">
                <span className="esi-beta-program__step-num" aria-hidden>
                  {emailValid ? "✓" : "1"}
                </span>
                <h3 id="beta-email-heading" className="esi-beta-program__step-title">
                  Your email
                </h3>
              </div>
              <div className="esi-beta-program__step-body">
                <label className="esi-careers-field">
                  <span className="sr-only">{betaProgramCopy.emailLabel}</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => void handleEmailChange(e.target.value)}
                    placeholder="you@studio.com"
                    className="esi-careers-field__input"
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
                <h3 id="beta-calendar-heading" className="esi-beta-program__step-title">
                  {betaProgramCopy.calendarTitle}
                </h3>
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

            <div className="esi-beta-program__submit-wrap">
              <button
                type="submit"
                className="esi-careers-submit"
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
              {error ? <p className="esi-careers-apply__error">{error}</p> : null}
            </div>
          </form>
        </section>
      )}

      <p className="esi-beta-program__footer">
        {betaProgramCopy.haveCodeLabel}{" "}
        <Link href={betaProgramCopy.checkoutHref} className="esi-beta-program__footer-link">
          {betaProgramCopy.haveCodeCta}
          <span aria-hidden> →</span>
        </Link>
      </p>

      {skipHref ? (
        <p className="esi-beta-program__skip">
          Free account ready?{" "}
          <Link href={skipHref} className="esi-beta-program__footer-link">
            Continue to your portfolio
            <span aria-hidden> →</span>
          </Link>
        </p>
      ) : null}
    </div>
  );
}

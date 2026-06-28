"use client";

import Link from "next/link";
import { useState } from "react";
import { betaProgramCopy } from "@/lib/pricing/beta-program";

type Props = {
  userEmail?: string | null;
  calendarUrl?: string | null;
  calendarEmbedUrl?: string | null;
};

export function BetaProgramJoin({
  userEmail,
  calendarUrl,
  calendarEmbedUrl,
}: Props) {
  const [email, setEmail] = useState(userEmail ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/beta/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() || undefined }),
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

      <section className="esi-beta-program__step" aria-labelledby="beta-email-heading">
        <h2 id="beta-email-heading" className="esi-beta-program__step-title">
          1 · Your email
        </h2>
        {submitted ? (
          <p className="esi-beta-program__success">{betaProgramCopy.emailSuccess}</p>
        ) : (
          <form onSubmit={submit} className="esi-beta-program__form">
            <label className="esi-checkout-split__field esi-checkout-split__field--plain">
              <span className="sr-only">{betaProgramCopy.emailLabel}</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="esi-checkout-split__input"
                autoComplete="email"
                required={!userEmail}
              />
            </label>
            <p className="esi-checkout-split__hint">{betaProgramCopy.emailHint}</p>
            <button
              type="submit"
              className="esi-checkout-split__submit"
              disabled={loading}
            >
              {loading ? "Sending…" : betaProgramCopy.emailCta}
            </button>
            {error ? <p className="esi-checkout-split__error">{error}</p> : null}
          </form>
        )}
      </section>

      <section
        className={`esi-beta-program__step${submitted ? " is-active" : " is-muted"}`}
        aria-labelledby="beta-calendar-heading"
      >
        <h2 id="beta-calendar-heading" className="esi-beta-program__step-title">
          2 · Intro call
        </h2>
        <p className="esi-beta-program__step-lede">{betaProgramCopy.calendarLede}</p>

        {calendarUrl ? (
          <>
            <a
              href={submitted ? calendarUrl : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className={`esi-checkout-split__submit esi-beta-program__calendar-btn${submitted ? "" : " is-disabled"}`}
              aria-disabled={!submitted}
              tabIndex={submitted ? 0 : -1}
              onClick={(e) => {
                if (!submitted) e.preventDefault();
              }}
            >
              {betaProgramCopy.calendarCta}
            </a>
            {submitted && calendarEmbedUrl ? (
              <div className="esi-beta-program__embed-wrap">
                <iframe
                  src={calendarEmbedUrl}
                  title="Book beta intro call"
                  className="esi-beta-program__embed"
                />
              </div>
            ) : null}
          </>
        ) : (
          <p className="esi-checkout-split__hint">{betaProgramCopy.calendarMissing}</p>
        )}

        {!submitted ? (
          <p className="esi-checkout-split__hint">Submit your email first, then book a time.</p>
        ) : null}
      </section>

      <p className="esi-beta-program__have-code">
        {betaProgramCopy.haveCodeLabel}{" "}
        <Link href={betaProgramCopy.checkoutHref}>{betaProgramCopy.haveCodeCta} →</Link>
      </p>
    </div>
  );
}

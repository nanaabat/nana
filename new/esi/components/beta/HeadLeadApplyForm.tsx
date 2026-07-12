"use client";

import { useCallback, useState } from "react";
import {
  BetaIntroScheduler,
  type IntroBooking,
} from "@/components/pricing/BetaIntroScheduler";
import { readApiJson } from "@/lib/api/read-api-json";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

type Props = {
  schedulerConfigured?: boolean;
};

export function HeadLeadApplyForm({ schedulerConfigured = true }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [cityTimezone, setCityTimezone] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [whyYou, setWhyYou] = useState("");
  const [networks, setNetworks] = useState("");
  const [commitSixMonths, setCommitSixMonths] = useState(false);
  const [understandCompAfterCommit, setUnderstandCompAfterCommit] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [booking, setBooking] = useState<IntroBooking | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const emailValid = isValidEmail(email);
  const canSubmit =
    name.trim().length > 0 &&
    emailValid &&
    whyYou.trim().length >= 20 &&
    networks.trim().length >= 10 &&
    commitSixMonths &&
    understandCompAfterCommit &&
    acceptedTerms &&
    Boolean(booking) &&
    schedulerConfigured &&
    !loading &&
    !submitted;

  const onBooked = useCallback((next: IntroBooking) => {
    setBooking(next);
    setError(null);
  }, []);

  const onClearBooking = useCallback(() => {
    setBooking(null);
  }, []);

  async function handleEmailChange(next: string) {
    if (booking?.id && isValidEmail(email)) {
      await fetch("/api/beta/intro-book", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: booking.id,
          email: email.trim().toLowerCase(),
        }),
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
      const res = await fetch("/api/beta/head-lead-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          cityTimezone: cityTimezone.trim(),
          portfolioUrl: portfolioUrl.trim(),
          whyYou: whyYou.trim(),
          networks: networks.trim(),
          bookingId: booking.id || undefined,
          startsAt: booking.startsAt,
          commitSixMonths,
          understandCompAfterCommit,
          acceptedTerms: true,
        }),
      });
      const parsed = await readApiJson<{
        error?: string;
        code?: string;
        message?: string;
      }>(res);
      if (!parsed.ok) {
        if (parsed.status === 409 || parsed.code === "slot_unavailable") {
          setError(
            parsed.error ||
              "That screening time was just taken. Pick another open slot and submit again.",
          );
          setBooking(null);
          return;
        }
        setError(parsed.error || "Could not submit application");
        return;
      }
      await fetch("/api/legal/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accepted: true,
          source: "head_lead_apply",
          email: email.trim().toLowerCase(),
          docs: ["terms", "privacy"],
        }),
      }).catch(() => undefined);
      setSubmitted(true);
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again. Your application may already be saved.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="esi-head-lead-apply__success" role="status">
        <h3 className="esi-head-lead-apply__success-title">Application received</h3>
        <p>
          Thanks, {name.trim()}. Your screening call is reserved. Check {email.trim().toLowerCase()}{" "}
          for the Zoom details.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="esi-head-lead-apply" id="apply">
      <label className="esi-careers-field">
        <span className="esi-careers-field__label">
          Name <span className="esi-careers-field__req">*</span>
        </span>
        <input
          className="esi-careers-field__input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          required
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">
          Email <span className="esi-careers-field__req">*</span>
        </span>
        <input
          className="esi-careers-field__input"
          type="email"
          value={email}
          onChange={(e) => void handleEmailChange(e.target.value)}
          autoComplete="email"
          required
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">City / timezone</span>
        <input
          className="esi-careers-field__input"
          value={cityTimezone}
          onChange={(e) => setCityTimezone(e.target.value)}
          placeholder="e.g. Boston, ET"
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">LinkedIn or portfolio</span>
        <input
          className="esi-careers-field__input"
          type="url"
          value={portfolioUrl}
          onChange={(e) => setPortfolioUrl(e.target.value)}
          placeholder="https://"
        />
      </label>

      <div className="esi-careers-field">
        <span className="esi-careers-field__label">
          Screening call <span className="esi-careers-field__req">*</span>
        </span>
        <p className="esi-beta-program__hint">
          Pick an open time with the Esi team. Choosing a slot reserves it on our calendar while you
          finish.
        </p>
        {!schedulerConfigured ? (
          <p className="esi-beta-program__alert" role="alert">
            Scheduling is not set up on this environment yet.
          </p>
        ) : !emailValid ? (
          <p className="esi-beta-program__hint">Enter a valid email above to see open times.</p>
        ) : (
          <BetaIntroScheduler
            email={email.trim().toLowerCase()}
            booking={booking}
            onBooked={onBooked}
            onClear={onClearBooking}
            bookingKind="head_lead_screen"
          />
        )}
      </div>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">
          Why you (3-5 sentences) <span className="esi-careers-field__req">*</span>
        </span>
        <textarea
          className="esi-careers-field__input esi-careers-field__textarea"
          value={whyYou}
          onChange={(e) => setWhyYou(e.target.value)}
          rows={5}
          required
        />
      </label>

      <label className="esi-careers-field">
        <span className="esi-careers-field__label">
          Networks you can reach <span className="esi-careers-field__req">*</span>
        </span>
        <textarea
          className="esi-careers-field__input esi-careers-field__textarea"
          value={networks}
          onChange={(e) => setNetworks(e.target.value)}
          rows={4}
          placeholder="Studios, schools, communities"
          required
        />
      </label>

      <label className="esi-careers-field esi-head-lead-apply__check">
        <input
          type="checkbox"
          checked={commitSixMonths}
          onChange={(e) => setCommitSixMonths(e.target.checked)}
          required
        />
        <span>
          I can commit to the 6-month Head Beta Lead program if accepted.{" "}
          <span className="esi-careers-field__req">*</span>
        </span>
      </label>

      <label className="esi-careers-field esi-head-lead-apply__check">
        <input
          type="checkbox"
          checked={understandCompAfterCommit}
          onChange={(e) => setUnderstandCompAfterCommit(e.target.checked)}
          required
        />
        <span>
          I understand pay and contract details are shared on the screening call / when we move
          forward. <span className="esi-careers-field__req">*</span>
        </span>
      </label>

      <label className="esi-careers-field esi-head-lead-apply__check">
        <input
          type="checkbox"
          checked={acceptedTerms}
          onChange={(e) => setAcceptedTerms(e.target.checked)}
          required
        />
        <span>
          I accept the{" "}
          <a href="/legal/terms" target="_blank" rel="noreferrer">
            Terms
          </a>{" "}
          and{" "}
          <a href="/legal/privacy" target="_blank" rel="noreferrer">
            Privacy Policy
          </a>
          . <span className="esi-careers-field__req">*</span>
        </span>
      </label>

      {error ? (
        <p className="esi-head-lead-apply__error" role="alert">
          {error}
        </p>
      ) : null}

      {!canSubmit && !loading && !submitted ? (
        <p className="esi-head-lead-apply__hint">
          {!booking
            ? "Pick a screening time above, then confirm commitments and Terms to enable Send."
            : !commitSixMonths || !understandCompAfterCommit || !acceptedTerms
              ? "Check commitments and Terms below to enable Send application."
              : whyYou.trim().length < 20 || networks.trim().length < 10
                ? "Finish Why you and Networks (a few sentences each)."
                : null}
        </p>
      ) : null}

      <button type="submit" className="esi-careers-hero-grid__cta" disabled={!canSubmit}>
        {loading ? "Sending…" : "Send application"}
        {!loading ? <span aria-hidden> →</span> : null}
      </button>
    </form>
  );
}

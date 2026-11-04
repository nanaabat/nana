"use client";

import { useState } from "react";
import { readApiJson } from "@/lib/api/read-api-json";
import {
  formatWaitlistDisplayPosition,
  waitlistDisplayNumberFromPayload,
} from "@/lib/waitlist/display-position";
import { normalizeWaitlistRef, WAITLIST_REFERRAL_INVITE_LINE } from "@/lib/waitlist/referral";
import type { MarketingWaitlistTierId } from "@/lib/waitlist/marketing-tiers";

type Props = {
  tier: MarketingWaitlistTierId;
  headline: string;
  subline: string;
  ctaLabel: string;
  successHeadline: string;
  successSubline: string;
  formAriaLabel: string;
  referralCode?: string | null;
};

type Joined = {
  displayPosition: number;
  shareUrl: string;
};

export function MarketingEmailQueue({
  tier,
  headline,
  subline,
  ctaLabel,
  successHeadline: _successHeadline,
  successSubline,
  formAriaLabel,
  referralCode,
}: Props) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [joined, setJoined] = useState<Joined | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = normalizeWaitlistRef(referralCode);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier,
          email: email.trim(),
          ...(ref ? { ref } : {}),
        }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      const displayPosition = waitlistDisplayNumberFromPayload(parsed.data);
      const shareUrl = typeof parsed.data.share_url === "string" ? parsed.data.share_url : "";
      if (displayPosition == null || !shareUrl) {
        setError("Could not join the line. Try again.");
        return;
      }
      setJoined({ displayPosition, shareUrl });
    } catch {
      setError("Could not join the line. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (joined != null) {
    return (
      <div className="esi-public-queue__done" role="status">
        <h1 className="esi-public-queue__headline">
          You&apos;re #{formatWaitlistDisplayPosition(joined.displayPosition)}
        </h1>
        <p className="esi-public-queue__subline">
          {WAITLIST_REFERRAL_INVITE_LINE} {successSubline}
        </p>
        <a className="esi-gotyou__share" href={joined.shareUrl}>
          {joined.shareUrl}
        </a>
      </div>
    );
  }

  return (
    <div className="esi-public-queue__intro">
      <h1 className="esi-public-queue__headline">{headline}</h1>
      <p className="esi-public-queue__subline">{subline}</p>
      <form className="esi-public-queue__form" onSubmit={submit} aria-label={formAriaLabel}>
        <div className="esi-public-queue__row">
          <label className="esi-public-queue__email">
            <span className="sr-only">Email</span>
            <input
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@studio.com"
              autoComplete="email"
              required
              className="esi-public-queue__input"
            />
          </label>
          <button type="submit" className="esi-public-queue__submit" disabled={loading}>
            {loading ? "Sending…" : ctaLabel}
          </button>
        </div>
        {error ? (
          <p className="esi-public-queue__error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </div>
  );
}

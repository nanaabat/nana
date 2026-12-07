"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import { DOUD_II1_CONNECT_HREF, DOUD_VAULT_CONNECT_HREF } from "@/lib/nav/marketing-connect-href";
import { DOUD_INSTAGRAM_HREF, DOUD_X_HREF } from "@/lib/nav/public-site-menu";
import { joinWaitlist, type WaitlistJoined } from "@/lib/waitlist/join-client";
import type { MarketingWaitlistTierId } from "@/lib/waitlist/marketing-tiers";
import "@/components/doud-film/doud-film.css";

type Props = {
  tier: MarketingWaitlistTierId;
  nextPath: string;
  referralCode?: string | null;
  social?: string;
  years?: 1 | 2 | 3 | null;
  emailLabel?: string;
  joinWhenSignedIn?: boolean;
  onJoined?: (joined: WaitlistJoined) => void;
};

export function VisitorConnect({
  tier,
  nextPath,
  referralCode,
  social,
  years,
  emailLabel = "Continue with email",
  joinWhenSignedIn = false,
  onJoined,
}: Props) {
  const { me } = useLandingMe();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<WaitlistJoined | null>(null);
  const autoStarted = useRef(false);

  const submit = useCallback(async (nextEmail: string) => {
    setError(null);
    setLoading(true);
    try {
      const result = await joinWaitlist({
        tier,
        email: nextEmail,
        ref: referralCode,
        social,
        years,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setJoined(result.joined);
      onJoined?.(result.joined);
    } finally {
      setLoading(false);
    }
  }, [onJoined, referralCode, social, tier, years]);

  const sessionEmail = me?.email?.trim() ?? "";

  useEffect(() => {
    if (!joinWhenSignedIn || autoStarted.current || !sessionEmail) return;
    autoStarted.current = true;
    void submit(sessionEmail);
  }, [joinWhenSignedIn, sessionEmail, submit]);

  if (joined) {
    return (
      <div className="esi-doud-connect" role="status">
        <p className="esi-doud-place">#{joined.displayLabel}</p>
        <p className="esi-public-queue__subline">That is your place.</p>
      </div>
    );
  }

  return (
    <div className="esi-doud-connect">
      <div className="esi-doud-connect__social">
        <a href={DOUD_INSTAGRAM_HREF} target="_blank" rel="noopener noreferrer">
          Instagram
        </a>
        <a href={DOUD_X_HREF} target="_blank" rel="noopener noreferrer">
          X
        </a>
        <a href={DOUD_II1_CONNECT_HREF} target="_blank" rel="noopener noreferrer">
          II.I @doud
        </a>
        <a href={DOUD_VAULT_CONNECT_HREF} target="_blank" rel="noopener noreferrer">
          Vault @doud
        </a>
      </div>
      {sessionEmail ? (
        <button
          type="button"
          className="esi-doud-connect__google"
          disabled={loading}
          onClick={() => submit(sessionEmail)}
        >
          {loading ? "Connecting…" : `Continue as ${sessionEmail}`}
        </button>
      ) : (
        <a className="esi-doud-connect__google" href={googleAuthStartPath("signup", nextPath)}>
          Continue with Google
        </a>
      )}
      <form
        className="esi-doud-connect__form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(email);
        }}
      >
        <label className="esi-public-queue__email">
          <span className="sr-only">Email</span>
          <input
            type="email"
            name="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@studio.com"
            autoComplete="email"
            className="esi-public-queue__input"
          />
        </label>
        <button type="submit" className="esi-public-queue__submit" disabled={loading}>
          {loading ? "Sending…" : emailLabel}
        </button>
      </form>
      {error ? (
        <p className="esi-public-queue__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

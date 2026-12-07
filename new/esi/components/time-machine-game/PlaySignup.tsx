"use client";

import { useState, type FormEvent } from "react";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import { DOUD_II1_CONNECT_HREF, DOUD_VAULT_CONNECT_HREF } from "@/lib/nav/marketing-connect-href";
import { DOUD_INSTAGRAM_HREF, DOUD_X_HREF } from "@/lib/nav/public-site-menu";
import { PLAY_LINK_MESSAGE, requestPlayEmail } from "@/lib/time-machine-game/request-play-link";
import { TIME_TRAVEL_ENTER_PATH } from "@/lib/time-machine-game/verified-account-email";

export function PlayConnect({ social = true }: { social?: boolean }) {
  const { me } = useLandingMe();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const sessionEmail = me?.email?.trim() ?? "";

  async function onEmail(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const result = await requestPlayEmail(email);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(PLAY_LINK_MESSAGE);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="esi-doud-connect">
      {social ? (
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
      ) : null}
      {sessionEmail ? (
        <a className="esi-doud-connect__google" href={TIME_TRAVEL_ENTER_PATH}>
          {`Continue as ${sessionEmail}`}
        </a>
      ) : (
        <a className="esi-doud-connect__google" href={googleAuthStartPath("signup", TIME_TRAVEL_ENTER_PATH)}>
          Continue with Google
        </a>
      )}
      <form className="esi-doud-connect__form" onSubmit={onEmail}>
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
          {loading ? "Sending…" : "Continue with email"}
        </button>
      </form>
      {message ? <p className="esi-public-queue__subline">{message}</p> : null}
      {error ? (
        <p className="esi-public-queue__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function PlayQueueForm({
  headline,
  subline,
  ctaLabel,
  formAriaLabel,
}: {
  headline: string;
  subline: string;
  ctaLabel: string;
  formAriaLabel: string;
}) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await requestPlayEmail(email);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSent(true);
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="esi-public-queue__done" role="status">
        <h1 className="esi-public-queue__headline">{headline}</h1>
        <p className="esi-public-queue__subline">{PLAY_LINK_MESSAGE}</p>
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

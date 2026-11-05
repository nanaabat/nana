"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { TransparentDoudClip } from "@/components/doud-film/TransparentDoudClip";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import { SNEAK_PEEK_PATH } from "@/lib/nav/public-site-menu";
import { joinWaitlist, type WaitlistJoined } from "@/lib/waitlist/join-client";
import { MARKETING_WAITLIST_TIER_SNEAK_PEEK } from "@/lib/waitlist/marketing-tiers";

type Props = {
  referralCode?: string | null;
};

const EMPTY_NAMES = ["", "", ""];

export function SneakPeekStage({ referralCode }: Props) {
  const theme = useEsiTheme();
  const { me } = useLandingMe();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState<WaitlistJoined | null>(null);
  const [joined, setJoined] = useState<WaitlistJoined | null>(null);
  const [names, setNames] = useState(EMPTY_NAMES);
  const autoStarted = useRef(false);

  const apply = useCallback((next: WaitlistJoined) => {
    if (next.alreadyRegistered) {
      setHeld(next);
      setJoined(null);
      return;
    }
    setHeld(null);
    setJoined(next);
  }, []);

  const submit = useCallback(
    async (nextEmail: string) => {
      setError(null);
      setLoading(true);
      try {
        const result = await joinWaitlist({
          tier: MARKETING_WAITLIST_TIER_SNEAK_PEEK,
          email: nextEmail,
          ref: referralCode,
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        apply(result.joined);
      } finally {
        setLoading(false);
      }
    },
    [apply, referralCode],
  );

  const sessionEmail = me?.email?.trim() ?? "";

  useEffect(() => {
    if (autoStarted.current || !sessionEmail) return;
    autoStarted.current = true;
    void submit(sessionEmail);
  }, [sessionEmail, submit]);

  function onEmail(event: FormEvent) {
    event.preventDefault();
    void submit(email);
  }

  return (
    <div className="esi-doud-stage">
      {theme === "dark" ? <TransparentDoudClip kind="travel" framed /> : null}
      {joined ? (
        <div className="esi-doud-connect" role="status">
          <p className="esi-doud-place">#{joined.displayLabel}</p>
          <p className="esi-public-queue__subline">Invite three people.</p>
          <div className="esi-doud-names">
            {names.map((name, index) => (
              <label key={index} className="esi-public-queue__email">
                <span className="sr-only">Person {index + 1}</span>
                <input
                  value={name}
                  onChange={(event) => {
                    const next = names.slice();
                    next[index] = event.target.value;
                    setNames(next);
                  }}
                  placeholder="Name"
                  autoComplete="name"
                  className="esi-public-queue__input"
                />
              </label>
            ))}
          </div>
          <p className="esi-public-queue__subline">When they sign in, you move up the line.</p>
        </div>
      ) : (
        <>
          <h1 className="esi-public-queue__headline esi-sneak-peek__headline">
            See what is possible when physical creation moves with time
          </h1>
          {held ? (
            <button
              type="button"
              className="esi-doud-connect__google"
              onClick={() => {
                setJoined(held);
                setHeld(null);
              }}
            >
              Check status
            </button>
          ) : (
            <div className="esi-doud-connect">
              <a className="esi-doud-connect__google" href={googleAuthStartPath("signup", SNEAK_PEEK_PATH)}>
                Continue with Google
              </a>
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
            </div>
          )}
        </>
      )}
      {error ? (
        <p className="esi-public-queue__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

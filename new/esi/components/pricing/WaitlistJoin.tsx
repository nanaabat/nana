"use client";

import { useState } from "react";
import { readApiJson } from "@/lib/api/read-api-json";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import { isGoogleConsumerEmail } from "@/lib/doud-waitlist/rules";
import {
  formatWaitlistDisplayPosition,
  waitlistDisplayNumberFromPayload,
} from "@/lib/waitlist/display-position";
import { normalizeWaitlistRef } from "@/lib/waitlist/referral";

/** Open list. The page does not ask anyone to pick a future tier first. */
const OPEN_WAITLIST_TIER = "pro";

type Joined = {
  position: number;
  shareUrl: string;
};

const STATUS_NEXT = "/welcome";

export function WaitlistJoin({
  referralCode,
  account = false,
}: {
  referralCode?: string | null;
  /** Doud: this form creates the account. Esi keeps the email list. */
  account?: boolean;
}) {
  if (account) return <DoudAccountJoin />;
  return <EmailListJoin referralCode={referralCode} />;
}

function DoudAccountJoin() {
  const [step, setStep] = useState<"email" | "new" | "existing" | "sent">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  async function onEmail(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/doud-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      setGoogleEnabled(parsed.data.googleEnabled === true);
      setStep(parsed.data.exists === true ? "existing" : "new");
    } catch {
      setError("Could not check that email. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function createAccount(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup-email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, next: STATUS_NEXT }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      if (parsed.data.needsEmail === true) {
        setStep("sent");
        return;
      }
      window.location.assign(STATUS_NEXT);
    } catch {
      setError("Could not create the account. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, next: STATUS_NEXT }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      window.location.assign(STATUS_NEXT);
    } catch {
      setError("Could not sign in. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function emailLink() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), intent: "login", next: STATUS_NEXT }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      setStep("sent");
    } catch {
      setError("Could not send the link. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (step === "sent") {
    return (
      <div className="esi-gotyou__joined-block" role="status">
        <p className="esi-gotyou__joined">Check {email} to continue.</p>
      </div>
    );
  }

  const showGoogle = step === "new" && googleEnabled && isGoogleConsumerEmail(email);

  return (
    <form
      className="esi-gotyou__join"
      onSubmit={step === "email" ? onEmail : step === "existing" ? signIn : createAccount}
      aria-label="Join the waitlist"
    >
      <p className="esi-gotyou__join-label" id="waitlist-join-label">
        join douds
      </p>
      {showGoogle ? (
        <a className="esi-gotyou__submit" href={googleAuthStartPath("signup", STATUS_NEXT)}>
          Continue with Google
        </a>
      ) : null}
      <div className="esi-gotyou__join-row">
        <label className="esi-gotyou__email">
          <span className="sr-only">{step === "email" ? "Email" : "Password"}</span>
          {step === "email" ? (
            <input
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@studio.com"
              autoComplete="email"
              required
              aria-labelledby="waitlist-join-label"
              className="esi-gotyou__input"
            />
          ) : (
            <input
              type="password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Password"
              autoComplete={step === "existing" ? "current-password" : "new-password"}
              required
              minLength={step === "new" ? 8 : undefined}
              aria-labelledby="waitlist-join-label"
              className="esi-gotyou__input"
            />
          )}
        </label>
        <button type="submit" className="esi-gotyou__submit" disabled={loading}>
          {loading ? "..." : step === "email" ? "Next" : step === "existing" ? "Sign in" : "Create account"}
        </button>
      </div>
      {step === "existing" ? (
        <button type="button" className="esi-gotyou__share" onClick={() => void emailLink()} disabled={loading}>
          Email me a sign-in link
        </button>
      ) : null}
      {error ? (
        <p className="esi-gotyou__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function EmailListJoin({ referralCode }: { referralCode?: string | null }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Joined | null>(null);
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
          tier: OPEN_WAITLIST_TIER,
          email: email.trim(),
          ...(ref ? { ref } : {}),
        }),
      });
      const parsed = await readApiJson(res);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      const position = waitlistDisplayNumberFromPayload(parsed.data);
      const shareUrl = typeof parsed.data.share_url === "string" ? parsed.data.share_url : "";
      if (position == null || !shareUrl) {
        setError("Could not join the list. Try again.");
        return;
      }
      setDone({ position, shareUrl });
    } catch {
      setError("Could not join the list. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="esi-gotyou__joined-block" role="status">
        <p className="esi-gotyou__joined">
          You&apos;re #{formatWaitlistDisplayPosition(done.position)}. Invite 3 friends to skip the line.
        </p>
        <a className="esi-gotyou__share" href={done.shareUrl}>
          {done.shareUrl}
        </a>
      </div>
    );
  }

  return (
    <form className="esi-gotyou__join" onSubmit={submit} aria-label="Join the waitlist">
      <p className="esi-gotyou__join-label" id="waitlist-join-label">
        join douds
      </p>
      <div className="esi-gotyou__join-row">
        <label className="esi-gotyou__email">
          <span className="sr-only">Email</span>
          <input
            type="email"
            name="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@studio.com"
            autoComplete="email"
            required
            aria-labelledby="waitlist-join-label"
            className="esi-gotyou__input"
          />
        </label>
        <button type="submit" className="esi-gotyou__submit" disabled={loading}>
          {loading ? "Joining..." : "Join"}
        </button>
      </div>
      {error ? (
        <p className="esi-gotyou__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

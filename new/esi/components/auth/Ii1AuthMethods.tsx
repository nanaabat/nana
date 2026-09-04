"use client";

/**
 * II.I welcome auth:
 * Sign up = Google, or email + password (username chosen above).
 * Sign in = username → password (email accounts) or Google (Google accounts).
 */

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AUTH_INTENT_COOKIE } from "@/lib/auth/auth-intent-shared";
import { googleAuthStartPath } from "@/lib/auth/google-auth-start";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";

function writeAuthIntentCookie(intent: "signup" | "login") {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${AUTH_INTENT_COOKIE}=${intent}; Path=/; Max-Age=${15 * 60}; SameSite=Lax${secure}`;
}

async function persistAuthIntent(intent: "signup" | "login") {
  try {
    await fetch("/api/auth/set-intent", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intent }),
    });
  } catch {
    writeAuthIntentCookie(intent);
  }
}

async function persistTermsAccepted() {
  try {
    await fetch("/api/auth/set-terms-accepted", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accepted: true }),
    });
  } catch {
    /* callback may still record from cookie */
  }
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.92a8.78 8.78 0 0 0 2.68-6.61Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A8.996 8.996 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.16.29-1.71V4.96H.96a8.996 8.996 0 0 0 0 8.08l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.33l2.58-2.58C13.46.89 11.43 0 9 0 5.54 0 2.55 2.02.96 4.96l3.01 2.33C4.68 5.42 6.66 3.58 9 3.58Z"
      />
    </svg>
  );
}

type Props = {
  mode: "signup" | "signin";
  authNext?: string;
  rememberedUsername?: string | null;
  onBeforeAuth?: () => Promise<void>;
  onNeedSignup?: () => void;
  onNeedSignin?: () => void;
};

export function Ii1AuthMethods({
  mode,
  authNext = "/explore",
  rememberedUsername = null,
  onBeforeAuth,
  onNeedSignup,
  onNeedSignin,
}: Props) {
  const isSignup = mode === "signup";
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const [mounted, setMounted] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState(
    (rememberedUsername ?? "").replace(/^@/, ""),
  );
  const [resolvedMethod, setResolvedMethod] = useState<"email" | "google" | null>(null);
  const [resolvedEmail, setResolvedEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    if (errorParam === "oauth_expired") {
      return "That sign-in was interrupted. Use Continue with Google once.";
    }
    if (errorParam === "auth") return "Sign-in failed. Please try again.";
    if (errorParam === "no_account") {
      return "No account found for that sign-in. Sign up first, then come back.";
    }
    return null;
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    void fetch("/api/auth/set-next", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ next: authNext }),
    });
  }, [mounted, authNext]);

  const configured =
    mounted &&
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );

  function requireTerms(): boolean {
    if (!isSignup || acceptedTerms) return true;
    setError("Accept the Terms and Privacy Policy to create an account.");
    return false;
  }

  async function continueWithGoogle() {
    if (!configured) return;
    if (!requireTerms()) return;
    setBusy(true);
    setError(null);
    try {
      if (onBeforeAuth) await onBeforeAuth();
      await persistAuthIntent(isSignup ? "signup" : "login");
      if (isSignup) await persistTermsAccepted();
      window.location.assign(
        googleAuthStartPath(isSignup ? "signup" : "login", authNext),
      );
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : "Could not continue with Google.");
    }
  }

  async function signUpWithEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) return;
    if (!requireTerms()) return;
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (onBeforeAuth) await onBeforeAuth();
      await persistAuthIntent("signup");
      await persistTermsAccepted();
      const res = await fetch("/api/auth/signup-email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          next: authNext,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        setError(apiErrorMessage(data, "Could not sign up."));
        return;
      }
      if (data.needsEmail === true) {
        setError("Check your email to confirm, then sign in with your username and password.");
        return;
      }
      window.location.assign(authNext.startsWith("/") ? authNext : "/explore");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign up.");
    } finally {
      setBusy(false);
    }
  }

  async function lookupUsername(e: React.FormEvent) {
    e.preventDefault();
    const clean = username.replace(/^@/, "").trim().toLowerCase();
    if (clean.length < 3) {
      setError("Enter your username.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/resolve-username", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: clean }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        setError(apiErrorMessage(data, "Could not find that username."));
        return;
      }
      setUsername(String(data.username ?? clean));
      setResolvedMethod(data.method === "google" ? "google" : "email");
      setResolvedEmail(typeof data.email === "string" ? data.email : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resolve username.");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resolvedEmail) {
      setError("Resolve your username first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await persistAuthIntent("login");
      const res = await fetch("/api/auth/password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: resolvedEmail,
          password,
          next: authNext,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        setError(apiErrorMessage(data, "Could not sign in."));
        return;
      }
      window.location.assign(authNext.startsWith("/") ? authNext : "/explore");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  if (!mounted) {
    return <div className="esi-auth__skeleton" aria-hidden />;
  }

  if (!configured) {
    return (
      <p className="esi-auth__hint">
        Add GoTrue keys to <code className="esi-auth__code">.env.local</code> to enable II.I auth.
      </p>
    );
  }

  return (
    <div className="esi-auth__form esi-auth__form--ii1">
      {error ? <p className="esi-auth__error">{error}</p> : null}

      {isSignup ? (
        <label className="esi-auth__legal-check" htmlFor="esi-ii1-signup-terms">
          <input
            id="esi-ii1-signup-terms"
            type="checkbox"
            checked={acceptedTerms}
            onChange={(ev) => {
              setAcceptedTerms(ev.target.checked);
              if (ev.target.checked) setError(null);
            }}
          />
          <span>
            I accept the <Link href="/legal/terms">Terms</Link> and{" "}
            <Link href="/legal/privacy">Privacy Policy</Link>
          </span>
        </label>
      ) : null}

      {isSignup || resolvedMethod === "google" ? (
        <button
          type="button"
          className="esi-auth__google"
          onClick={() => void continueWithGoogle()}
          disabled={busy}
        >
          <GoogleIcon />
          {busy
            ? "Working…"
            : isSignup
              ? "Sign up with Google"
              : `Continue with Google (@${username})`}
        </button>
      ) : null}

      {isSignup ? (
        <>
          <div className="esi-auth__divider" role="separator">
            <span>or email + password</span>
          </div>
          <form className="esi-auth__email" onSubmit={(ev) => void signUpWithEmail(ev)}>
            <input
              type="email"
              className="esi-auth__input"
              placeholder="Email"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              required
              autoComplete="email"
              disabled={busy}
            />
            <input
              type="password"
              className="esi-auth__input"
              placeholder="Password (8+ characters)"
              value={password}
              onChange={(ev) => setPassword(ev.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              disabled={busy}
            />
            <button type="submit" className="esi-auth__submit" disabled={busy || !email.trim()}>
              {busy ? "Creating…" : "Sign up with email"}
            </button>
          </form>
          <p className="esi-auth__signup-note">
            Already have an account?{" "}
            <button type="button" className="esi-auth__text-link" onClick={onNeedSignin}>
              Sign in
            </button>
          </p>
        </>
      ) : (
        <>
          {resolvedMethod === null ? (
            <form className="esi-auth__email" onSubmit={(ev) => void lookupUsername(ev)}>
              <label className="esi-auth__field-label" htmlFor="esi-ii1-signin-username">
                Username
              </label>
              <div className="esi-welcome-page__handle">
                <span aria-hidden>@</span>
                <input
                  id="esi-ii1-signin-username"
                  className="esi-auth__input"
                  value={username}
                  onChange={(ev) => {
                    setUsername(ev.target.value.replace(/^@/, ""));
                    setResolvedMethod(null);
                    setResolvedEmail(null);
                  }}
                  required
                  minLength={3}
                  autoComplete="username"
                  disabled={busy}
                />
              </div>
              <button
                type="submit"
                className="esi-auth__submit"
                disabled={busy || username.trim().length < 3}
              >
                {busy ? "Looking up…" : "Continue"}
              </button>
            </form>
          ) : null}

          {resolvedMethod === "email" ? (
            <form className="esi-auth__email" onSubmit={(ev) => void signInWithPassword(ev)}>
              <p className="esi-welcome-page__saved">@{username}</p>
              <input
                type="password"
                className="esi-auth__input"
                placeholder="Password"
                value={password}
                onChange={(ev) => setPassword(ev.target.value)}
                required
                autoComplete="current-password"
                disabled={busy}
              />
              <button type="submit" className="esi-auth__submit" disabled={busy || !password}>
                {busy ? "Signing in…" : "Sign in"}
              </button>
              <button
                type="button"
                className="esi-auth__text-link"
                onClick={() => {
                  setResolvedMethod(null);
                  setResolvedEmail(null);
                  setPassword("");
                }}
              >
                Use a different username
              </button>
            </form>
          ) : null}

          {resolvedMethod === "google" ? (
            <p className="esi-auth__hint">
              @{username} uses Google. Continue with Google above, or{" "}
              <button
                type="button"
                className="esi-auth__text-link"
                onClick={() => {
                  setResolvedMethod(null);
                  setPassword("");
                }}
              >
                try another username
              </button>
              .
            </p>
          ) : null}

          <p className="esi-auth__signup-note">
            New here?{" "}
            <button type="button" className="esi-auth__text-link" onClick={onNeedSignup}>
              Sign up
            </button>
          </p>
        </>
      )}
    </div>
  );
}

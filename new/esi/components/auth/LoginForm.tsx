"use client";

/**
 * Auth form: Google OAuth + magic link via Supabase.
 * Signup creates accounts; login only works for existing (signed-up) users.
 */

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { buildBetaProgramPath } from "@/lib/pricing/beta-program";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { buildAuthCallbackUrl } from "@/lib/auth/build-auth-callback-url";
import { AUTH_INTENT_COOKIE } from "@/lib/auth/auth-intent-shared";

function sanitizeAuthNext(path: string | null | undefined): string | null {
  const value = path?.trim();
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

function setAuthIntentCookie(intent: "signup" | "login") {
  if (typeof document === "undefined") return;
  const maxAgeSeconds = 15 * 60;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${AUTH_INTENT_COOKIE}=${intent}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

function isNoAccountError(message: string): boolean {
  return /signups? not allowed|user not found|unable to validate|otp.*disabled|email not found/i.test(
    message,
  );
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
    // Auth callback records acceptance when cookie is present; fail soft.
  }
}

async function persistAuthIntent(intent: "signup" | "login") {
  // httpOnly cookie via API (survives better than document.cookie alone)
  try {
    await fetch("/api/auth/set-intent", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intent }),
    });
  } catch {
    // Fallback for older clients / offline API
    setAuthIntentCookie(intent);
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

export function LoginForm({
  variant = "login",
  returning = false,
  authNext,
  surface = "default",
  onBeforeAuth,
  onNeedSignup,
  onNeedSignin,
}: {
  variant?: "login" | "signup";
  returning?: boolean;
  /** Post-auth path stored via /api/auth/set-next before OAuth/magic link. */
  authNext?: string;
  surface?: "default" | "ii1";
  onBeforeAuth?: () => Promise<void>;
  onNeedSignup?: () => void;
  onNeedSignin?: () => void;
}) {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const desktopExchangeKeyHash = searchParams.get("desktop_exchange_key_hash");

  const [mounted, setMounted] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isLoadingMagicLink, setIsLoadingMagicLink] = useState(false);
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    if (errorParam === "no_account") {
      return "No account found for that sign-in. Sign up first, then come back.";
    }
    if (errorParam === "oauth_expired") {
      return "That sign-in link expired or was interrupted. Try again.";
    }
    if (errorParam === "auth") return "Sign-in failed. Please try again.";
    return null;
  });
  const isSignup = variant === "signup";

  useEffect(() => {
    if (!mounted) return;
    const next =
      sanitizeAuthNext(searchParams.get("next")) ??
      sanitizeAuthNext(searchParams.get("redirect")) ??
      sanitizeAuthNext(authNext);
    if (!next) return;
    void fetch("/api/auth/set-next", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ next }),
    });
  }, [mounted, searchParams, authNext]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || typeof window === "undefined") return;
    setCallbackUrl(
      buildAuthCallbackUrl(window.location.origin, isSignup ? "signup" : "login"),
    );
  }, [mounted, isSignup]);

  useEffect(() => {
    if (!mounted) return;
    if (!desktopExchangeKeyHash) return;

    const maxAgeSeconds = 30 * 60;
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `esi_desktop_exchange_key_hash=${encodeURIComponent(
      desktopExchangeKeyHash,
    )}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
  }, [mounted, desktopExchangeKeyHash]);

  const configured =
    mounted &&
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );

  function requireTermsAccepted(): boolean {
    if (!isSignup || acceptedTerms) return true;
    setError("Accept the Terms and Privacy Policy to create an account.");
    const checkbox = document.getElementById("esi-signup-terms");
    checkbox?.focus();
    checkbox?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return false;
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!configured || !email.trim() || !callbackUrl) return;
    if (!requireTermsAccepted()) return;

    setIsLoadingMagicLink(true);
    setError(null);
    try {
      if (onBeforeAuth) await onBeforeAuth();
    } catch (err) {
      setIsLoadingMagicLink(false);
      setError(err instanceof Error ? err.message : "Could not continue.");
      return;
    }
    const intent = isSignup ? "signup" : "login";
    await persistAuthIntent(intent);
    if (isSignup) await persistTermsAccepted();

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: callbackUrl,
          // Login must not auto-create accounts — signup is the only entry.
          shouldCreateUser: isSignup,
        },
      });

      if (err) {
        if (!isSignup && isNoAccountError(err.message)) {
          setError("No account found for that email. Sign up first, then sign in.");
          onNeedSignup?.();
          return;
        }
        setError(err.message);
        return;
      }

      setMagicLinkSent(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
    } finally {
      setIsLoadingMagicLink(false);
    }
  }

  async function handleGoogle() {
    if (!configured || !callbackUrl) return;
    if (!requireTermsAccepted()) return;

    setIsLoadingGoogle(true);
    setError(null);
    try {
      if (onBeforeAuth) await onBeforeAuth();
    } catch (err) {
      setIsLoadingGoogle(false);
      setError(err instanceof Error ? err.message : "Could not continue.");
      return;
    }
    const intent = isSignup ? "signup" : "login";
    await persistAuthIntent(intent);
    if (isSignup) await persistTermsAccepted();

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
          queryParams: isSignup ? undefined : { prompt: "select_account" },
        },
      });

      if (err) {
        setError(err.message);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
    } finally {
      setIsLoadingGoogle(false);
    }
  }

  if (!mounted) {
    return (
      <div className="esi-auth__skeleton" aria-hidden>
        <div className="esi-auth__skeleton-line esi-auth__skeleton-line--btn" />
        <div className="esi-auth__skeleton-line esi-auth__skeleton-line--or" />
        <div className="esi-auth__skeleton-line esi-auth__skeleton-line--input" />
        <div className="esi-auth__skeleton-line esi-auth__skeleton-line--submit" />
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="esi-auth__not-configured">
        <p className="esi-auth__hint">
          Add Supabase credentials to{" "}
          <code className="esi-auth__code">.env.local</code> to enable sign-in:
        </p>
        <pre className="esi-auth__pre">
          {`NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key`}
        </pre>
        <p className="esi-auth__hint esi-auth__hint--sm">
          Get these from your Supabase project dashboard → Settings → API.
        </p>
        {surface === "ii1" ? null : (
          <>
            <Link href="/workspace" className="esi-auth__demo-cta">
              <Button variant="primary" className="esi-auth__submit w-full">
                Continue as demo
              </Button>
            </Link>
            <p className="esi-auth__hint esi-auth__hint--center">
              Skip setup and test the workspace (no real auth)
            </p>
          </>
        )}
      </div>
    );
  }

  if (magicLinkSent) {
    return (
      <div className="esi-auth__sent">
        <p className="esi-auth__sent-title">Check your inbox</p>
        <p className="esi-auth__hint">
          We sent a {isSignup ? "sign-up" : "sign-in"} link to <strong>{email}</strong>. It expires
          in one hour.
        </p>
      </div>
    );
  }

  return (
    <div className="esi-auth__form">
      {desktopExchangeKeyHash && (
        <div className="esi-auth__handoff">
          <p className="esi-auth__handoff-title">Signing in for Desk</p>
          <p className="esi-auth__hint">
            Complete Google or email sign-in below. When you’re done, the desktop app connects
            automatically.
          </p>
        </div>
      )}

      {error && (
        <div className="esi-auth__error-block">
          <p className="esi-auth__error">{error}</p>
          {errorParam === "no_account" || /sign up first/i.test(error) ? (
            onNeedSignup ? (
              <div className="pt-1">
                <Button type="button" variant="primary" className="w-full" onClick={onNeedSignup}>
                  Sign up
                </Button>
              </div>
            ) : (
              <Link href={surface === "ii1" ? "/welcome?tab=signup" : "/signup"} className="block pt-1">
                <Button variant="primary" className="w-full">
                  Sign up
                </Button>
              </Link>
            )
          ) : errorParam === "oauth_expired" ? (
            <p className="esi-auth__hint esi-auth__hint--sm">
              Close any leftover Google tabs, then use Continue with Google again.
            </p>
          ) : /Accept the Terms/i.test(error) ? null : (
            <>
              <p className="esi-auth__hint esi-auth__hint--sm">
                Auth redirect for this host must include{" "}
                <code className="esi-auth__code">{callbackUrl ?? "…/auth/callback"}</code> on the
                AWS GoTrue allow list (`ADDITIONAL_REDIRECT_URLS_MAIN`).
              </p>
              {surface === "ii1" ? null : (
                <Link href="/workspace" className="block pt-1">
                  <Button variant="secondary" className="w-full">
                    Continue as demo
                  </Button>
                </Link>
              )}
            </>
          )}
        </div>
      )}

      {isSignup ? (
        <label className="esi-auth__legal-check" htmlFor="esi-signup-terms">
          <input
            id="esi-signup-terms"
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => {
              setAcceptedTerms(e.target.checked);
              if (e.target.checked) setError(null);
            }}
          />
          <span>
            I accept the <Link href="/legal/terms">Terms</Link> and{" "}
            <Link href="/legal/privacy">Privacy Policy</Link>
          </span>
        </label>
      ) : null}

      <button
        type="button"
        className="esi-auth__google"
        onClick={handleGoogle}
        disabled={isLoadingGoogle || !callbackUrl}
        aria-describedby={isSignup ? "esi-signup-terms" : undefined}
      >
        <GoogleIcon />
        {isLoadingGoogle
          ? "Redirecting…"
          : variant === "signup"
            ? "Sign up with Google"
            : "Continue with Google"}
      </button>

      <div className="esi-auth__divider" role="separator">
        <span>or</span>
      </div>

      <form className="esi-auth__email" onSubmit={handleMagicLink}>
        <input
          type="email"
          className="esi-auth__input"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={isLoadingMagicLink || !callbackUrl}
          autoComplete="email"
          aria-label="Email"
        />
        <button
          type="submit"
          className="esi-auth__submit"
          disabled={isLoadingMagicLink || !email.trim() || !callbackUrl}
        >
          {isLoadingMagicLink
            ? "Sending…"
            : variant === "signup"
              ? "Sign up with email"
              : "Continue with email"}
        </button>
      </form>

      <p className="esi-auth__signup-note">
        {isSignup ? (
          surface === "ii1" ? null : (
            <>
              After you sign up, you&apos;ll pick Free or Pro, then land in your dashboard. Want Pro
              details first? <Link href="/pricing">See pricing</Link> or{" "}
              <Link href={buildBetaProgramPath()}>join the beta program</Link>.
            </>
          )
        ) : returning ? (
          surface === "ii1" ? null : "Same Google or email as when you signed up."
        ) : surface === "ii1" ? (
          <>
            New here?{" "}
            {onNeedSignup ? (
              <button type="button" className="esi-auth__text-link" onClick={onNeedSignup}>
                Sign up
              </button>
            ) : (
              <Link href="/welcome?tab=signup">Sign up</Link>
            )}
          </>
        ) : (
          <>
            Sign-in is for existing accounts only. New here?{" "}
            {onNeedSignup ? (
              <button type="button" className="esi-auth__text-link" onClick={onNeedSignup}>
                Sign up
              </button>
            ) : (
              <Link href="/signup">Sign up</Link>
            )}
            .
          </>
        )}{" "}
        {isSignup ? (
          <>
            Already have an account?{" "}
            {onNeedSignin ? (
              <button type="button" className="esi-auth__text-link" onClick={onNeedSignin}>
                Sign in
              </button>
            ) : (
              <Link href={surface === "ii1" ? "/welcome?tab=signin" : "/login"}>Sign in</Link>
            )}
            .
          </>
        ) : returning ? (
          <>
            New here?{" "}
            {onNeedSignup ? (
              <button type="button" className="esi-auth__text-link" onClick={onNeedSignup}>
                Sign up
              </button>
            ) : (
              <Link href={surface === "ii1" ? "/welcome?tab=signup" : "/signup"}>Sign up</Link>
            )}
            .
          </>
        ) : null}
      </p>
    </div>
  );
}

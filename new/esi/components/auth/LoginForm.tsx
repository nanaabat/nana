"use client";

/**
 * Sign-in form: Google OAuth + magic link. Uses Supabase Auth.
 * Magic link creates an account on first use — no separate sign-up page.
 */

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { env } from "@/config/env";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <path
        fill="#e4e4e7"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.92a8.78 8.78 0 0 0 2.68-6.61Z"
      />
      <path
        fill="#c4c4c7"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A8.996 8.996 0 0 0 9 18Z"
      />
      <path
        fill="#a1a1aa"
        d="M3.97 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.16.29-1.71V4.96H.96a8.996 8.996 0 0 0 0 8.08l3.01-2.33Z"
      />
      <path
        fill="#d4d4d8"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.33l2.58-2.58C13.46.89 11.43 0 9 0 5.54 0 2.55 2.02.96 4.96l3.01 2.33C4.68 5.42 6.66 3.58 9 3.58Z"
      />
    </svg>
  );
}

export function LoginForm() {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const nextParam =
    searchParams.get("next") ?? searchParams.get("redirect");
  const desktopExchangeKeyHash = searchParams.get("desktop_exchange_key_hash");

  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState("");
  const [isLoadingMagicLink, setIsLoadingMagicLink] = useState(false);
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [error, setError] = useState<string | null>(
    errorParam === "auth" ? "Sign-in failed. Please try again." : null,
  );

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const callbackBase =
    typeof window !== "undefined" ? window.location.origin : env.NEXT_PUBLIC_APP_URL;
  const safeNext =
    nextParam?.startsWith("/") && !nextParam.startsWith("//") ? nextParam : null;
  const callbackUrl = safeNext
    ? `${callbackBase.replace(/\/+$/, "")}/auth/callback?next=${encodeURIComponent(safeNext)}`
    : `${callbackBase.replace(/\/+$/, "")}/auth/callback`;

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!configured || !email.trim()) return;

    setIsLoadingMagicLink(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: callbackUrl,
        },
      });

      if (err) {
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
    if (!configured) return;

    setIsLoadingGoogle(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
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
        <Link href="/dashboard" className="esi-auth__demo-cta">
          <Button variant="primary" className="esi-auth__submit w-full">
            Continue as demo
          </Button>
        </Link>
        <p className="esi-auth__hint esi-auth__hint--center">
          Skip setup and test the dashboard (no real auth)
        </p>
      </div>
    );
  }

  if (magicLinkSent) {
    return (
      <div className="esi-auth__sent">
        <p className="esi-auth__sent-title">Check your inbox</p>
        <p className="esi-auth__hint">
          We sent a sign-in link to <strong>{email}</strong>. It expires in one hour — first-time
          visitors get an account automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="esi-auth__form">
      {desktopExchangeKeyHash && (
        <div className="esi-auth__handoff">
          <p className="esi-auth__handoff-title">Signing in for Esi desk</p>
          <p className="esi-auth__hint">
            Complete Google or email sign-in below. When you’re done, the desktop app connects
            automatically.
          </p>
        </div>
      )}

      {error && (
        <div className="esi-auth__error-block">
          <p className="esi-auth__error">{error}</p>
          <p className="esi-auth__hint esi-auth__hint--sm">
            In Supabase: Auth → URL Configuration → add{" "}
            <code className="esi-auth__code">/auth/callback</code> to Redirect URLs.
          </p>
          <Link href="/dashboard" className="block pt-1">
            <Button variant="secondary" className="w-full">
              Continue as demo
            </Button>
          </Link>
        </div>
      )}

      <button
        type="button"
        className="esi-auth__google"
        onClick={handleGoogle}
        disabled={isLoadingGoogle}
      >
        <GoogleIcon />
        {isLoadingGoogle ? "Redirecting…" : "Continue with Google"}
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
          disabled={isLoadingMagicLink}
          autoComplete="email"
          aria-label="Email"
        />
        <button
          type="submit"
          className="esi-auth__submit"
          disabled={isLoadingMagicLink || !email.trim()}
        >
          {isLoadingMagicLink ? "Sending…" : "Continue with email"}
        </button>
      </form>

      <p className="esi-auth__signup-note">
        New here? Email creates your account on first sign-in.
      </p>
    </div>
  );
}

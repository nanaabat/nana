"use client";

/**
 * Sign-in form: Google OAuth + magic link. Uses Supabase Auth.
 * See docs/esi-begin-and-beta-auth-plan.md.
 */

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { env } from "@/config/env";

export function LoginForm() {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const desktopExchangeKeyHash = searchParams.get("desktop_exchange_key_hash");

  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState("");
  const [isLoadingMagicLink, setIsLoadingMagicLink] = useState(false);
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [error, setError] = useState<string | null>(
    errorParam === "auth" ? "Sign-in failed. Please try again." : null
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Desktop sign-in handoff:
  // `/api/desktop/auth/start` opens `/login?desktop_exchange_key_hash=...`.
  // We store it in a short-lived cookie so `/auth/callback` can redirect to
  // `/api/desktop/auth/finalize` after Supabase creates the session.
  useEffect(() => {
    if (!mounted) return;
    if (!desktopExchangeKeyHash) return;

    // 30 minutes is enough for users to complete OAuth/magic link.
    const maxAgeSeconds = 30 * 60;
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `esi_desktop_exchange_key_hash=${encodeURIComponent(
      desktopExchangeKeyHash
    )}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
  }, [mounted, desktopExchangeKeyHash]);

  const configured =
    mounted &&
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  // IMPORTANT: Supabase "Redirect URLs" matching is strict (exact string).
  // Use the runtime origin so the redirectTo we send is guaranteed to match the
  // deployed domain (avoids build-time env / caching mismatches).
  const callbackBase =
    typeof window !== "undefined" ? window.location.origin : env.NEXT_PUBLIC_APP_URL;
  const callbackUrl = `${callbackBase.replace(/\/+$/, "")}/auth/callback`;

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
        return;
      }

      // OAuth redirects away; no need to update UI
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
    } finally {
      setIsLoadingGoogle(false);
    }
  }

  if (!mounted) {
    return (
      <div className="esi-login__loading text-center text-[var(--esi-text-muted)]">
        Loading…
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="esi-login__not-configured">
        <p className="mb-4 text-sm text-[var(--esi-text-muted)]">
          Add Supabase credentials to <code className="rounded bg-[var(--esi-surface-elevated)] px-1.5 py-0.5 text-xs">.env.local</code> to enable sign-in:
        </p>
        <pre className="overflow-x-auto rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4 text-xs text-[var(--esi-text-muted)]">
          {`NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key`}
        </pre>
        <p className="mt-4 text-xs text-[var(--esi-text-muted)]">
          Get these from your Supabase project dashboard → Settings → API.
        </p>
        <Link href="/dashboard" className="esi-login__demo-cta mt-6 block">
          <Button variant="primary" className="w-full">
            Continue as demo
          </Button>
        </Link>
        <p className="mt-2 text-center text-xs text-[var(--esi-text-muted)]">
          Skip setup and test the dashboard (no real auth)
        </p>
      </div>
    );
  }

  if (magicLinkSent) {
    return (
      <div className="esi-login__sent text-center">
        <p className="text-[var(--esi-text)]">
          Check your inbox for a sign-in link.
        </p>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          The link expires in 1 hour. Click it to sign in.
        </p>
      </div>
    );
  }

  return (
    <>
      {desktopExchangeKeyHash && (
        <div className="esi-login__desktop-handoff mb-4 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2.5 text-sm text-[var(--esi-text)]">
          <p className="font-medium">Signing in for Esi Desktop</p>
          <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
            Complete Google or email sign-in below. When you’re done, the desktop app will
            connect automatically — you can return to Rhino, Illustrator, or Esi Desktop.
          </p>
        </div>
      )}

      {error && (
        <div className="esi-login__error mb-4 space-y-2">
          <p className="rounded-lg border border-[var(--esi-error)]/50 bg-[var(--esi-error)]/10 px-3 py-2 text-sm text-[var(--esi-error)]">
            {error}
          </p>
          <p className="text-xs text-[var(--esi-text-muted)]">
            In Supabase: Auth → URL Configuration → add{" "}
            <code className="rounded bg-[var(--esi-surface-elevated)] px-1">http://localhost:3000/auth/callback</code> to Redirect URLs. For Google: Auth → Providers → Google → enable.
          </p>
          <Link href="/dashboard" className="block pt-2">
            <Button variant="secondary" className="w-full">
              Continue as demo (skip sign-in)
            </Button>
          </Link>
        </div>
      )}

      <Button
        variant="primary"
        className="esi-login__google w-full rounded-lg py-2.5"
        onClick={handleGoogle}
        disabled={isLoadingGoogle}
        type="button"
      >
        {isLoadingGoogle ? "Redirecting…" : "Continue with Google"}
      </Button>

      <div className="esi-login__divider my-6 flex items-center gap-3 text-sm text-[var(--esi-text-muted)]">
        <span className="flex-1 border-t border-[var(--esi-border)]" />
        Or continue with email
        <span className="flex-1 border-t border-[var(--esi-border)]" />
      </div>

      <form
        className="esi-login__email flex flex-col gap-3"
        onSubmit={handleMagicLink}
      >
        <Input
          type="email"
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={isLoadingMagicLink}
        />
        <Button
          type="submit"
          variant="secondary"
          className="w-full"
          disabled={isLoadingMagicLink}
        >
          {isLoadingMagicLink ? "Sending…" : "Send magic link"}
        </Button>
      </form>

      <div className="esi-login__demo mt-6 border-t border-[var(--esi-border)] pt-4">
        <Link href="/dashboard" className="block text-center text-sm text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]">
          Continue as demo →
        </Link>
      </div>
    </>
  );
}

import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentUser } from "@/lib/auth/session";

/**
 * Sign-in page. Begin and "Sign in" both lead here.
 * Beta: Supabase magic link + Google (see docs/esi-begin-and-beta-auth-plan.md).
 * UI: docs/esi-mvp-ui-requirements.md §11.
 */
type LoginPageProps = {
  searchParams: Promise<{
    next?: string;
    desktop_exchange_key_hash?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = params.next ?? "/dashboard";
  const desktopExchangeKeyHash = params.desktop_exchange_key_hash ?? "";
  const user = await getCurrentUser();

  if (user) {
    // If this login was initiated from the desktop app, complete the auth handoff
    // immediately by calling `/api/desktop/auth/finalize`.
    if (desktopExchangeKeyHash) {
      redirect(
        `/api/desktop/auth/finalize?exchange_key_hash=${encodeURIComponent(
          desktopExchangeKeyHash
        )}`
      );
    }

    redirect(next);
  }

  // Desktop handoff: set cookie on the server so it exists before OAuth redirects away.
  // Client-only useEffect was easy to race (user clicks Google before the cookie was set).
  if (desktopExchangeKeyHash) {
    const cookieStore = await cookies();
    cookieStore.set("esi_desktop_exchange_key_hash", desktopExchangeKeyHash, {
      path: "/",
      maxAge: 30 * 60,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }

  return (
    <div className="esi-login flex min-h-screen flex-col items-center justify-center bg-[var(--esi-bg)] px-4">
      <div
        className="esi-login__card w-full max-w-md rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-8 shadow-xl"
        role="main"
        aria-labelledby="esi-login-heading"
      >
        <Link
          href="/"
          className="esi-login__logo mb-6 block text-center text-xl font-semibold text-[var(--esi-text)]"
        >
          Esi
        </Link>
        <h1 id="esi-login-heading" className="esi-login__title mb-6 text-center text-lg font-medium text-[var(--esi-text)]">
          Sign in
        </h1>

        <Suspense fallback={<div className="text-center text-[var(--esi-text-muted)]">Loading…</div>}>
          <LoginForm />
        </Suspense>

        <p className="esi-login__legal mt-6 text-center text-xs text-[var(--esi-text-muted)]">
          By continuing, you agree to our{" "}
          <Link href="/legal/terms" className="underline hover:text-[var(--esi-text)]">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" className="underline hover:text-[var(--esi-text)]">
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      <p className="esi-login__back mt-6 text-center text-sm text-[var(--esi-text-muted)]">
        <Link href="/" className="hover:text-[var(--esi-text)]">← Back to home</Link>
      </p>
    </div>
  );
}

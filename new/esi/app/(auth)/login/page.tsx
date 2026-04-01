import { Suspense } from "react";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";

/**
 * Sign-in page. Do **not** call `getCurrentUser()` / `cookies()` here: Supabase SSR
 * can refresh the session during `getUser()` and attempt cookie writes during the
 * Server Components render, which throws in production ("error in the Server Components render").
 *
 * Redirects for already-signed-in users (including desktop finalize) are handled in
 * `middleware.ts` → `proxy.ts` before this page runs.
 */
type LoginPageProps = {
  searchParams: Promise<{
    next?: string;
    desktop_exchange_key_hash?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  await searchParams;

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

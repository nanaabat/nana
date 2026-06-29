import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoginShell } from "@/components/auth/LoginShell";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import {
  resolveLoginDestination,
  sanitizeLoginNext,
  setLoginNextCookie,
} from "@/lib/auth/login-next-cookie";

/**
 * Sign-in page. Begin and "Sign in" both lead here.
 * Beta: Supabase magic link + Google (see docs/esi-begin-and-beta-auth-plan.md).
 */
type LoginPageProps = {
  searchParams: Promise<{
    next?: string;
    redirect?: string;
    desktop_exchange_key_hash?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = resolveLoginDestination(params.next, params.redirect);
  const desktopExchangeKeyHash = params.desktop_exchange_key_hash ?? "";
  const user = await getCurrentUser();

  if (user) {
    if (desktopExchangeKeyHash) {
      redirect(
        `/api/desktop/auth/finalize?exchange_key_hash=${encodeURIComponent(
          desktopExchangeKeyHash,
        )}`,
      );
    }

    redirect(next);
  }

  const safeNext = sanitizeLoginNext(params.next ?? params.redirect);
  if (safeNext) {
    await setLoginNextCookie(safeNext);
  }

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
    <div className="esi-auth-page">
      <div className="esi-auth__ambient" aria-hidden>
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--left" />
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--right" />
      </div>

      <LoginShell>
        <Suspense
          fallback={
            <div className="esi-auth__skeleton" aria-hidden>
              <div className="esi-auth__skeleton-line esi-auth__skeleton-line--btn" />
              <div className="esi-auth__skeleton-line esi-auth__skeleton-line--or" />
              <div className="esi-auth__skeleton-line esi-auth__skeleton-line--input" />
              <div className="esi-auth__skeleton-line esi-auth__skeleton-line--submit" />
            </div>
          }
        >
          <LoginForm />
        </Suspense>
        <p className="esi-auth__legal">
          By continuing, you agree to our{" "}
          <Link href="/legal/terms">Terms</Link> and{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>.
        </p>
      </LoginShell>

      <section className="esi-auth__pricing-band esi-auth__pricing-rise" aria-label="Plans and pricing">
        <LandingPricing isLoggedIn={false} variant="auth" />
      </section>

      <EsiSiteFooter className="esi-auth__site-footer" variant="login" />
    </div>
  );
}

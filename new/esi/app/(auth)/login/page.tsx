import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoginShell } from "@/components/auth/LoginShell";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import { readReturningVisitor } from "@/lib/auth/auth-entry";
import {
  resolveLoginDestination,
  sanitizeLoginNext,
} from "@/lib/auth/login-next-cookie";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";
import { hasPendingDesktopExchange } from "@/lib/desktop/pending-exchange";

/**
 * Sign-in page for returning members. New visitors: use /signup or /begin.
 * Desktop exchange cookie is set in proxy.ts (not here): Server Components
 * cannot mutate cookies during render in production.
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
  const rawDesktopHash = params.desktop_exchange_key_hash ?? "";
  const desktopExchangeKeyHash = rawDesktopHash
    ? normalizeDesktopExchangeKeyHash(rawDesktopHash)
    : "";
  let pendingDesktop = false;
  if (desktopExchangeKeyHash) {
    try {
      pendingDesktop = await hasPendingDesktopExchange(desktopExchangeKeyHash);
    } catch {
      pendingDesktop = false;
    }
  }
  const user = await getCurrentUser();

  if (user) {
    // Confirm on /desktop/connect (short cancel window), not silent finalize from a bare query.
    if (pendingDesktop) {
      redirect(
        `/desktop/connect?desktop_exchange_key_hash=${encodeURIComponent(desktopExchangeKeyHash)}`,
      );
    }
    redirect(next);
  }

  const safeNext = sanitizeLoginNext(params.next ?? params.redirect);
  const returning = await readReturningVisitor();

  return (
    <div className="esi-auth-page">
      <div className="esi-auth__ambient" aria-hidden>
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--left" />
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--right" />
      </div>

      <LoginShell returning={returning}>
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
          <LoginForm variant="login" returning={returning} authNext={safeNext ?? undefined} />
        </Suspense>
        {pendingDesktop ? (
          <p className="esi-auth__legal">
            After you sign in, we will connect this session to Esi Desktop automatically.
          </p>
        ) : null}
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

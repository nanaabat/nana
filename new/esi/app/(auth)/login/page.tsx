import { EsiPhoneAuth } from "@/components/auth/EsiPhoneAuth";
import { productLoginDestination } from "@/lib/auth/vault-entry";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoginShell } from "@/components/auth/LoginShell";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import { readReturningVisitor } from "@/lib/auth/auth-entry";
import {
  resolveLoginDestination,
  sanitizeLoginNext,
} from "@/lib/auth/login-next-cookie";
import { isIi1AuthNext } from "@/lib/auth/ii1-handle";
import { sanitizeIi1Next } from "@/lib/ii1/post-auth";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { isIi1ProductHost, isVaultProductHost } from "@/lib/config/public-hosts";
import { isEsixvvHost } from "@/lib/copy/physical-os";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";
import { hasPendingDesktopExchange } from "@/lib/desktop/pending-exchange";
import { headers } from "next/headers";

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
  const host = (await headers()).get("host");

  if (isVaultProductHost(host)) {
    const vaultNext = productLoginDestination(host, params.next, params.redirect);
    if (user) redirect(vaultNext);
    return <EsiPhoneAuth initialTab="signin" authNext={vaultNext} />;
  }

  // II.I host, or any feed/deep-link next: stay on /welcome (not ESI workspace).
  if (
    isIi1ProductHost(host) ||
    isIi1AuthNext(params.next ?? params.redirect) ||
    isIi1AuthNext(next)
  ) {
    redirect(
      ii1WelcomeHref({
        tab: "signin",
        next: sanitizeIi1Next(params.next ?? params.redirect ?? "/explore"),
      }),
    );
  }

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
  const esiHost = isEsixvvHost(host);

  return (
    <div className="esi-auth-page">
      <LandingMeProvider>
        <LandingSiteHeader voice={esiHost ? "esi-os" : "doud"} />
      </LandingMeProvider>
      <div className="esi-auth__ambient" aria-hidden>
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--left" />
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--right" />
      </div>

      <LoginShell
        returning={returning}
        marketing
        accountName={esiHost ? "Esi" : "Doud"}
        copy={{
          title: "Log in",
          lede: "Google, or an email sign-in link. We don't send a code.",
          cardTitle: "Log in",
          cardLede: "Rewind mistakes. Fast-forward ideas.",
        }}
      >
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
          <LoginForm
            variant="login"
            returning={returning}
            authNext={safeNext ?? undefined}
            surface="marketing"
            joinHref={esiHost ? "/start" : undefined}
            joinLabel={esiHost ? "Join" : undefined}
          />
        </Suspense>
        {pendingDesktop ? (
          <p className="esi-auth__legal">
            After you sign in, this computer's app connects automatically.
          </p>
        ) : null}
        <p className="esi-auth__legal">
          By continuing, you agree to our{" "}
          <Link href="/legal/terms">Terms</Link> and{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>.
        </p>
      </LoginShell>

      <EsiSiteFooter className="esi-auth__site-footer" variant="landing" />
    </div>
  );
}

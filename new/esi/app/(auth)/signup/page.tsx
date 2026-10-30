import { EsiPhoneAuth } from "@/components/auth/EsiPhoneAuth";
import { productLoginDestination } from "@/lib/auth/vault-entry";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoginShell } from "@/components/auth/LoginShell";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import {
  resolveLoginDestination,
  sanitizeLoginNext,
} from "@/lib/auth/login-next-cookie";
import { isIi1AuthNext } from "@/lib/auth/ii1-handle";
import { sanitizeIi1Next } from "@/lib/ii1/post-auth";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { isIi1ProductHost, isVaultProductHost } from "@/lib/config/public-hosts";
import { isDoudCampusPostAuthPath } from "@/lib/doud-campus/program";
import { isWelcomeOnboardingNext } from "@/lib/nav/marketing-signup";
import { ensureProfileForUser, profileNeedsOnboarding } from "@/lib/db/profiles";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import { headers } from "next/headers";

type SignupPageProps = {
  searchParams: Promise<{ next?: string; redirect?: string; error?: string }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const host = (await headers()).get("host");

  if (isVaultProductHost(host)) {
    const vaultNext = productLoginDestination(host, params.next, params.redirect);
    if (user) redirect(vaultNext);
    return <EsiPhoneAuth initialTab="signup" authNext={vaultNext} />;
  }

  const next = resolveLoginDestination(params.next, params.redirect, "/choose-plan");

  // II.I host or feed/deep-link next: one account door on /welcome (not choose-plan).
  if (
    isIi1ProductHost(host) ||
    isIi1AuthNext(params.next ?? params.redirect) ||
    isIi1AuthNext(next)
  ) {
    redirect(
      ii1WelcomeHref({
        tab: "signup",
        next: sanitizeIi1Next(params.next ?? params.redirect ?? "/explore"),
      }),
    );
  }

  if (user) {
    if (isDoudCampusPostAuthPath(next)) {
      redirect(next);
    }
    if (isWelcomeOnboardingNext(next)) {
      redirect(next);
    }
    try {
      await withSupabaseTimeout("signup.ensureProfile", ensureProfileForUser(user));
      const needsWelcome = await withSupabaseTimeout(
        "signup.onboarding",
        profileNeedsOnboarding(user.id),
      );
      // Signed-in visitors still pick a plan before welcome/dashboard.
      if (next === "/choose-plan" || next === "/welcome") {
        redirect("/choose-plan");
      }
      redirect(needsWelcome ? "/choose-plan" : next);
    } catch {
      redirect("/choose-plan");
    }
  }

  const rawNext = params.next ?? params.redirect;
  const safeNext =
    sanitizeLoginNext(rawNext) ??
    (isWelcomeOnboardingNext(rawNext) ? rawNext!.trim() : null) ??
    "/choose-plan";

  return (
    <div className="esi-auth-page">
      <div className="esi-auth__ambient" aria-hidden>
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--left" />
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--right" />
      </div>

      <LoginShell mode="signup">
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
          <LoginForm variant="signup" authNext={safeNext} />
        </Suspense>
        <p className="esi-auth__legal">
          We keep a record of Terms and Privacy acceptance when you create an account.
        </p>
        <p className="esi-auth__signin-link">
          Already on Esi? <Link href="/login">Sign in</Link>
        </p>
      </LoginShell>

      <EsiSiteFooter className="esi-auth__site-footer" variant="login" />
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoginShell } from "@/components/auth/LoginShell";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import {
  resolveLoginDestination,
  sanitizeLoginNext,
} from "@/lib/auth/login-next-cookie";
import { ensureProfileForUser, profileNeedsOnboarding } from "@/lib/db/profiles";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";

type SignupPageProps = {
  searchParams: Promise<{ next?: string; redirect?: string }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();

  const next = resolveLoginDestination(params.next, params.redirect, "/welcome");

  if (user) {
    try {
      await withSupabaseTimeout("signup.ensureProfile", ensureProfileForUser(user));
      const needsWelcome = await withSupabaseTimeout(
        "signup.onboarding",
        profileNeedsOnboarding(user.id),
      );
      redirect(needsWelcome ? "/welcome" : next === "/welcome" ? "/dashboard" : next);
    } catch {
      redirect(next === "/welcome" ? "/dashboard" : next);
    }
  }

  const safeNext = sanitizeLoginNext(params.next ?? params.redirect) ?? "/welcome";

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
          By continuing, you agree to our{" "}
          <Link href="/legal/terms">Terms</Link> and{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>.
        </p>
        <p className="esi-auth__signin-link">
          Already on Esi? <Link href="/login">Sign in</Link>
        </p>
      </LoginShell>

      <section className="esi-auth__pricing-band esi-auth__pricing-rise" aria-label="Plans and pricing">
        <LandingPricing isLoggedIn={false} variant="auth" />
      </section>

      <EsiSiteFooter className="esi-auth__site-footer" variant="login" />
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { ensureProfileForUser, profileNeedsOnboarding } from "@/lib/db/profiles";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import { isWelcomeOnboardingNext, MARKETING_FREE_SIGNUP_NEXT } from "@/lib/nav/marketing-signup";
import "@/app/auth.css";
import "@/app/become-a-doud.css";

/** Become a Doud: homepage header, short type, free account. No plan grid. */
export async function MarketingSignupPage() {
  const user = await getCurrentUser();
  const safeNext = sanitizeLoginNext(MARKETING_FREE_SIGNUP_NEXT) ?? MARKETING_FREE_SIGNUP_NEXT;

  if (user) {
    if (isWelcomeOnboardingNext(safeNext)) {
      redirect(safeNext);
    }
    try {
      await withSupabaseTimeout("marketing-signup.ensureProfile", ensureProfileForUser(user));
      const needsWelcome = await withSupabaseTimeout(
        "marketing-signup.onboarding",
        profileNeedsOnboarding(user.id),
      );
      redirect(needsWelcome ? safeNext : "/workspace");
    } catch {
      redirect(safeNext);
    }
  }

  return (
    <div className="esi-landing esi-landing--aba esi-become-doud min-h-screen">
      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>

      <main className="esi-become-doud__main">
        <p className="esi-become-doud__kicker">Doud</p>
        <h1 className="esi-become-doud__title">
          <span>Become</span>
          <span>
            a <em>Doud</em>.
          </span>
        </h1>
        <p className="esi-become-doud__define">/duːd/ · noun · someone who makes something possible.</p>

        <div className="esi-auth__card esi-become-doud__card">
          <h2 className="sr-only">Create your account</h2>
          <Suspense fallback={<p className="esi-become-doud__define">Loading</p>}>
            <LoginForm variant="signup" surface="marketing" authNext={safeNext} />
          </Suspense>
        </div>

        <p className="esi-become-doud__legal">
          We keep a record of Terms and Privacy acceptance when you create an account.
        </p>
        <p className="esi-become-doud__signin">
          Already on Esi? <Link href="/login">Sign in</Link>
        </p>
      </main>

      <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
    </div>
  );
}

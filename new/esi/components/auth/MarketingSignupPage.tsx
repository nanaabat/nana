import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoginShell } from "@/components/auth/LoginShell";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { getCurrentUser } from "@/lib/auth/session";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { ensureProfileForUser, profileNeedsOnboarding } from "@/lib/db/profiles";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import {
  isWelcomeOnboardingNext,
  MARKETING_FREE_SIGNUP_NEXT,
  TAKE_BACK_YOUR_TIME_LABEL,
} from "@/lib/nav/marketing-signup";

export type MarketingSignupVariant = "take-back-your-time" | "become-a-doud";

const COPY: Record<
  MarketingSignupVariant,
  { title: string; lede: string; cardTitle: string; cardLede: string }
> = {
  "take-back-your-time": {
    title: TAKE_BACK_YOUR_TIME_LABEL,
    lede: "Create a free Esi account. No credit card, no checkout.",
    cardTitle: "Create your account",
    cardLede: "Google or email. Pick your public name, then open your workspace.",
  },
  "become-a-doud": {
    title: "Become a Doud.",
    lede: "Sign up for a free account and start with Doud in your workflow. No billing step.",
    cardTitle: "Join as a Doud",
    cardLede: "Same free account door. No card required.",
  },
};

type Props = {
  variant: MarketingSignupVariant;
};

export async function MarketingSignupPage({ variant }: Props) {
  const user = await getCurrentUser();
  const copy = COPY[variant];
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
    <div className="esi-auth-page">
      <div className="esi-auth__ambient" aria-hidden>
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--left" />
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--right" />
      </div>

      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>

      <LoginShell mode="signup" marketing copy={copy}>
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
          <LoginForm variant="signup" surface="marketing" authNext={safeNext} />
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

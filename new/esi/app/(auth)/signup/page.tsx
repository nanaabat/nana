import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { LoginVisual } from "@/components/auth/LoginVisual";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { EsiTagline } from "@/components/brand/EsiTagline";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { getCurrentUser } from "@/lib/auth/session";
import {
  resolveLoginDestination,
  sanitizeLoginNext,
} from "@/lib/auth/login-next-cookie";
import { ensureProfileForUser, profileNeedsOnboarding } from "@/lib/db/profiles";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import "@/app/signup-chronicle.css";

type SignupPageProps = {
  searchParams: Promise<{ next?: string; redirect?: string }>;
};

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden className="esi-signup__check">
      <path
        d="M3.5 8.2 L6.4 11 L12.5 4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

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
    <div className="esi-signup-page">
      <div className="esi-signup__ambient" aria-hidden>
        <div className="esi-signup__glow esi-signup__glow--left" />
        <div className="esi-signup__glow esi-signup__glow--right" />
      </div>

      <header className="esi-signup__header">
        <EsiHomeLink className="esi-signup__logo">
          <EsiLogo />
        </EsiHomeLink>
        <nav className="esi-signup__nav" aria-label="Site">
          <Link href="/explore">Browse designers</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Sign in</Link>
        </nav>
      </header>

      <div className="esi-signup__grid">
        <section className="esi-signup__story">
          <p className="esi-signup__eyebrow">{FREE_SIGNUP.eyebrow}</p>
          <h1 className="esi-signup__title">{FREE_SIGNUP.title}</h1>
          <LandingAppleLead strong={FREE_SIGNUP.appleLead.strong} soft={FREE_SIGNUP.appleLead.soft} />
          <p className="esi-signup__lede">{FREE_SIGNUP.lede}</p>

          <div className="esi-signup__free-card" aria-label="Free plan includes">
            <p className="esi-signup__free-label">Free includes</p>
            <ul className="esi-signup__features">
              {FREE_SIGNUP.features.map((feature) => (
                <li key={feature}>
                  <CheckIcon />
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          <p className="esi-signup__chronicle-note">
            <EsiTagline /> — your public Chronicle starts here.
          </p>
        </section>

        <section className="esi-signup__panel">
          <div className="esi-signup__card">
            <h2 className="esi-signup__card-title">Create your account</h2>
            <p className="esi-signup__card-lede">{FREE_SIGNUP.ctaNote}</p>
            <Suspense
              fallback={
                <div className="esi-auth__skeleton" aria-hidden>
                  <div className="esi-auth__skeleton-line esi-auth__skeleton-line--btn" />
                </div>
              }
            >
              <LoginForm variant="signup" authNext={safeNext} />
            </Suspense>
            <p className="esi-signup__signin-link">
              Already on Esi? <Link href="/login">Sign in</Link>
            </p>
          </div>

          <div className="esi-signup__visual">
            <LoginVisual />
          </div>
        </section>
      </div>

      <EsiSiteFooter className="esi-signup__footer" variant="login" />
    </div>
  );
}

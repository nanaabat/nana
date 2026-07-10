import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { WelcomeOnboarding } from "@/components/auth/WelcomeOnboarding";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { getCurrentUser } from "@/lib/auth/session";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { ensureProfileForUser, profileRowFromUser } from "@/lib/db/profiles";
import "@/app/signup-chronicle.css";

type WelcomePageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function WelcomePage({ searchParams }: WelcomePageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) {
    redirect("/signup?next=/welcome");
  }

  const row = (await ensureProfileForUser(user)) ?? null;
  if (row?.onboarding_complete) {
    redirect(sanitizeLoginNext(params.next) ?? "/dashboard");
  }

  const seed = row ?? profileRowFromUser(user);

  return (
    <div className="esi-signup-page esi-signup-page--welcome">
      <div className="esi-signup__ambient" aria-hidden>
        <div className="esi-signup__glow esi-signup__glow--left" />
        <div className="esi-signup__glow esi-signup__glow--right" />
      </div>

      <header className="esi-signup__header">
        <EsiHomeLink className="esi-signup__logo">
          <EsiLogo />
        </EsiHomeLink>
      </header>

      <main className="esi-signup__welcome-main">
        <p className="esi-signup__eyebrow">{FREE_SIGNUP.eyebrow}</p>
        <h1 className="esi-signup__title">{FREE_SIGNUP.welcome.title}</h1>
        <LandingAppleLead
          strong="One handle."
          soft="Your public portfolio, discoverable on Esi: vaults and moments you choose to share."
        />
        <p className="esi-signup__lede">{FREE_SIGNUP.welcome.lede}</p>

        <div className="esi-signup__chronicle-rail" aria-hidden>
          {["SKETCH", "BUILD", "REFINE", "LAUNCH", "SHARE"].map((phase, i) => (
            <span key={phase} className={`esi-signup__chronicle-tick${i === 4 ? " is-now" : ""}`}>
              {phase}
            </span>
          ))}
        </div>

        <Suspense fallback={null}>
          <WelcomeOnboarding
            initialHandle={seed.handle}
            initialDisplayName={seed.display_name}
            initialTagline={seed.tagline}
            initialBio={seed.bio}
          />
        </Suspense>

        <p className="esi-signup__hint" style={{ marginTop: "1.25rem", textAlign: "center" }}>
          <Link href="/dashboard">Skip to dashboard</Link>
        </p>
      </main>
    </div>
  );
}

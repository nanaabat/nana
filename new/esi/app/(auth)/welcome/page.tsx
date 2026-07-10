import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { WelcomeOnboarding } from "@/components/auth/WelcomeOnboarding";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { getCurrentUser } from "@/lib/auth/session";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { ensureProfileForUser, profileRowFromUser } from "@/lib/db/profiles";
import "@/app/signup-chronicle.css";

type WelcomePageProps = {
  searchParams: Promise<{ next?: string; preview?: string }>;
};

const CHRONICLE_PHASES = ["SKETCH", "BUILD", "REFINE", "LAUNCH", "SHARE"] as const;

const PREVIEW_SEED = {
  handle: "aba-aprewa",
  display_name: "Aba Aprewa",
  tagline: "Live builds · real moments · public portfolio",
  bio: "Design time machine. Every save, every moment — vaults, commits, and the real work behind them.",
};

export default async function WelcomePage({ searchParams }: WelcomePageProps) {
  const params = await searchParams;
  const isPreview = process.env.NODE_ENV === "development" && params.preview === "1";

  let seed = PREVIEW_SEED;
  if (!isPreview) {
    const user = await getCurrentUser();
    if (!user) {
      redirect("/signup?next=/welcome");
    }

    const row = (await ensureProfileForUser(user)) ?? null;
    if (row?.onboarding_complete) {
      redirect(sanitizeLoginNext(params.next) ?? "/dashboard");
    }

    seed = row ?? profileRowFromUser(user);
  }

  return (
    <div className="esi-checkout-page esi-welcome-page">
      <section className="esi-checkout-split__summary" aria-label="Chronicle">
        <div className="esi-checkout-split__summary-inner">
          <div className="esi-checkout-split__topbar">
            <EsiHomeLink className="esi-checkout-split__mark">
              <EsiLogoMark size={20} />
            </EsiHomeLink>
          </div>

          <p className="esi-checkout-split__kicker">{FREE_SIGNUP.eyebrow}</p>

          <p className="esi-checkout-split__hero-total">
            <span className="esi-checkout-split__hero-amount esi-welcome-page__hook">
              {FREE_SIGNUP.welcome.title}
            </span>
          </p>

          <p className="esi-welcome-page__lead">
            <span className="esi-welcome-page__lead-strong">One handle.</span> Your public
            portfolio, discoverable on Esi: vaults and moments you choose to share.
          </p>

          <p className="esi-welcome-page__sub">{FREE_SIGNUP.welcome.lede}</p>

          <div className="esi-welcome-page__phases" aria-hidden>
            {CHRONICLE_PHASES.map((phase, i) => (
              <span
                key={phase}
                className={`esi-welcome-page__phase${i === 4 ? " is-now" : ""}`}
              >
                {phase}
              </span>
            ))}
          </div>

          <div className="esi-welcome-page__stage" aria-hidden>
            <div className="esi-welcome-page__frame esi-welcome-page__frame--back">
              <span className="esi-welcome-page__frame-label">VAULT</span>
              <span className="esi-welcome-page__frame-line" />
              <span className="esi-welcome-page__frame-line esi-welcome-page__frame-line--short" />
            </div>
            <div className="esi-welcome-page__frame esi-welcome-page__frame--mid">
              <span className="esi-welcome-page__frame-label">MOMENT</span>
              <span className="esi-welcome-page__frame-line" />
              <span className="esi-welcome-page__frame-line esi-welcome-page__frame-line--short" />
            </div>
            <div className="esi-welcome-page__frame esi-welcome-page__frame--front">
              <span className="esi-welcome-page__frame-label">@you</span>
              <span className="esi-welcome-page__frame-line" />
              <span className="esi-welcome-page__frame-line" />
              <span className="esi-welcome-page__frame-line esi-welcome-page__frame-line--short" />
            </div>
          </div>
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="Claim handle">
        <div className="esi-checkout-split__payment-inner">
          <p className="esi-checkout-split__section-label">Public profile</p>

          <Suspense fallback={null}>
            <WelcomeOnboarding
              initialHandle={seed.handle}
              initialDisplayName={seed.display_name}
              initialTagline={seed.tagline}
              initialBio={seed.bio}
            />
          </Suspense>

          <p className="esi-welcome-page__skip">
            <Link href="/dashboard">Skip to dashboard</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { WelcomeOnboarding } from "@/components/auth/WelcomeOnboarding";
import { Ii1MarkLogo } from "@/components/brand/Ii1MarkLogo";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { getCurrentUser } from "@/lib/auth/session";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import {
  allocateAvailableHandle,
  ensureProfileForUser,
  isProfileHandleAvailable,
  profileRowFromUser,
} from "@/lib/db/profiles";
import "@/app/signup-chronicle.css";

type WelcomePageProps = {
  searchParams: Promise<{ next?: string; preview?: string }>;
};

const PREVIEW_SEED = {
  handle: "aba-aprewa",
  display_name: "Aba Aprewa",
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

    if (row) {
      seed = { handle: row.handle, display_name: row.display_name };
    } else {
      const fallback = profileRowFromUser(user);
      seed = { handle: fallback.handle, display_name: fallback.display_name };
    }

    // Suggested email/meta handles may already belong to another account.
    if (!(await isProfileHandleAvailable(seed.handle, user.id))) {
      seed = {
        ...seed,
        handle: await allocateAvailableHandle(seed.handle, user.id),
      };
    }
  }

  return (
    <div className="esi-checkout-page esi-welcome-page">
      <section className="esi-checkout-split__summary" aria-label="II.I">
        <div className="esi-checkout-split__summary-inner">
          <div className="esi-checkout-split__topbar">
            <Link
              href="/explore"
              className="esi-checkout-split__mark esi-welcome-page__brand"
              aria-label="II.I feed"
            >
              <Ii1MarkLogo height={28} surface="on-dark" />
            </Link>
          </div>

          <p className="esi-checkout-split__kicker">{FREE_SIGNUP.welcome.eyebrow}</p>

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

          <div className="esi-welcome-page__stage" aria-hidden>
            <div className="esi-welcome-page__shot esi-welcome-page__shot--back">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/welcome/stage-3.png" alt="" />
            </div>
            <div className="esi-welcome-page__shot esi-welcome-page__shot--mid">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/welcome/stage-2.png" alt="" />
            </div>
            <div className="esi-welcome-page__shot esi-welcome-page__shot--front">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/welcome/stage-1.png" alt="" />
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

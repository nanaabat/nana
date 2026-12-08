import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { WelcomeOnboarding } from "@/components/auth/WelcomeOnboarding";
import { Ii1WelcomeAuth } from "@/components/auth/Ii1WelcomeAuth";
import { DoudWaitlistStatus } from "@/components/doud-waitlist/DoudWaitlistStatus";
import { DoudPublicShell } from "@/components/pricing/DoudPublicShell";
import { Ii1AnimatedMark } from "@/components/brand/Ii1AnimatedMark";
import { getCurrentUser } from "@/lib/auth/session";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { ensureDoudWaitlist } from "@/lib/doud-waitlist/membership";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { readRememberedIi1Handle } from "@/lib/auth/ii1-handle-cookie";
import { readReturningVisitor } from "@/lib/auth/auth-entry";
import {
  allocateAvailableHandle,
  ensureProfileForUser,
  isProfileHandleAvailable,
  profileRowFromUser,
} from "@/lib/db/profiles";
import "@/app/signup-chronicle.css";
import "@/app/got-you.css";

type WelcomePageProps = {
  searchParams: Promise<{ next?: string; preview?: string; tab?: string; error?: string }>;
};

const PREVIEW_SEED = {
  handle: "aba-aprewa",
  display_name: "Aba Aprewa",
};

export default async function WelcomePage({ searchParams }: WelcomePageProps) {
  const params = await searchParams;
  const isPreview = process.env.NODE_ENV === "development" && params.preview === "1";
  const rememberedHandle = isPreview ? null : await readRememberedIi1Handle();
  const returning = isPreview ? false : await readReturningVisitor();
  const tabParam = params.tab === "signin" || params.tab === "signup" ? params.tab : null;
  const initialTab =
    tabParam ??
    (params.error === "no_account"
      ? "signup"
      : params.error === "oauth_expired" || params.error === "auth"
        ? "signin"
        : rememberedHandle || returning
          ? "signin"
          : "signup");

  const user = isPreview ? null : await getCurrentUser();
  const authNext = sanitizeLoginNext(params.next) ?? "/explore";
  const host = (await headers()).get("host");

  if (!isPreview && isDoudServing(host)) {
    if (!user) redirect("/waitlist");
    const row = await ensureDoudWaitlist({ id: user.id, email: user.email ?? "" });
    return (
      <DoudPublicShell>
        <DoudWaitlistStatus
          row={
            row ?? {
              userId: user.id,
              email: user.email ?? "",
              status: "waitlisted",
              joinedAt: "",
              doudNumber: null,
            }
          }
        />
      </DoudPublicShell>
    );
  }

  if (!isPreview && user) {
    const row = (await ensureProfileForUser(user)) ?? null;
    if (row?.onboarding_complete) {
      redirect(sanitizeLoginNext(params.next) ?? "/explore");
    }

    let seed = row
      ? { handle: row.handle, display_name: row.display_name }
      : (() => {
          const fallback = profileRowFromUser(user);
          return { handle: fallback.handle, display_name: fallback.display_name };
        })();

    if (!(await isProfileHandleAvailable(seed.handle, user.id))) {
      seed = {
        ...seed,
        handle: await allocateAvailableHandle(seed.handle, user.id),
      };
    }

    return (
      <WelcomeChrome>
        <p className="esi-checkout-split__section-label">Public profile</p>
        <Suspense fallback={null}>
          <WelcomeOnboarding
            initialHandle={seed.handle}
            initialDisplayName={seed.display_name}
            defaultNext={authNext}
          />
        </Suspense>
      </WelcomeChrome>
    );
  }

  const previewSeed = isPreview ? PREVIEW_SEED : null;

  return (
    <WelcomeChrome>
      {previewSeed ? (
        <Suspense fallback={null}>
          <WelcomeOnboarding
            initialHandle={previewSeed.handle}
            initialDisplayName={previewSeed.display_name}
            defaultNext={authNext}
          />
        </Suspense>
      ) : (
        <Suspense fallback={null}>
          <Ii1WelcomeAuth
            rememberedHandle={rememberedHandle}
            returning={returning}
            initialTab={initialTab}
            authNext={authNext}
          />
        </Suspense>
      )}
    </WelcomeChrome>
  );
}

function WelcomeChrome({ children }: { children: ReactNode }) {
  return (
    <div className="esi-checkout-page esi-welcome-page">
      <section className="esi-checkout-split__summary" aria-label="II.I">
        <div className="esi-checkout-split__summary-inner">
          <Link
            href="/explore"
            className="esi-welcome-page__hero-mark"
            aria-label="II.I feed"
          >
            <Ii1AnimatedMark mode="hero" />
          </Link>
        </div>
      </section>

      <section className="esi-checkout-split__payment" aria-label="II.I account">
        <div className="esi-checkout-split__payment-inner">{children}</div>
      </section>
    </div>
  );
}

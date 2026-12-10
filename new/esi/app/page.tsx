import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { EsiWordmark } from "@/components/brand/EsiWordmark";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingSection } from "@/components/landing/LandingSection";
import { LandingUiMockup } from "@/components/landing/LandingUiMockup";
import { LandingTimeMachine } from "@/components/landing/LandingTimeMachine";
import { LandingHighlights } from "@/components/landing/LandingHighlights";
import { LandingCloserLook } from "@/components/landing/LandingCloserLook";
import { LandingScrollMachineRebuilt } from "@/components/landing/LandingScrollMachineRebuilt";
import { LandingFilm } from "@/components/landing/LandingFilm";
import { landing, supportedFiles } from "@/components/landing/landing-content";
import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";
import { DesktopDownloadTestSiteBanner } from "@/components/desktop/DesktopDownloadTestSiteBanner";
import { getCurrentUser } from "@/lib/auth/session";
import { automaticPathForCampusMember } from "@/lib/doud-campus/opening-session";
import { navUserPayloadFromUser } from "@/lib/auth/nav-user";
import { getEffectiveOOOEntitlements } from "@/lib/ooo/entitlements";
import { AbaLanding } from "@/components/landing-aba/AbaLanding";
import { isNanaAbaTurksonHost } from "@/lib/config/public-hosts";
import { esiOsPreviewOverride, isEsiOsHost } from "@/lib/esi-os/surface";
import { EsiOsPage } from "@/components/esi-os/EsiOsPage";
import { NanaAbaTurksonPage } from "@/components/nana-aba-turkson/NanaAbaTurksonPage";
import { NANA_PAGE_DESCRIPTION, NANA_PAGE_TITLE } from "@/content/nana-aba-turkson";
import { LandingThemeSync } from "@/components/landing/LandingThemeSync";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import {
  DEFAULT_SITE_DESCRIPTION,
  buildPageMetadata,
} from "@/lib/seo/site-metadata";
import { getServerLandingTheme } from "@/lib/theme/resolve-server-landing-theme";
import { hostFollowsOs } from "@/lib/theme/resolve-esi-theme";

const ESI_OS_DESCRIPTION =
  "The operating system for physical systems. Making the physical world programmable, intelligent and coordinated.";

export async function generateMetadata({
  searchParams,
}: LandingPageProps): Promise<Metadata> {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (isNanaAbaTurksonHost(host)) {
    return {
      title: { absolute: NANA_PAGE_TITLE },
      description: NANA_PAGE_DESCRIPTION,
      alternates: { canonical: "https://nanaabaturkson.com/" },
      openGraph: {
        type: "website",
        siteName: NANA_PAGE_TITLE,
        title: NANA_PAGE_TITLE,
        description: NANA_PAGE_DESCRIPTION,
        url: "https://nanaabaturkson.com/",
        images: [],
      },
      twitter: {
        card: "summary",
        title: NANA_PAGE_TITLE,
        description: NANA_PAGE_DESCRIPTION,
      },
    };
  }
  const params = await searchParams;
  if (isEsiOsHost(host) || esiOsPreviewOverride(host, params["esi-host"])) {
    return {
      title: { absolute: "Esi" },
      description: ESI_OS_DESCRIPTION,
      alternates: { canonical: "/" },
      openGraph: {
        type: "website",
        siteName: "Esi",
        title: "Esi",
        description: ESI_OS_DESCRIPTION,
        url: "/",
      },
      twitter: {
        card: "summary_large_image",
        title: "Esi",
        description: ESI_OS_DESCRIPTION,
      },
    };
  }
  const title = "Doud";
  return {
    ...buildPageMetadata({
      title,
      description: DEFAULT_SITE_DESCRIPTION,
      path: "/",
    }),
    title: { absolute: title },
  };
}

type LandingPageProps = {
  searchParams: Promise<{ "esi-theme"?: string; "esi-host"?: string }>;
};

/**
 * Landing "Hello, I." era.
 * - Apple-style hero: eyebrow (Esi · I) → script greeting → [ Begin ] → time machine.
 * - Time machine visual is the hook not a product screenshot.
 * - Pillars · how-it-works · workspace peek · desktop · closing.
 */
export default async function LandingPage({ searchParams }: LandingPageProps) {
  const h = await headers();
  const host = (h.get("host") ?? "").split(":")[0];
  if (isNanaAbaTurksonHost(host)) {
    return <NanaAbaTurksonPage />;
  }

  const params = await searchParams;

  /* esixvv.com and www.esixvv.com only. Other hosts, including the query on them, stay as they are. */
  if (isEsiOsHost(host) || esiOsPreviewOverride(host, params["esi-host"])) {
    if (isEsiOsHost(host)) {
      const sessionUser = await getCurrentUser();
      if (sessionUser) {
        redirect((await automaticPathForCampusMember(sessionUser.id)) ?? "/workspace");
      }
    }
    return <EsiOsPage />;
  }

  const serverTheme = await getServerLandingTheme(params["esi-theme"] ?? null);

  /* wedoudin.com, tryesi.com, esi-test, and the other follow hosts keep this landing. */
  if (hostFollowsOs(host)) {
    const sessionUser = await getCurrentUser();
    if (sessionUser) {
      redirect((await automaticPathForCampusMember(sessionUser.id)) ?? "/workspace");
    }
    return (
      <>
        <AbaLanding theme={serverTheme} chrome="doud" />
        <LandingThemeSync serverTheme={serverTheme} />
      </>
    );
  }

  const user = await getCurrentUser();
  const ooo = await getEffectiveOOOEntitlements(user?.id ?? null);
  const initialMe = user ? navUserPayloadFromUser(user, ooo) : null;
  const primaryCtaHref = initialMe ? "/workspace" : BEGIN_PATH;
  const primaryCtaLabel = initialMe ? landing.hero.ctaSignedIn : landing.hero.cta;

  const steps = [
    {
      label: "01",
      title: "Connect a vault",
      copy: "Create a vault, bind a sheet in Rhino (optional Link folder), or open it in the browser.",
    },
    {
      label: "02",
      title: "Keep designing",
      copy: "Moments and Seals land on that sheet inside the vault.",
    },
    {
      label: "03",
      title: "Travel anywhere",
      copy: "Restore, branch, or compare any version, anytime.",
    },
  ];

  const light = (
    <div className="esi-landing min-h-screen bg-[var(--esi-bg)]">
      <div className="esi-landing__ambient" aria-hidden>
        <div className="esi-landing__ambient-mesh" />
        <div className="esi-landing__ambient-grid" />
      </div>

      <div className="relative z-10">
        <header className="esi-landing__header sticky top-0 z-40 border-b border-[var(--esi-border)]/90 bg-[var(--esi-bg)]/85 px-6 py-5 backdrop-blur-md md:px-10">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6">
            <EsiHomeLink
              className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--esi-bg)]"
            >
              <EsiWordmark />
            </EsiHomeLink>
            <LandingHeader initialMe={initialMe} />
          </div>
        </header>

        {/* Hero "Hello, II.II." Fits the first viewport without scrolling. */}
        <section className="esi-landing__hero relative overflow-hidden px-6 md:px-10">
          <div className="esi-landing__hero-glow pointer-events-none absolute inset-0" aria-hidden />
          <div className="esi-landing__hero-motion relative mx-auto flex w-full max-w-5xl flex-col items-center text-center">
            <p className="esi-landing__brand">{landing.hero.brandLine}</p>

            <h1 className="esi-landing__hello mt-2 leading-[0.95] tracking-tight">
              <span className="esi-landing__hello-lead">{landing.hero.helloLead}</span>{" "}
              <span className="esi-landing__hello-mark">{landing.hero.helloVersion}</span>
              <span className="esi-landing__hello-dot" aria-hidden>.</span>
            </h1>

            {landing.meta.subtitle ? (
              <p className="mx-auto mt-2 max-w-md text-xs leading-snug text-[var(--esi-text-muted)] md:text-sm">
                {landing.meta.subtitle}
              </p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
              <Link href={primaryCtaHref} className="esi-landing__begin group">
                <span className="esi-landing__begin-bracket" aria-hidden>[</span>
                <span className="esi-landing__begin-label">{primaryCtaLabel}</span>
                <span className="esi-landing__begin-bracket" aria-hidden>]</span>
              </Link>
            </div>

            <div className="esi-landing__hero-machine mt-5">
              <LandingTimeMachine />
            </div>

            <p className="esi-landing__time-machine-hint esi-landing__doud-remembers mt-3">
              {landing.hero.remembers}
            </p>
          </div>
        </section>

        {/* Get the highlights carousel of 5 features */}
        <LandingHighlights />

        {/* "Look closer." click-driven feature explorer */}
        <LandingCloserLook />

        {/* OOO the memory infrastructure behind Esi. Pure typography beat. */}
        <section className="esi-landing__engine" id="ooo" aria-labelledby="engine-title">
          <div className="esi-landing__engine-inner">
            <p className="esi-landing__engine-eyebrow">OOO</p>
            <h2 id="engine-title" className="esi-landing__engine-headline">
              <span className="esi-landing__engine-line">The memory</span>{" "}
              <span className="esi-landing__engine-line">behind every memory.</span>
            </h2>
            <p className="esi-landing__engine-sub">
              OOO is the memory infrastructure under Esi. After every save,
              your past, present, and future are held side by side one
              continuous timeline you can travel any moment. Nothing you make
              is ever just gone.
            </p>
            <ul className="esi-landing__engine-tags" aria-hidden>
              <li><span className="esi-landing__engine-tag-dot" />Past</li>
              <li><span className="esi-landing__engine-tag-dot" />Present</li>
              <li><span className="esi-landing__engine-tag-dot" />Future</li>
            </ul>
          </div>
        </section>

        {/* "Scroll to travel." scroll-driven scrubby time machine */}
        <LandingScrollMachineRebuilt />

        {/* "Love at first version." cinematic 4-corner reveal */}
        <LandingFilm ctaHref={primaryCtaHref} ctaLabel={primaryCtaLabel} />

        {/* Track / Revisit / Evolve */}
        <LandingSection id="pillars" className="esi-landing__band-pop">
          <div className="mx-auto max-w-6xl">
            <h2 className="sr-only">How Esi works</h2>
            <div className="grid gap-12 sm:grid-cols-3 sm:gap-8">
              {landing.pillars.map((p, i) => {
                const [first, ...rest] = p.hint.split(". ");
                const second = rest.length ? `${rest.join(". ")}` : "";
                return (
                  <div key={p.title} className="esi-landing__lift">
                    <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)]">
                      {i === 0 ? (
                        <svg viewBox="0 0 24 24" className="h-5 w-5 text-[var(--esi-text)]" fill="none">
                          <line x1="4" y1="12" x2="20" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                          <circle cx="6" cy="12" r="1.6" fill="currentColor" />
                          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
                          <circle cx="18" cy="12" r="1.6" fill="currentColor" />
                        </svg>
                      ) : i === 1 ? (
                        <svg viewBox="0 0 24 24" className="h-5 w-5 text-[var(--esi-text)]" fill="none">
                          <path d="M5 12a7 7 0 1 0 2.1-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                          <path d="M3 5v4h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M12 8v5l3 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" className="h-5 w-5 text-[var(--esi-text)]" fill="none">
                          <path d="M7 17 17 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                          <path d="M9 7h8v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <p className="text-2xl font-semibold tracking-tight text-[var(--esi-text)]">{p.title}</p>
                    <p className="mt-2 text-sm leading-snug text-[var(--esi-text-muted)]">
                      {first}.
                      {second ? (
                        <>
                          <br />
                          {second.replace(/\.$/, "")}.
                        </>
                      ) : null}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </LandingSection>

        {/* How it works 3 steps */}
        <LandingSection id="how" className="esi-landing__band-pop">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 max-w-2xl">
              <p className="font-mono text-[0.65rem] uppercase tracking-[0.24em] text-[var(--esi-text-muted)]">
                How it works
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--esi-text)] md:text-4xl">
                Three steps. Then forget it&apos;s there.
              </h2>
            </div>
            <ol className="grid gap-px overflow-hidden rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-border)] sm:grid-cols-3">
              {steps.map((s) => (
                <li key={s.label} className="bg-[var(--esi-surface)] p-6 md:p-8">
                  <p className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-[var(--esi-text-muted)]">
                    {s.label}
                  </p>
                  <p className="mt-3 text-lg font-semibold text-[var(--esi-text)]">{s.title}</p>
                  <p className="mt-2 text-sm leading-snug text-[var(--esi-text-muted)]">{s.copy}</p>
                </li>
              ))}
            </ol>
          </div>
        </LandingSection>

        {/* Workspace peek actual product, after the concept lands */}
        <LandingSection id="workspace" className="esi-landing__band-pop">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 max-w-2xl">
              <p className="font-mono text-[0.65rem] uppercase tracking-[0.24em] text-[var(--esi-text-muted)]">
                Inside
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--esi-text)] md:text-4xl">
                One timeline. Every version of the work.
              </h2>
            </div>
            <LandingUiMockup />
          </div>
        </LandingSection>

        {/* Desktop */}
        <LandingSection id="desktop" className="esi-landing__band-pop">
          <div className="mx-auto max-w-6xl">
            <div className="grid gap-10 md:grid-cols-2 md:items-center">
              <div>
                <p className="font-mono text-[0.65rem] uppercase tracking-[0.24em] text-[var(--esi-text-muted)]">
                  Desktop
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--esi-text)] md:text-4xl">
                  {landing.desktop.title}
                </h2>
                <p className="mt-3 max-w-md text-sm text-[var(--esi-text-muted)] md:text-base">
                  {landing.desktop.line}
                </p>
              </div>
              <div className="w-full md:max-w-md md:justify-self-end">
                <div className="space-y-4">
                  <DesktopDownloadTestSiteBanner />
                  <DesktopDownloadCard />
                </div>
              </div>
            </div>
          </div>
        </LandingSection>

        {/* Formats compact, no boxes */}
        <LandingSection className="esi-landing__band-pop">
          <div className="mx-auto max-w-4xl text-center">
            <p className="font-mono text-[0.65rem] uppercase tracking-[0.24em] text-[var(--esi-text-muted)]">
              Works with the files you already make
            </p>
            <p className="mt-5 font-mono text-sm text-[var(--esi-text-muted)] md:text-base">
              {supportedFiles.join("  ·  ")}
            </p>
            <p className="mt-3 text-xs text-[var(--esi-text-muted)]">
              {landing.integrations.apps.join(" · ")}
            </p>
          </div>
        </LandingSection>

        {/* Closing */}
        <LandingSection className="esi-landing__band-pop">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="esi-landing__headline-line text-[clamp(2.25rem,6vw,3.5rem)] font-semibold leading-[1.05] tracking-tight">
              {landing.closing}
            </h2>
            <p className="mt-4 text-sm text-[var(--esi-text-muted)] md:text-base">
              Open a vault and start the clock your design, every step it took.
            </p>
            <Link href={primaryCtaHref} className="esi-landing__begin group mt-8 inline-flex">
              <span className="esi-landing__begin-bracket" aria-hidden>[</span>
              <span className="esi-landing__begin-label">{primaryCtaLabel}</span>
              <span className="esi-landing__begin-bracket" aria-hidden>]</span>
            </Link>
          </div>
        </LandingSection>

        <footer className="esi-landing__footer border-t border-[var(--esi-border)] px-6 py-10 text-center text-xs text-[var(--esi-text-muted)] md:px-10">
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <Link href="#workspace" className="transition-colors hover:text-[var(--esi-text)]">
              Timeline
            </Link>
            <span aria-hidden>·</span>
            <Link href="#pillars" className="transition-colors hover:text-[var(--esi-text)]">
              Flow
            </Link>
            <span aria-hidden>·</span>
            <Link href="#how" className="transition-colors hover:text-[var(--esi-text)]">
              How it works
            </Link>
            <span aria-hidden>·</span>
            <Link href="#desktop" className="transition-colors hover:text-[var(--esi-text)]">
              Desktop
            </Link>
            <span aria-hidden>·</span>
            <Link href="/legal" className="transition-colors hover:text-[var(--esi-text)]">
              Legal
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );

  return (
    <>
      <div className="esi-light-landing">{light}</div>
      <LandingThemeSync serverTheme={serverTheme} />
    </>
  );
}

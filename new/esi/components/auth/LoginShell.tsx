import Link from "next/link";
import { EsiTagline } from "@/components/brand/EsiTagline";
import { MarketingHeaderLogo } from "@/components/brand/MarketingHeaderLogo";
import { ESI_DESK } from "@/lib/copy/brand";
import { FREE_SIGNUP } from "@/lib/copy/free-signup";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";
import { buildBetaProgramPath } from "@/lib/pricing/beta-program";
import { LoginVisual } from "@/components/auth/LoginVisual";
import { landing } from "@/components/landing/landing-content";
import { TAKE_BACK_YOUR_TIME_LABEL, TAKE_BACK_YOUR_TIME_PATH } from "@/lib/nav/marketing-signup";

type MarketingSignupCopy = {
  title: string;
  lede: string;
  cardTitle: string;
  cardLede: string;
};

type LoginShellProps = {
  children: React.ReactNode;
  returning?: boolean;
  mode?: "login" | "signup";
  /** Marketing signup pages: no pricing nav or plan band hints. */
  marketing?: boolean;
  copy?: MarketingSignupCopy;
  /** Screen-reader account name. Other hosts stay Doud. */
  accountName?: string;
};

export function LoginShell({
  children,
  returning = false,
  mode = "login",
  marketing = false,
  copy,
  accountName = "Doud",
}: LoginShellProps) {
  const isSignup = mode === "signup";
  const navLink =
    "text-sm text-[var(--esi-text-muted)] transition-colors hover:text-[var(--esi-text)]";

  return (
    <div className={`esi-auth${isSignup ? " esi-auth--signup" : ""}${marketing ? " esi-auth--marketing" : ""}`}>
      {marketing ? null : (
      <header className="esi-auth__header">
        <div className="esi-landing__header-inner">
          <MarketingHeaderLogo className="esi-site-bar__logo esi-landing__logo-link" />
          <nav className="esi-auth__nav" aria-label="Site">
          <Link href="/pricing" className={navLink}>
            Pricing
          </Link>
          <Link href={buildBetaProgramPath()} className={`${navLink} esi-auth__nav-beta`}>
            Pro beta
          </Link>
          <Link href={isSignup ? "/pricing#faq" : "#faq"} className={navLink}>
            FAQ
          </Link>
          {isSignup ? (
            <Link href="/login" className={navLink}>
              Sign in
            </Link>
          ) : (
            <Link href="/signup" className={navLink}>
              Sign up
            </Link>
          )}
          <Link href={ESI_DESK_DOWNLOAD_HREF} className={navLink}>
            {ESI_DESK}
          </Link>
          <Link href="/" className={navLink}>
            Home
          </Link>
        </nav>
        </div>
      </header>
      )}

      <div className="esi-auth__grid">
        <div className="esi-auth__panel esi-auth__rise">
          <div className="esi-auth__stack">
            <div className="esi-auth__intro">
              {marketing ? null : <p className="esi-auth__brand">{landing.hero.brandLine}</p>}
              <h1 className="esi-auth__display">
                {marketing && copy
                  ? copy.title
                  : isSignup
                    ? FREE_SIGNUP.title
                    : returning
                      ? "Welcome back."
                      : "Every memory, finally yours."}
              </h1>
              <p className="esi-auth__lede">
                {marketing && copy ? copy.lede : <EsiTagline />}
              </p>
              <p className="esi-auth__sub">
                {marketing ? null : isSignup ? (
                  <>
                    {FREE_SIGNUP.lede} After signup you&apos;ll pick Free or Pro. Want details first?{" "}
                    <Link href={TAKE_BACK_YOUR_TIME_PATH} className="underline underline-offset-2">
                      {TAKE_BACK_YOUR_TIME_LABEL}
                    </Link>{" "}
                    or{" "}
                    <Link href={buildBetaProgramPath()} className="underline underline-offset-2">
                      join the Pro beta
                    </Link>
                    .
                  </>
                ) : returning ? (
                  <>We remember you. Continue with Google or email to open your Chronicle.</>
                ) : (
                  <>
                    New here?{" "}
                    <Link href="/signup" className="underline underline-offset-2">
                      Create a free account
                    </Link>{" "}
                    first. Returning? You&apos;re in the right place.
                  </>
                )}
              </p>
            </div>

            <div
              className="esi-auth__card"
              role="main"
              aria-labelledby={isSignup ? "esi-signup-heading" : "esi-login-heading"}
            >
              <h2 id={isSignup ? "esi-signup-heading" : "esi-login-heading"} className="sr-only">
                {isSignup
                  ? `Create your ${accountName} account`
                  : returning
                    ? `Welcome back to ${accountName}`
                    : `Log in to ${accountName}`}
              </h2>
              {isSignup ? (
                <div className="esi-auth__card-intro">
                  {marketing && copy ? (
                    <>
                      <h3 className="esi-auth__card-title">{copy.cardTitle}</h3>
                      <p className="esi-auth__card-lede">{copy.cardLede}</p>
                    </>
                  ) : (
                    <>
                      <p className="esi-auth__card-kicker">{FREE_SIGNUP.card.kicker}</p>
                      <h3 className="esi-auth__card-title">{FREE_SIGNUP.card.title}</h3>
                      <p className="esi-auth__card-lede">{FREE_SIGNUP.card.lede}</p>
                    </>
                  )}
                </div>
              ) : null}
              {children}
            </div>

            {marketing ? null : (
            <Link href={ESI_DESK_DOWNLOAD_HREF} className="esi-auth__desktop-link">
              <span className="esi-auth__desktop-icon" aria-hidden>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <rect x="2" y="3" width="12" height="9" rx="1" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M5 12.5h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
              </span>
              Download {ESI_DESK}
            </Link>
            )}

            {marketing ? null : (
            <Link href="/demo" className="esi-auth__desktop-link">
              See live preview: public profile &amp; time machine
            </Link>
            )}

            {marketing ? null : (
              <p className="esi-auth__scroll-hint-wrap">
                <Link href="#pricing" className="esi-auth__scroll-hint">
                  Plans &amp; FAQ below
                  <span className="esi-auth__scroll-hint-arrow" aria-hidden>
                    ↓
                  </span>
                </Link>
              </p>
            )}
          </div>
        </div>

        {marketing ? null : (
        <aside className="esi-auth__visual esi-auth__rise esi-auth__rise--delay" aria-hidden>
          <LoginVisual />
        </aside>
        )}
      </div>
    </div>
  );
}

import Link from "next/link";
import { EsiWordmark } from "@/components/brand/EsiWordmark";
import { LoginVisual } from "@/components/auth/LoginVisual";
import { landing } from "@/components/landing/landing-content";

type LoginShellProps = {
  children: React.ReactNode;
};

export function LoginShell({ children }: LoginShellProps) {
  const navLink =
    "text-sm text-[var(--esi-text-muted)] transition-colors hover:text-[var(--esi-text)]";

  return (
    <div className="esi-auth">
      <div className="esi-auth__ambient" aria-hidden>
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--left" />
        <div className="esi-auth__ambient-glow esi-auth__ambient-glow--right" />
      </div>

      <header className="esi-auth__header">
        <Link
          href="/"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--esi-bg)]"
        >
          <EsiWordmark />
        </Link>
        <nav className="esi-auth__nav" aria-label="Site">
          <Link href="#pricing" className={navLink}>
            Pricing
          </Link>
          <Link href="/#story-memory" className={navLink}>
            Flow
          </Link>
          <Link href="/#desktop" className={navLink}>
            Desktop
          </Link>
          <Link href="/" className={navLink}>
            Home
          </Link>
        </nav>
      </header>

      <div className="esi-auth__grid">
        <div className="esi-auth__panel esi-auth__rise">
          <div className="esi-auth__stack">
            <div className="esi-auth__intro">
              <p className="esi-auth__brand">{landing.hero.brandLine}</p>
              <h1 className="esi-auth__display">Every memory, finally yours.</h1>
              <p className="esi-auth__lede">{landing.meta.subtitle}</p>
              <p className="esi-auth__sub">
                Sign in or create an account — one timeline for every save, branch, and restore.
              </p>
            </div>

            <div className="esi-auth__card" role="main" aria-labelledby="esi-login-heading">
              <h2 id="esi-login-heading" className="sr-only">
                Sign in to Esi
              </h2>
              {children}
            </div>

            <Link href="/#desktop" className="esi-auth__desktop-link">
              <span className="esi-auth__desktop-icon" aria-hidden>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <rect x="2" y="3" width="12" height="9" rx="1" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M5 12.5h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
              </span>
              Download desktop app
            </Link>

            <footer className="esi-auth__footer">
              <div>
                <p className="esi-auth__powered">
                  Powered by <span className="esi-auth__aba">aba</span>
                </p>
                <Link href="#pricing" className="esi-auth__scroll-hint">
                  Explore plans
                  <span className="esi-auth__scroll-hint-arrow" aria-hidden>
                    ↓
                  </span>
                </Link>
              </div>
              <Link href="/" className="esi-auth__back">
                ← Back to home
              </Link>
            </footer>
          </div>
        </div>

        <aside className="esi-auth__visual esi-auth__rise esi-auth__rise--delay" aria-hidden>
          <LoginVisual />
        </aside>
      </div>
    </div>
  );
}

import Link from "next/link";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { landing } from "@/components/landing/landing-content";
import type { SiteFooterVariant } from "@/components/site/site-footer";
import { DOUDING_LABEL } from "@/lib/doud/doud-surface-nav";

type EsiSiteFooterProps = {
  className?: string;
  /** Call sites may still pass a variant. Every page renders this same footer. */
  variant?: SiteFooterVariant;
};

export function EsiSiteFooter({ className = "", variant = "login" }: EsiSiteFooterProps) {
  return (
    <footer
      className={`esi-site-footer${className ? ` ${className}` : ""}`}
      data-variant={variant}
    >
      <div className="esi-site-footer__inner">
        <div className="esi-site-footer__brand">
          <EsiHomeLink className="esi-site-footer__wordmark-link rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--esi-pop-bg)]">
            <span className="esi-site-footer__wordmark">
              <span>{landing.hero.brandLine.split(" ")[0]}</span>
              <span className="esi-site-footer__wordmark-version">
                {landing.hero.brandLine.split(" ").slice(1).join(" ")}
              </span>
            </span>
          </EsiHomeLink>

          <p className="esi-site-footer__eyebrow">{DOUDING_LABEL}</p>
          <p className="esi-site-footer__tagline">
            Your <span className="esi-signature-text">time</span> machine.
          </p>

          <Link href="/changelog" className="esi-site-footer__release-notes">
            Changelog &amp; release notes
            <span className="esi-site-footer__release-notes-arrow" aria-hidden>
              →
            </span>
          </Link>

          <nav className="esi-site-footer__social" aria-label="Esi on social">
            <a
              href="https://www.instagram.com/wedoudin"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram @wedoudin"
            >
              Instagram
            </a>
            <a
              href="https://x.com/wedoudin"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="X @wedoudin"
            >
              X
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}

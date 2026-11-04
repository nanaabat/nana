import Link from "next/link";
import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import { EsiTagline } from "@/components/brand/EsiTagline";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { landing } from "@/components/landing/landing-content";
import {
  esiSiteFooter,
  getEsiSiteFooterSections,
  type SiteFooterVariant,
} from "@/components/site/site-footer";
import { DOUDING_LABEL } from "@/lib/doud/doud-surface-nav";

type EsiSiteFooterProps = {
  className?: string;
  variant?: SiteFooterVariant;
};

export function EsiSiteFooter({ className = "", variant = "login" }: EsiSiteFooterProps) {
  const sections = getEsiSiteFooterSections(variant);
  const sectionClass =
    variant === "landing"
      ? "esi-site-footer__sections esi-site-footer__sections--marketing"
      : "esi-site-footer__sections";

  return (
    <footer className={`esi-site-footer${className ? ` ${className}` : ""}`}>
      <div className="esi-site-footer__inner">
        {variant === "landing" ? (
          <div className="esi-site-footer__brand">
            <p className="esi-site-footer__wordmark">ESI and II.I</p>
            <p className="esi-site-footer__tagline">Douding your time machine</p>
          </div>
        ) : (
          <div className="esi-site-footer__brand">
          <EsiHomeLink
            className="esi-site-footer__wordmark-link rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--esi-pop-bg)]"
          >
            <span className="esi-site-footer__wordmark">{landing.hero.brandLine}</span>
          </EsiHomeLink>

          <p className="esi-site-footer__eyebrow">{DOUDING_LABEL}</p>
          <p className="esi-site-footer__tagline">
            <EsiTagline />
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

          <p className="esi-site-footer__credit">
            <span className="esi-site-footer__credit-line">
              <span className="esi-site-footer__credit-by">powered by</span>{" "}
              <span className="esi-site-footer__credit-aba">{esiSiteFooter.poweredBy}</span>
            </span>
            <span className="esi-site-footer__credit-sep" aria-hidden>
              ·
            </span>
            <span className="esi-site-footer__credit-year">{esiSiteFooter.copyright}</span>
          </p>
        </div>
        )}

        <div className={sectionClass}>
          {sections.map((section) => (
            <div key={section.title} className="esi-site-footer__section">
              <h3 className="esi-site-footer__section-title">{section.title}</h3>
              <ul className="esi-site-footer__links">
                {section.links.map((link) => (
                  <li key={`${section.title}-${link.label}`}>
                    <DoudSurfaceLink href={link.href} className="esi-site-footer__link">
                      {link.label}
                    </DoudSurfaceLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {variant === "landing" ? (
          <p className="esi-site-footer__credit-year">{esiSiteFooter.marketingCopyright}</p>
        ) : null}
      </div>
    </footer>
  );
}

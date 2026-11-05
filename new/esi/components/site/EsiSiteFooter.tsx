import Link from "next/link";
import type { SiteFooterVariant } from "@/components/site/site-footer";
import { getEsiSiteFooterSections } from "@/components/site/site-footer";

type EsiSiteFooterProps = {
  className?: string;
  /** Call sites may still pass a variant. Every page renders this same footer. */
  variant?: SiteFooterVariant;
};

export function EsiSiteFooter({ className = "", variant = "landing" }: EsiSiteFooterProps) {
  const sections = getEsiSiteFooterSections("landing");

  return (
    <footer
      className={`esi-site-footer${className ? ` ${className}` : ""}`}
      data-variant={variant}
    >
      <div className="esi-site-footer__inner">
        <div className="esi-site-footer__sections esi-site-footer__sections--marketing">
          {sections.map((section) => (
            <nav key={section.title} className="esi-site-footer__section" aria-label={section.title}>
              <p className="esi-site-footer__section-title">{section.title}</p>
              <ul className="esi-site-footer__links">
                {section.links.map((link) => (
                  <li key={`${section.title}-${link.label}`}>
                    {link.href.startsWith("http") ? (
                      <a className="esi-site-footer__link" href={link.href} target="_blank" rel="noopener noreferrer">
                        {link.label}
                      </a>
                    ) : (
                      <Link className="esi-site-footer__link" href={link.href}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="esi-site-footer__credit">© 2026 Aba HQ, Inc.</p>
      </div>
    </footer>
  );
}

import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import {
  esiSiteFooter,
  getEsiSiteFooterSections,
  type SiteFooterVariant,
} from "@/components/site/site-footer";

type EsiSiteFooterProps = {
  className?: string;
  /** Call sites may still pass a variant. Every page renders this same footer. */
  variant?: SiteFooterVariant;
};

function isNewTabHref(href: string): boolean {
  return href.includes("instagram.com") || href.includes("x.com");
}

export function EsiSiteFooter({ className = "", variant = "login" }: EsiSiteFooterProps) {
  const sections = getEsiSiteFooterSections(variant);

  return (
    <footer className={`esi-site-footer${className ? ` ${className}` : ""}`}>
      <div className="esi-site-footer__inner">
        <div className="esi-site-footer__sections esi-site-footer__sections--marketing">
          {sections.map((section) => (
            <div key={section.title} className="esi-site-footer__section">
              <h3 className="esi-site-footer__section-title">{section.title}</h3>
              <ul className="esi-site-footer__links">
                {section.links.map((link) => (
                  <li key={`${section.title}-${link.label}`}>
                    {isNewTabHref(link.href) ? (
                      <a
                        href={link.href}
                        className="esi-site-footer__link"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <DoudSurfaceLink href={link.href} className="esi-site-footer__link">
                        {link.label}
                      </DoudSurfaceLink>
                    )}
                  </li>
                ))}
              </ul>
              {section.title === "Legal" ? (
                <p className="esi-site-footer__copyright">{esiSiteFooter.copyright}</p>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}

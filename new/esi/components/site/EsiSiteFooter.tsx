import { headers } from "next/headers";
import { DoudSurfaceLink } from "@/components/doud/DoudSurfaceLink";
import {
  esiSiteFooter,
  getEsiSiteFooterSections,
  type SiteFooterVariant,
} from "@/components/site/site-footer";
import { isDoudSurfaceExternalHref } from "@/lib/doud/doud-surface-nav";
import { isEsixvvHost, PHYSICAL_OS } from "@/lib/copy/physical-os";

type EsiSiteFooterProps = {
  className?: string;
  /** Call sites may still pass a variant. The lists follow the host. */
  variant?: SiteFooterVariant;
};

export async function EsiSiteFooter({ className = "", variant = "landing" }: EsiSiteFooterProps) {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  const sections = getEsiSiteFooterSections("landing", host);
  const copyright = isEsixvvHost(host) ? PHYSICAL_OS.copyright : esiSiteFooter.marketingCopyright;

  return (
    <footer
      className={`esi-site-footer${className ? ` ${className}` : ""}`}
      data-variant={variant}
    >
      <div className="esi-site-footer__inner esi-site-footer__inner--explore">
        <div className="esi-site-footer__sections esi-site-footer__sections--marketing">
          {sections.map((section) => (
            <div key={section.title} className="esi-site-footer__section">
              <h3 className="esi-site-footer__section-title">{section.title}</h3>
              <ul className="esi-site-footer__links">
                {section.links.map((link) => (
                  <li key={`${section.title}-${link.href}`}>
                    {isDoudSurfaceExternalHref(link.href) ? (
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
                <p className="esi-site-footer__copyright">{copyright}</p>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}

import Link from "next/link";
import {
  esiSiteFooter,
  getEsiSiteFooterTracks,
  type SiteFooterVariant,
} from "@/components/site/site-footer";

type EsiSiteFooterProps = {
  className?: string;
  variant?: SiteFooterVariant;
};

export function EsiSiteFooter({ className = "", variant = "login" }: EsiSiteFooterProps) {
  const tracks = getEsiSiteFooterTracks(variant);

  return (
    <footer className={`esi-site-footer${className ? ` ${className}` : ""}`}>
      <div className="esi-site-footer__inner">
        <div className="esi-site-footer__brand">
          <div className="esi-site-footer__brand-top">
            <Link
              href="/"
              className="esi-site-footer__wordmark-link rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c0d]"
            >
              <span className="esi-site-footer__logo">
                Esi
                <span className="esi-site-footer__logo-dot" aria-hidden />
              </span>
            </Link>
          </div>

          <div className="esi-site-footer__brand-bottom">
            <div className="esi-site-footer__mark" aria-label="Powered by aba">
              <span className="esi-site-footer__mark-line">Powered by</span>
              <span className="esi-site-footer__mark-aba">{esiSiteFooter.poweredBy}</span>
            </div>
            <p className="esi-site-footer__copyright">{esiSiteFooter.copyright}</p>
          </div>
        </div>

        <div className="esi-site-footer__tracks">
          {tracks.map((track, trackIndex) => (
            <div key={`track-${trackIndex}`} className="esi-site-footer__track">
              {track.sections.map((section) => (
                <div key={section.title} className="esi-site-footer__section">
                  <h3 className="esi-site-footer__section-title">{section.title}</h3>
                  <ul className="esi-site-footer__links">
                    {section.links.map((link) => (
                      <li key={`${section.title}-${link.label}`}>
                        <Link href={link.href} className="esi-site-footer__link">
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}

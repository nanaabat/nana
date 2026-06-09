import Link from "next/link";
import { EsiWordmark } from "@/components/brand/EsiWordmark";
import { esiSiteFooter } from "@/components/site/site-footer";

type EsiSiteFooterProps = {
  className?: string;
};

export function EsiSiteFooter({ className = "" }: EsiSiteFooterProps) {
  return (
    <footer className={`esi-site-footer${className ? ` ${className}` : ""}`}>
      <div className="esi-site-footer__inner">
        <div className="esi-site-footer__brand">
          <Link
            href="/"
            className="esi-site-footer__wordmark-link rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c0d]"
          >
            <EsiWordmark />
          </Link>

          <div className="esi-site-footer__powered" aria-label="Powered by aba">
            <span className="esi-site-footer__powered-line">Powered</span>
            <span className="esi-site-footer__powered-line">
              by <span className="esi-site-footer__aba">{esiSiteFooter.poweredBy}</span>
            </span>
          </div>

          <p className="esi-site-footer__copyright">{esiSiteFooter.copyright}</p>
        </div>

        <div className="esi-site-footer__columns">
          {esiSiteFooter.columns.map((column) => (
            <div key={column.title} className="esi-site-footer__column">
              <h3 className="esi-site-footer__column-title">{column.title}</h3>
              <ul className="esi-site-footer__links">
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    <Link href={link.href} className="esi-site-footer__link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}

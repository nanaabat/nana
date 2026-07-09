import type { ReactNode } from "react";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { productNavLinks } from "@/lib/nav/site-nav";

type Props = {
  children: ReactNode;
  /** Current product slug — highlights nav */
  activeSlug?: string;
};

export function ProductShell({ children, activeSlug }: Props) {
  return (
    <div className="esi-product-page-shell min-h-screen">
      <header className="esi-product-page-shell__header">
        <div className="esi-product-page-shell__header-inner">
          <EsiHomeLink className="esi-product-page-shell__logo" aria-label="Esi home">
            <EsiLogo />
          </EsiHomeLink>
          <nav className="esi-product-page-shell__nav" aria-label="Site">
            {productNavLinks.map((link) => {
              const slug = link.href.replace("/product/", "");
              const active = activeSlug === slug;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={active ? "is-active" : undefined}
                  aria-current={active ? "page" : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link href="/enterprise">Enterprise</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
      </header>
      <main className="esi-product-page-shell__main">{children}</main>
    </div>
  );
}

import Link from "next/link";
import { productPages } from "@/lib/product/product-pages";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";

const toc = [
  { id: "scope", label: "Public scope" },
  { id: "auth", label: "Auth" },
  { id: "product", label: "Product links" },
];

export function DocsApiOverviewPage() {
  return (
    <DocsArticle breadcrumb="API" title="API overview" toc={toc}>
      <p className="docs-lead">
        Esi APIs support signed-in product flows vaults, Studio, and desk. Public documentation stays at the product
        level; low-level engine registries are not published here.
      </p>

      <h2 id="scope">Public scope</h2>
      <p className="docs-prose">
        Use the web app and desk after sign-in. Integrators and enterprise partners who need authenticated API access or
        a technical review should contact{" "}
        <a href="mailto:support@esi.design" className="docs-inline-link">
          support@esi.design
        </a>
        . We do not publish internal module maps, bundle pins, or engine manifests on these docs pages.
      </p>

      <h2 id="auth">Auth</h2>
      <p className="docs-prose">
        Web and desk share the same account. Sign in on the site, then open Studio or desk vaults stay aligned with
        that session.
      </p>

      <h2 id="product">Product links</h2>
      <ul className="docs-pricing-ul">
        <li>
          <Link href="/docs/ooo/overview" className="docs-inline-link">
            How Esi remembers
          </Link>
        </li>
        <li>
          <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
            Models ({productPages.echo.name}, {productPages.orwrd.name}, {productPages.inum.name})
          </Link>
        </li>
        <li>
          <Link href="/docs/get-started/quickstart" className="docs-inline-link">
            Quickstart
          </Link>
        </li>
        <li>
          <Link href="/docs/help" className="docs-inline-link">
            Help
          </Link>
        </li>
      </ul>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

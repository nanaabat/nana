import Link from "next/link";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";

const toc = [
  { id: "ooo", label: "OOO APIs" },
  { id: "auth", label: "Auth" },
  { id: "product", label: "Product links" },
];

export function DocsApiOverviewPage() {
  return (
    <DocsArticle breadcrumb="API" title="API overview" toc={toc}>
      <p className="docs-lead">
        Public and session APIs for OOO memory and Esi vaults. Start with the engine manifest; use session after sign-in.
      </p>

      <h2 id="ooo">OOO APIs</h2>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Endpoint</th>
              <th>Auth</th>
              <th>Purpose</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <a href="/api/ooo/engine-manifest" className="docs-inline-link">
                  <code className="docs-model-spec-mono">GET /api/ooo/engine-manifest</code>
                </a>
              </td>
              <td>Public</td>
              <td>Module IDs, named bundles, vocabulary, positioning, release pulse</td>
            </tr>
            <tr>
              <td>
                <code className="docs-model-spec-mono">GET /api/ooo/session</code>
              </td>
              <td>Signed in</td>
              <td>OOO session for vault / Chronicle work (401 when signed out)</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="docs-prose">
        How modules and bundles fit together:{" "}
        <Link href="/docs/ooo/infrastructure" className="docs-inline-link">
          Model infrastructure
        </Link>
        .
      </p>

      <h2 id="auth">Auth</h2>
      <p className="docs-prose">
        Web and desk share the same account. Sign in on the site, then open Studio or desk — vaults and OOO session stay
        aligned. Production and test environments use different Supabase and OOO Core hosts; do not mix them.
      </p>

      <h2 id="product">Product links</h2>
      <ul className="docs-pricing-ul">
        <li>
          <Link href="/docs/ooo/overview" className="docs-inline-link">
            OOO overview
          </Link>
        </li>
        <li>
          <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
            Models (Echo, Orwrd, Tinum)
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

import Link from "next/link";
import { DocsArticle } from "./DocsArticle";

const toc = [
  { id: "models", label: "Models" },
  { id: "vaults-desktop", label: "Vaults & desk" },
  { id: "billing-plans", label: "Billing & plans" },
  { id: "contact", label: "Contact" },
];

export function DocsHelpPage() {
  return (
    <DocsArticle breadcrumb="Help" title="Help & support" toc={toc}>
      <p className="docs-lead">
        Quick answers for using Esi today: product models, vaults, desk, and billing. For deeper platform questions,
        email support — we keep implementation details off the public site.
      </p>

      <h2 id="models">Models</h2>
      <p className="docs-prose">
        <strong>Echo</strong> records Rhino history, <strong>Orwrd</strong> branches lineage, and <strong>Tinum</strong>{" "}
        scrubs the timeline. Start with{" "}
        <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
          Models
        </Link>{" "}
        or{" "}
        <Link href="/docs/ooo/overview" className="docs-inline-link">
          How Esi remembers
        </Link>
        .
      </p>

      <h2 id="vaults-desktop">Vaults &amp; desk</h2>
      <p className="docs-prose">
        <Link href="/docs/get-started/quickstart" className="docs-inline-link">
          Quickstart
        </Link>{" "}
        covers installing Esi desk (Windows), signing in, and first vault steps. Web vaults use the same account; desk
        adds local folder workflows.
      </p>

      <h2 id="billing-plans">Billing &amp; plans</h2>
      <p className="docs-prose">
        Subscription and limits are managed in the app under{" "}
        <Link href="/billing" className="docs-inline-link">
          Billing &amp; Plan
        </Link>
        . For larger teams, email us below.
      </p>

      <h2 id="contact">Contact</h2>
      <p className="docs-prose">
        Account, billing, enterprise, and partner technical review:{" "}
        <a href="mailto:support@esi.design" className="docs-inline-link">
          support@esi.design
        </a>
        .
      </p>
      <p className="docs-prose">
        Documentation hub:{" "}
        <Link href="/docs/get-started/welcome" className="docs-inline-link">
          Welcome
        </Link>
        .
      </p>
    </DocsArticle>
  );
}

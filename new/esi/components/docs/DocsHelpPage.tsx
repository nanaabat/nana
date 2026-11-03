import Link from "next/link";
import { ESI_DESK } from "@/lib/copy/brand";
import { productPages } from "@/lib/product/product-pages";
import { DOOD_NAME } from "@/lib/ooo/dood";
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
        Quick answers for Esi: product models, vaults, {ESI_DESK}, and billing. Implementation details stay off the public
        site email us for partner technical review.
      </p>

      <h2 id="models">Models</h2>
      <p className="docs-prose">
        <strong>{productPages.echo.name}</strong> (past → present),{" "}
        <strong>{productPages.orwrd.name}</strong> (present → future), and{" "}
        <strong>{productPages.inum.name}</strong> (multi-universe scrub) are product models on one Chronicle, not chat
        LLMs. See{" "}
        <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
          Models
        </Link>{" "}
        and{" "}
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
        covers sign-in, pairing a folder with {ESI_DESK}, committing with a lane, and scrubbing Chronicle in Studio.{" "}
        {DOOD_NAME} for Rhino:{" "}
        <Link href="/echo" className="docs-inline-link">
          /echo
        </Link>
        .
      </p>

      <h2 id="billing-plans">Billing &amp; plans</h2>
      <p className="docs-prose">
        Live prices and waitlists:{" "}
        <Link href="/pricing" className="docs-inline-link">
          Pricing
        </Link>
        . Manage your plan in{" "}
        <Link href="/billing" className="docs-inline-link">
          Billing &amp; Plan
        </Link>
        . Pro beta checkout requires an invite code.
      </p>

      <h2 id="contact">Contact</h2>
      <p className="docs-prose">
        Account, billing, enterprise, and partner review:{" "}
        <a href="mailto:support@esi.design" className="docs-inline-link">
          support@esi.design
        </a>
        .
      </p>
      <p className="docs-prose">
        <Link href="/docs/get-started/welcome" className="docs-inline-link">
          Documentation home
        </Link>{" "}
        ·{" "}
        <Link href="/changelog" className="docs-inline-link">
          Changelog
        </Link>
        .
      </p>
    </DocsArticle>
  );
}

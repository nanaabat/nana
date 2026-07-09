import Link from "next/link";
import { ESI_DESK } from "@/lib/copy/brand";
import { BETA_PRICE_USD } from "@/types/billing";
import { productPages } from "@/lib/product/product-pages";
import { DocsArticle } from "./DocsArticle";
import { DocsModelsPricingModelTable } from "./DocsModelsPricingModelTable";

const toc = [
  { id: "three-models", label: "Three models" },
  { id: "echo", label: "Echo" },
  { id: "orwrd", label: "Orwrd" },
  { id: "tinum", label: "Tinum" },
  { id: "platform", label: "Platform" },
  { id: "model-table", label: "At a glance" },
  { id: "plans", label: "Plans" },
  { id: "faq", label: "FAQ" },
];

export function DocsModelsPricingPage() {
  const echo = productPages.echo;
  const orwrd = productPages.orwrd;
  const tinum = productPages.tinum;

  return (
    <DocsArticle breadcrumb="Get Started" title="Models" toc={toc}>
      <p className="docs-lead">
        Esi is built around three product models — <strong>Echo</strong>, <strong>Orwrd</strong>, and{" "}
        <strong>Tinum</strong>. Together they record history, carry work forward, and move across surfaces on one
        Chronicle.
      </p>
      <p className="docs-prose">
        These are not chat LLMs. They name how vaults remember, branch, and restore design work. For live prices, see{" "}
        <Link href="/pricing" className="docs-inline-link">
          Pricing
        </Link>
        .
      </p>

      <h2 id="three-models">Three models</h2>
      <p className="docs-prose">
        Use <strong>Echo</strong> for past → present capture and lineage. Use <strong>Orwrd</strong> for present → future
        branching with suggestions. Use <strong>Tinum</strong> to scrub, compare, and restore across tools and surfaces.
      </p>

      <h2 id="echo">Echo</h2>
      <p className="docs-prose">
        {echo.subhead}{" "}
        <Link href="/docs/get-started/models-pricing/echo" className="docs-inline-link">
          Echo docs
        </Link>{" "}
        ·{" "}
        <Link href="/echo" className="docs-inline-link">
          Echo for Rhino
        </Link>{" "}
        ·{" "}
        <Link href="/product/echo" className="docs-inline-link">
          Product page
        </Link>
        .
      </p>

      <h2 id="orwrd">Orwrd</h2>
      <p className="docs-prose">
        {orwrd.subhead}{" "}
        <Link href="/docs/get-started/models-pricing/orwrd" className="docs-inline-link">
          Orwrd docs
        </Link>{" "}
        ·{" "}
        <Link href="/product/orwrd" className="docs-inline-link">
          Product page
        </Link>
        .
      </p>

      <h2 id="tinum">Tinum</h2>
      <p className="docs-prose">
        {tinum.subhead}{" "}
        <Link href="/docs/get-started/models-pricing/tinum" className="docs-inline-link">
          Tinum docs
        </Link>{" "}
        ·{" "}
        <Link href="/product/tinum" className="docs-inline-link">
          Product page
        </Link>
        .
      </p>

      <h2 id="platform">Platform</h2>
      <p className="docs-prose">
        All three share Esi&apos;s design-memory platform — vault timeline, folder pairing, file memory, time machine,
        branch &amp; merge, and export &amp; restore. Public docs stay at the product level. See{" "}
        <Link href="/docs/ooo/infrastructure" className="docs-inline-link">
          Platform
        </Link>{" "}
        and{" "}
        <Link href="/docs/ooo/vocabulary" className="docs-inline-link">
          Glossary
        </Link>
        .
      </p>

      <h2 id="model-table">At a glance</h2>
      <DocsModelsPricingModelTable />

      <h2 id="plans">Plans</h2>
      <p className="docs-prose">
        From the live pricing page. Only <strong>Pro</strong> has checkout during beta (invite code required). Other
        paid tiers are waitlist.
      </p>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Price</th>
              <th>Status</th>
              <th>Includes</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Free</td>
              <td>$0</td>
              <td>Available</td>
              <td>Public profile, explore, messaging</td>
            </tr>
            <tr>
              <td>Pro</td>
              <td>${BETA_PRICE_USD}/mo</td>
              <td>Beta checkout</td>
              <td>
                Web timeline, {ESI_DESK}, Echo for Rhino, restore, branch / compare / merge
              </td>
            </tr>
            <tr>
              <td>Pro+</td>
              <td>$33.33/mo</td>
              <td>Coming soon</td>
              <td>Higher limits, priority sync — waitlist</td>
            </tr>
            <tr>
              <td>Plus</td>
              <td>$44.44/mo</td>
              <td>Coming soon</td>
              <td>Expanded collaboration — waitlist</td>
            </tr>
            <tr>
              <td>Teams</td>
              <td>From $40/user</td>
              <td>Coming soon</td>
              <td>Shared vaults, roles — waitlist</td>
            </tr>
            <tr>
              <td>Enterprise</td>
              <td>Custom</td>
              <td>Contact</td>
              <td>
                <Link href="/enterprise" className="docs-inline-link">
                  Enterprise
                </Link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="docs-prose">
        Full detail:{" "}
        <Link href="/pricing" className="docs-inline-link">
          Pricing
        </Link>{" "}
        · manage plan in{" "}
        <Link href="/billing" className="docs-inline-link">
          Billing
        </Link>
        .
      </p>

      <h2 id="faq">FAQ</h2>
      <div className="docs-pricing-faq">
        <details className="docs-quickstart-details">
          <summary>Are Echo / Orwrd / Tinum AI chat models?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            No. They are Esi product models for vault memory, lineage, and multi-universe movement on the Chronicle.
          </p>
        </details>
        <details className="docs-quickstart-details">
          <summary>Do I need all three?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            Most studios start with Echo + Tinum (capture and scrub). Add Orwrd when you need inherit, suggestions,
            rejoin, and licensed forks.
          </p>
        </details>
        <details className="docs-quickstart-details">
          <summary>Where do I manage billing?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            In the app under{" "}
            <Link href="/billing" className="docs-inline-link">
              Billing &amp; Plan
            </Link>
            . Pro beta requires an invite code at checkout.
          </p>
        </details>
      </div>
    </DocsArticle>
  );
}

import Link from "next/link";
import { GOS_CORE_MONTHLY_USD } from "@/lib/constants/gos";
import { BETA_PRICE_USD } from "@/types/billing";
import { productPages } from "@/lib/product/product-pages";
import { DocsArticle } from "./DocsArticle";
import { DocsModelsPricingModelTable } from "./DocsModelsPricingModelTable";

const toc = [
  { id: "three-models", label: "Product models" },
  { id: "echo", label: productPages.echo.name },
  { id: "orwrd", label: productPages.orwrd.name },
  { id: "inum", label: productPages.inum.name },
  { id: "mist", label: productPages.mist.name },
  { id: "platform", label: "Platform" },
  { id: "model-table", label: "At a glance" },
  { id: "plans", label: "Plans" },
  { id: "faq", label: "FAQ" },
];

export function DocsModelsPricingPage() {
  const echo = productPages.echo;
  const orwrd = productPages.orwrd;
  const inum = productPages.inum;
  const mist = productPages.mist;

  return (
    <DocsArticle breadcrumb="Get Started" title="Models" toc={toc}>
      <p className="docs-lead">
        Doud models inside OOO: <strong>{echo.name}</strong>, <strong>{orwrd.name}</strong>,{" "}
        <strong>{inum.name}</strong>, and <strong>{mist.name}</strong>. Past to present, present to future, CAD
        multiverse, and collaboration on one Chronicle.
      </p>
      <p className="docs-prose">
        These are not chat LLMs. They name how vaults remember, branch, move CAD files, and collaborate. For live prices,
        see{" "}
        <Link href="/pricing" className="docs-inline-link">
          Pricing
        </Link>
        .
      </p>

      <h2 id="three-models">Product models</h2>
      <p className="docs-prose">
        Use <strong>{echo.name}</strong> for past to present capture. Use <strong>{orwrd.name}</strong> for present to
        future with suggestions. Use <strong>{inum.name}</strong> for CAD multiverse without manual export. Use{" "}
        <strong>{mist.name}</strong> for collaboration on the same file.
      </p>

      <h2 id="echo">{echo.name}</h2>
      <p className="docs-prose">
        {echo.subhead}{" "}
        <Link href="/docs/get-started/models-pricing/echo" className="docs-inline-link">
          {echo.name} docs
        </Link>{" "}
        ·{" "}
        <Link href="/echo" className="docs-inline-link">
          Doud for Rhino
        </Link>{" "}
        ·{" "}
        <Link href="/product/echo" className="docs-inline-link">
          Product page
        </Link>
        .
      </p>

      <h2 id="orwrd">{orwrd.name}</h2>
      <p className="docs-prose">
        {orwrd.subhead}{" "}
        <Link href="/docs/get-started/models-pricing/orwrd" className="docs-inline-link">
          {orwrd.name} docs
        </Link>{" "}
        ·{" "}
        <Link href="/product/orwrd" className="docs-inline-link">
          Product page
        </Link>
        .
      </p>

      <h2 id="inum">{inum.name}</h2>
      <p className="docs-prose">
        {inum.subhead}{" "}
        <Link href="/docs/get-started/models-pricing/inum" className="docs-inline-link">
          {inum.name} docs
        </Link>{" "}
        ·{" "}
        <Link href="/product/inum" className="docs-inline-link">
          Product page
        </Link>
        .
      </p>

      <h2 id="mist">{mist.name}</h2>
      <p className="docs-prose">
        {mist.subhead}{" "}
        <Link href="/product/mist" className="docs-inline-link">
          Product page
        </Link>
        .
      </p>

      <h2 id="platform">Platform</h2>
      <p className="docs-prose">
        All three share Esi&apos;s design-memory platform: vault timeline, folder pairing, file memory, time machine,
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
        From the live pricing page. Individual Pro is open checkout; Pro Beta / Pro+ / Plus need an invite.
        Teams Core, Beta Core, and Premium need an invite (or waitlist). Enterprise Core contacts sales;
        Custom is waitlist.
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
              <td>Free Plan</td>
              <td>$0</td>
              <td>Available</td>
              <td>Account, /explore, II.I photo/video posts</td>
            </tr>
            <tr>
              <td>Individual GOS</td>
              <td>${GOS_CORE_MONTHLY_USD}/mo</td>
              <td>Get started</td>
              <td>GOS Seal, store, restore. No invite code</td>
            </tr>
            <tr>
              <td>Beta Test</td>
              <td>${BETA_PRICE_USD}/mo</td>
              <td>Public checkout</td>
              <td>GOS included, private vaults, timeline. No invite code</td>
            </tr>
            <tr>
              <td>Pro / Pro+ / Plus</td>
              <td>From $30/mo</td>
              <td>Coming soon</td>
              <td>More private vaults and collaboration. Waitlist</td>
            </tr>
            <tr>
              <td>Teams Core</td>
              <td>$39.99/user/mo</td>
              <td>Invite or waitlist</td>
              <td>
                {echo.name} + {mist.name}, studio collab and private vaults
              </td>
            </tr>
            <tr>
              <td>Teams Beta Core</td>
              <td>$49.99/user/mo</td>
              <td>Invite or waitlist</td>
              <td>Full model set for studio teams</td>
            </tr>
            <tr>
              <td>Teams Premium</td>
              <td>$89.99/user/mo</td>
              <td>Invite or waitlist</td>
              <td>Full models + admin / SSO (planned)</td>
            </tr>
            <tr>
              <td>Teams Standard</td>
              <td>-</td>
              <td>Coming soon</td>
              <td>Higher studio tier. Waitlist</td>
            </tr>
            <tr>
              <td>Enterprise Core</td>
              <td>Custom</td>
              <td>Get started</td>
              <td>
                GOS for enterprises.{" "}
                <Link href="/contact-sales" className="docs-inline-link">
                  Contact sales
                </Link>
              </td>
            </tr>
            <tr>
              <td>Enterprise Custom</td>
              <td>Custom</td>
              <td>Coming soon</td>
              <td>Other enterprise products. Waitlist</td>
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
          <summary>
            Are {echo.name} / {orwrd.name} / {inum.name} AI chat models?
          </summary>
          <p className="docs-prose docs-quickstart-details-body">
            No. They are Esi product models for vault memory, lineage, and multi-universe movement on the Chronicle.
          </p>
        </details>
        <details className="docs-quickstart-details">
          <summary>Do I need all three?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            Most studios start with {echo.name} + {inum.name} (capture and scrub). Add {orwrd.name} when you need
            inherit, suggestions, rejoin, and licensed forks.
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

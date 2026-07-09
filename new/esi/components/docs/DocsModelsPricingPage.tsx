import Link from "next/link";
import { DocsArticle } from "./DocsArticle";
import { DocsModelsPricingModelTable } from "./DocsModelsPricingModelTable";

const toc = [
  { id: "three-models", label: "Three models" },
  { id: "echo", label: "Echo" },
  { id: "orwrd", label: "Orwrd" },
  { id: "tinum", label: "Tinum" },
  { id: "infrastructure", label: "Infrastructure" },
  { id: "model-table", label: "At a glance" },
  { id: "plans", label: "Plans" },
  { id: "faq", label: "FAQ" },
];

export function DocsModelsPricingPage() {
  return (
    <DocsArticle breadcrumb="Get Started" title="Models" toc={toc}>
      <p className="docs-lead">
        Esi is built around three product models — <strong>Echo</strong>, <strong>Orwrd</strong>, and{" "}
        <strong>Tinum</strong>. Together they record Rhino history, branch design lineage, and scrub the Chronicle like a
        time machine.
      </p>
      <p className="docs-prose">
        These are not chat LLMs. They name how vaults remember, branch, and restore design work. For account limits, see{" "}
        <Link href="/billing" className="docs-inline-link">
          Billing &amp; Plan
        </Link>
        .
      </p>

      <h2 id="three-models">Three models</h2>
      <p className="docs-prose">
        Use Echo when you model in Rhino. Use Orwrd when you need to branch and rejoin. Use Tinum when you scrub, compare,
        or restore on the dial.
      </p>

      <h2 id="echo">Echo</h2>
      <p className="docs-prose">
        Echo records moment-by-moment model history while you work in Rhino — then opens the same timeline on the web.
        Install once, run OooConnect on a saved .3dm, and every save lands on your Chronicle.{" "}
        <Link href="/docs/get-started/models-pricing/echo" className="docs-inline-link">
          Echo docs
        </Link>{" "}
        ·{" "}
        <Link href="/echo" className="docs-inline-link">
          Set up Echo
        </Link>
        .
      </p>

      <h2 id="orwrd">Orwrd</h2>
      <p className="docs-prose">
        Orwrd lets you branch without starting over. Inherit geometry and intent from any save, peel off to explore, rejoin
        the trunk — or fork with license and attribution.{" "}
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
        Tinum is the time machine: every save on the Chronicle. Scrub backward, commit forward, restore without losing
        direction — across Studio, desk, and Echo feeds.{" "}
        <Link href="/docs/get-started/models-pricing/tinum" className="docs-inline-link">
          Tinum docs
        </Link>{" "}
        ·{" "}
        <Link href="/product/tinum" className="docs-inline-link">
          Product page
        </Link>
        .
      </p>

      <h2 id="infrastructure">Infrastructure</h2>
      <p className="docs-prose">
        All three models run on <strong>OOO</strong> — commits, maps, files, pointers, merge, and export. Named bundles
        (e.g. <code className="docs-model-spec-mono">OOO-ECHO-r1</code>) pin module stacks. Read the{" "}
        <Link href="/docs/ooo/infrastructure" className="docs-inline-link">
          model infrastructure
        </Link>{" "}
        guide,{" "}
        <Link href="/docs/ooo/vocabulary" className="docs-inline-link">
          vocabulary
        </Link>
        , or the live{" "}
        <a href="/api/ooo/engine-manifest" className="docs-inline-link">
          engine manifest
        </a>
        .
      </p>

      <h2 id="model-table">At a glance</h2>
      <DocsModelsPricingModelTable />

      <h2 id="plans">Plans</h2>
      <p className="docs-prose">
        Illustrative plans for individuals and small teams. Final numbers appear at checkout and in Billing.
      </p>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Price</th>
              <th>Models</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Pro</td>
              <td>$20/mo</td>
              <td>Echo, Orwrd, Tinum — standard vault limits</td>
            </tr>
            <tr>
              <td>Pro Plus</td>
              <td>$60/mo</td>
              <td>Higher vault and sync allowances</td>
            </tr>
            <tr>
              <td>Ultra</td>
              <td>$200/mo</td>
              <td>Studio-scale vaults and priority support</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="faq">FAQ</h2>
      <div className="docs-pricing-faq">
        <details className="docs-quickstart-details">
          <summary>Are Echo / Orwrd / Tinum AI chat models?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            No. They are Esi product models for vault memory, lineage, and the time-machine dial. Chat assistants, if
            enabled in your workspace, are separate.
          </p>
        </details>
        <details className="docs-quickstart-details">
          <summary>Do I need all three?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            Most studios start with Echo + Tinum (record in Rhino, scrub in Studio). Add Orwrd when the team needs
            branches, rejoins, and licensed forks.
          </p>
        </details>
        <details className="docs-quickstart-details">
          <summary>Where do I manage billing?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            In the app under{" "}
            <Link href="/billing" className="docs-inline-link">
              Billing &amp; Plan
            </Link>
            .
          </p>
        </details>
      </div>
    </DocsArticle>
  );
}

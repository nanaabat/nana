import Link from "next/link";
import { DocsArticle } from "./DocsArticle";
import { DocsModelsPricingModelTable } from "./DocsModelsPricingModelTable";

const toc = [
  { id: "usage-pools", label: "Usage pools" },
  { id: "auto-pricing", label: "Auto pricing" },
  { id: "composer-pricing", label: "Composer pricing" },
  { id: "api-pool", label: "API pool" },
  { id: "model-pricing", label: "Model pricing" },
  { id: "premium-routing", label: "Premium routing" },
  { id: "plans", label: "Plans" },
  { id: "usage-need", label: "How much usage?" },
  { id: "usage-limit", label: "At your limit" },
  { id: "teams", label: "Teams" },
  { id: "max-mode", label: "Max Mode" },
  { id: "faq", label: "FAQ" },
];

export function DocsModelsPricingPage() {
  return (
    <DocsArticle breadcrumb="Get Started" title="Models & Pricing" toc={toc}>
      <p className="docs-lead">
        Esi routes requests to frontier models through a unified billing layer. Usage is drawn from plan allowances and
        optional on-demand pools; exact rates depend on the model and whether you use chat, composer, or API-style calls.
      </p>
      <p className="docs-prose">
        <strong>OOO vault models</strong> (Moment, Echo, Trace, Snapshot, Chronicle) are <strong>not</strong> the same as
        the LLMs in the tables below — they name engine presets for checkpoints and lanes. See{" "}
        <Link href="/docs/help" className="docs-inline-link">
          Help &amp; support → OOO vault models
        </Link>{" "}
        and <code className="docs-model-spec-mono">GET /api/ooo/engine-manifest</code>.
      </p>

      <h2 id="usage-pools">Usage pools</h2>
      <p className="docs-prose">
        Most workspaces have two conceptual pools: <strong>Auto + Composer</strong> (interactive agent and editor flows)
        and <strong>API</strong> (programmatic access and integrations). Allowances reset on your billing cycle unless
        noted otherwise.
      </p>
      <ul className="docs-pricing-ul">
        <li>
          <strong>Auto + Composer pool</strong> — covers agent turns in the desktop and web UI, including tool calls and
          inline edits.
        </li>
        <li>
          <strong>API pool</strong> — metered separately for keys used from automation, CI, or partner integrations.
        </li>
      </ul>

      <h2 id="auto-pricing">Auto pricing</h2>
      <p className="docs-prose">Representative token pricing for the Auto surface (USD per 1M tokens).</p>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Token type</th>
              <th>Price per 1M tokens</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Input + cache write</td>
              <td>$1.25</td>
            </tr>
            <tr>
              <td>Cache read</td>
              <td>$0.10</td>
            </tr>
            <tr>
              <td>Output</td>
              <td>$6.00</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="composer-pricing">Composer pricing</h2>
      <p className="docs-prose">Composer sessions that span multiple files bill at the composer rate for that model tier.</p>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Token type</th>
              <th>Price per 1M tokens</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Input</td>
              <td>$2.50</td>
            </tr>
            <tr>
              <td>Output</td>
              <td>$10.00</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="api-pool">API pool</h2>
      <p className="docs-prose">
        API calls authenticate with workspace-scoped keys. Overage beyond included API credits is billed at the model
        table below.
      </p>

      <h2 id="model-pricing">Model pricing</h2>
      <DocsModelsPricingModelTable />

      <h2 id="premium-routing">Premium routing</h2>
      <p className="docs-prose">
        Some regions and compliance modes require premium routing (dedicated capacity or data residency). When enabled,
        a small per-request surcharge may apply in addition to token usage. Contact{" "}
        <a href="mailto:support@esi.design" className="docs-inline-link">
          support
        </a>{" "}
        for enterprise routing options.
      </p>

      <h2 id="plans">Plans</h2>
      <p className="docs-prose">Illustrative plans for individuals and small teams. Final numbers appear at checkout.</p>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Price</th>
              <th>API usage included</th>
              <th>Auto + Composer</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Pro</td>
              <td>$20/mo</td>
              <td>$20</td>
              <td>Generous included usage</td>
            </tr>
            <tr>
              <td>Pro Plus</td>
              <td>$60/mo</td>
              <td>$70</td>
              <td>Generous included usage</td>
            </tr>
            <tr>
              <td>Ultra</td>
              <td>$200/mo</td>
              <td>$400</td>
              <td>Generous included usage</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 id="usage-need">How much usage do I need?</h3>
      <ul className="docs-pricing-ul">
        <li>
          <strong>Light chat</strong> — occasional questions: starter plans are usually enough.
        </li>
        <li>
          <strong>Daily agent work</strong> — expect composer and tool calls to dominate; consider Pro Plus or higher.
        </li>
        <li>
          <strong>Automation / CI</strong> — budget API pool separately; watch key rotation and rate limits.
        </li>
      </ul>

      <h3 id="usage-limit">What happens when I reach my limit?</h3>
      <ul className="docs-pricing-ul">
        <li>Add on-demand usage from billing settings.</li>
        <li>Upgrade your plan for higher included credits.</li>
        <li>Reduce Max Mode or long-context sessions when you need to stay within quota.</li>
      </ul>

      <h2 id="teams">Teams</h2>
      <p className="docs-prose">
        <strong>Teams</strong> ($40/user/mo, example) adds shared vault policies, SSO, and admin reporting.{" "}
        <strong>Enterprise</strong> offers custom contracts, private deployment options, and priority support — talk to
        sales from your organization settings.
      </p>

      <h2 id="max-mode">Max Mode</h2>
      <p className="docs-prose">
        Max Mode extends context windows and enables higher-quality reasoning for supported models. It consumes
        allowances faster; see the in-app meter before enabling long sessions.
      </p>

      <h2 id="faq">FAQ</h2>
      <div className="docs-pricing-faq">
        <details className="docs-quickstart-details">
          <summary>Where are models hosted?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            Providers run inference in their own regions. Esi does not store prompts on disk beyond what your workspace
            retention policy allows.
          </p>
        </details>
        <details className="docs-quickstart-details">
          <summary>Can I bring my own API keys?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            Team and enterprise tiers can BYOK for select providers. See the integrations page in Settings.
          </p>
        </details>
        <details className="docs-quickstart-details">
          <summary>Do prices include tax?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            Listed prices are exclusive of VAT/GST unless stated at checkout for your jurisdiction.
          </p>
        </details>
        <details className="docs-quickstart-details">
          <summary>Where can I see a full invoice?</summary>
          <p className="docs-prose docs-quickstart-details-body">
            Open <Link href="/billing">Billing</Link> in the web app for CSV exports and line items.
          </p>
        </details>
      </div>
    </DocsArticle>
  );
}

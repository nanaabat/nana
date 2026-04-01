import Link from "next/link";
import { DocsArticle } from "./DocsArticle";

const toc = [
  { id: "ooo-models", label: "OOO vault models" },
  { id: "ai-assistants", label: "AI assistants" },
  { id: "vaults-desktop", label: "Vaults & desktop" },
  { id: "billing-plans", label: "Billing & plans" },
  { id: "contact", label: "Contact" },
  { id: "not-yet", label: "Not built yet" },
];

export function DocsHelpPage() {
  return (
    <DocsArticle breadcrumb="Help" title="Help & support" toc={toc}>
      <p className="docs-lead">
        Quick reference for how Esi is structured today: <strong>OOO</strong> names your vault timeline lens (Moment, Echo,
        …); <strong>AI models</strong> power chat and composer. Those are different systems.
      </p>

      <h2 id="ooo-models">OOO vault models</h2>
      <p className="docs-prose">
        <strong>OOO</strong> (organized design operations) model version names describe which{" "}
        <strong>engine modules</strong> and presets apply to vault checkpoints — lanes, commits, pointers, merge room,
        etc. They are <strong>not</strong> the same as large-language-model names (Claude, Gemini, Composer 2).
      </p>
      <p className="docs-prose">
        The desktop and web UIs currently expose these <strong>selectable lens names</strong> (availability can vary by
        vault and configuration): <strong>Moment</strong>, <strong>Echo</strong>, <strong>Trace</strong>,{" "}
        <strong>Snapshot</strong>, and <strong>Chronicle</strong>.
      </p>
      <p className="docs-prose">
        The <strong>Echo</strong> bundle published with this deploy is <code className="docs-model-spec-mono">OOO-ECHO-r1</code>{" "}
        (legacy alias <code className="docs-model-spec-mono">OOO-ECHO-v1</code>): FS-v1 + COMMIT-v1 + MAP-v1 + PTR-v1, with{" "}
        <strong>MERGE</strong> optional. Licensable module IDs in code include{" "}
        <code className="docs-model-spec-mono">OOO-COMMIT-1</code>, <code className="docs-model-spec-mono">OOO-MAP-1</code>,{" "}
        <code className="docs-model-spec-mono">OOO-FILE-1</code>, <code className="docs-model-spec-mono">OOO-SIDECAR-1</code>,{" "}
        <code className="docs-model-spec-mono">OOO-PTR-1</code>, <code className="docs-model-spec-mono">OOO-EXPORT-1</code>,{" "}
        <code className="docs-model-spec-mono">OOO-MERGE-1</code>.
      </p>
      <p className="docs-prose">
        Machine-readable manifest for integrators:{" "}
        <a href="/api/ooo/engine-manifest" className="docs-inline-link">
          <code className="docs-model-spec-mono">GET /api/ooo/engine-manifest</code>
        </a>
        . Long-form architecture and rollout notes live in the Esi source tree at{" "}
        <code className="docs-model-spec-mono">new/esi/docs/ooo-technical-architecture.md</code> (not yet mirrored as a
        public doc page).
      </p>

      <h2 id="ai-assistants">AI assistants</h2>
      <p className="docs-prose">
        Chat and composer use provider models (e.g. Claude, Gemini, Grok, Composer 2) documented under{" "}
        <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
          Models &amp; Pricing
        </Link>
        . Plans and pools determine what you can run; pricing there is illustrative — confirm in your invoice.
      </p>

      <h2 id="vaults-desktop">Vaults & desktop</h2>
      <p className="docs-prose">
        <Link href="/docs/get-started/quickstart" className="docs-inline-link">
          Quickstart
        </Link>{" "}
        covers installing Esi Desktop (Windows), signing in, and first vault steps. Web vaults use the same account;
        desktop adds local workspace workflows.
      </p>
      <p className="docs-prose">
        CLI helpers in repos may reference <code className="docs-model-spec-mono">ooo help</code> for workspace setup —
        that is the OOO tooling lane, not this help page.
      </p>

      <h2 id="billing-plans">Billing & plans</h2>
      <p className="docs-prose">
        Subscription and limits are managed in the app under{" "}
        <Link href="/billing" className="docs-inline-link">
          Billing &amp; Plan
        </Link>
        . We have not shipped a self-serve enterprise quote flow in-product yet — use email below for larger teams.
      </p>

      <h2 id="contact">Contact</h2>
      <p className="docs-prose">
        Account, billing, and enterprise questions:{" "}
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
        ,{" "}
        <Link href="/docs/customizing/plugins" className="docs-inline-link">
          Plugins
        </Link>
        .
      </p>

      <h2 id="not-yet">Not built yet (honest list)</h2>
      <ul className="docs-pricing-ul">
        <li>
          <strong>Unified &quot;one place&quot; settings</strong> for OOO lens vs AI model across web and desktop — partly
          implemented per surface; we have not finished a single cross-platform settings story.
        </li>
        <li>
          <strong>Persisting OOO version on every state row</strong> in the API as first-class metadata is a documented beta
          goal; until then, treat OOO selection as client- and payload-dependent.
        </li>
        <li>
          <strong>In-product live chat or phone support</strong> — not offered; email only for now.
        </li>
        <li>
          <strong>Full SSO / SCIM admin consoles</strong> — not documented here; engage support if you need enterprise
          identity.
        </li>
        <li>
          <strong>This help page as a searchable knowledge base</strong> — it is a single overview; detailed stubs under
          other doc paths may still say &quot;not published yet.&quot;
        </li>
      </ul>
    </DocsArticle>
  );
}

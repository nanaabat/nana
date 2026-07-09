import Link from "next/link";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";

const toc = [
  { id: "layers", label: "Esi and OOO" },
  { id: "models", label: "Three models" },
  { id: "infrastructure", label: "Infrastructure" },
  { id: "apis", label: "APIs" },
  { id: "resources", label: "Resources" },
];

export function DocsOooOverviewPage() {
  return (
    <DocsArticle breadcrumb="OOO" title="OOO overview" toc={toc}>
      <p className="docs-lead">
        <strong>OOO</strong> is the memory infrastructure for 2D/3D CAD. <strong>Esi</strong> is the product built on it —
        web, desk, Studio, and the time machine. Product models (Echo, Orwrd, Tinum) sit on OOO modules; they are not chat
        LLMs.
      </p>

      <h2 id="layers">Esi and OOO</h2>
      <p className="docs-prose">Think in three layers:</p>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Layer</th>
              <th>Role</th>
              <th>Examples</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Esi (product)</td>
              <td>Surfaces people use</td>
              <td>Studio, desk, Echo setup, portfolio</td>
            </tr>
            <tr>
              <td>OOO (engine)</td>
              <td>Memory contracts</td>
              <td>Commit, map, file, pointer, merge, export</td>
            </tr>
            <tr>
              <td>Storage</td>
              <td>Persistence</td>
              <td>Supabase, object store, OOO Core</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="docs-prose">
        Deep dive:{" "}
        <Link href="/docs/ooo/infrastructure" className="docs-inline-link">
          Model infrastructure
        </Link>{" "}
        and{" "}
        <Link href="/docs/ooo/vocabulary" className="docs-inline-link">
          Vocabulary
        </Link>
        .
      </p>

      <h2 id="models">Three models</h2>
      <p className="docs-prose">
        Esi ships three product models. Each maps to OOO capabilities and a user workflow:
      </p>
      <ul className="docs-pricing-ul">
        <li>
          <strong>Echo</strong> — records Rhino history into the Chronicle (
          <Link href="/docs/get-started/models-pricing/echo" className="docs-inline-link">
            docs
          </Link>
          ). Bundle pin example: <code className="docs-model-spec-mono">OOO-ECHO-r1</code>.
        </li>
        <li>
          <strong>Orwrd</strong> — inherit, rejoin, and fork lineage (
          <Link href="/docs/get-started/models-pricing/orwrd" className="docs-inline-link">
            docs
          </Link>
          ). Relies on branch + merge modules.
        </li>
        <li>
          <strong>Tinum</strong> — scrub, compare, and restore on the dial (
          <Link href="/docs/get-started/models-pricing/tinum" className="docs-inline-link">
            docs
          </Link>
          ). Relies on pointer / Jump and export.
        </li>
      </ul>
      <p className="docs-prose">
        Full product overview:{" "}
        <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
          Models
        </Link>
        .
      </p>

      <h2 id="infrastructure">Infrastructure</h2>
      <p className="docs-prose">
        Licensable engine modules use IDs like <code className="docs-model-spec-mono">OOO-COMMIT-1</code>,{" "}
        <code className="docs-model-spec-mono">OOO-MAP-1</code>, <code className="docs-model-spec-mono">OOO-FILE-1</code>,{" "}
        <code className="docs-model-spec-mono">OOO-PTR-1</code>, <code className="docs-model-spec-mono">OOO-MERGE-1</code>,
        and <code className="docs-model-spec-mono">OOO-EXPORT-1</code>. Named bundles (e.g. Echo) pin a stack of modules
        under a monotonic revision such as <code className="docs-model-spec-mono">OOO-ECHO-rN</code>.
      </p>
      <p className="docs-prose">
        See{" "}
        <Link href="/docs/ooo/infrastructure" className="docs-inline-link">
          Model infrastructure
        </Link>{" "}
        for the feature ↔ module map and how vaults sync.
      </p>

      <h2 id="apis">APIs</h2>
      <ul className="docs-pricing-ul">
        <li>
          <a href="/api/ooo/engine-manifest" className="docs-inline-link">
            <code className="docs-model-spec-mono">GET /api/ooo/engine-manifest</code>
          </a>{" "}
          — modules, named bundles, vocabulary, positioning (machine-readable).
        </li>
        <li>
          <code className="docs-model-spec-mono">GET /api/ooo/session</code> — post sign-in OOO session for vault work.
        </li>
      </ul>
      <p className="docs-prose">
        More under{" "}
        <Link href="/docs/api/overview" className="docs-inline-link">
          API overview
        </Link>
        .
      </p>

      <h2 id="resources">Resources</h2>
      <div className="docs-welcome-resource-grid">
        <Link href="/docs/ooo/infrastructure" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Infrastructure</span>
          <span className="docs-welcome-resource-desc">Modules, bundles, Echo pins, and Esi feature map.</span>
        </Link>
        <Link href="/docs/ooo/vocabulary" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Vocabulary</span>
          <span className="docs-welcome-resource-desc">Vault, Chronicle, Jump, Branch, Merge — engine vs product names.</span>
        </Link>
        <Link href="/docs/get-started/models-pricing" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Models</span>
          <span className="docs-welcome-resource-desc">Echo, Orwrd, Tinum product guides.</span>
        </Link>
        <Link href="/docs/help" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Help</span>
          <span className="docs-welcome-resource-desc">Vaults, billing, and what is not shipped yet.</span>
        </Link>
        <Link href="/echo" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Echo setup</span>
          <span className="docs-welcome-resource-desc">Install the Rhino connector and OooConnect.</span>
        </Link>
        <Link href="/download/desktop" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Esi desk</span>
          <span className="docs-welcome-resource-desc">Windows download for local folder pairing.</span>
        </Link>
      </div>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

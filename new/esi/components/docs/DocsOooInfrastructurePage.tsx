import Link from "next/link";
import { ESI_FEATURES_ON_OOO, ESI_PRODUCT, OOO_ENGINE } from "@/lib/ooo/positioning";
import { OOO_MODULE_IDS } from "@/lib/ooo/module-ids";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";

const toc = [
  { id: "spine", label: "Memory spine" },
  { id: "feature-map", label: "Esi ↔ OOO map" },
  { id: "modules", label: "Module IDs" },
  { id: "bundles", label: "Named bundles" },
  { id: "models", label: "Models on the spine" },
  { id: "manifest", label: "Engine manifest" },
];

export function DocsOooInfrastructurePage() {
  return (
    <DocsArticle breadcrumb="OOO" title="Model infrastructure" toc={toc}>
      <p className="docs-lead">
        {OOO_ENGINE.name} is {OOO_ENGINE.tagline.toLowerCase()} for {OOO_ENGINE.domain}. {ESI_PRODUCT.name} (
        {ESI_PRODUCT.tagline.toLowerCase()}) consumes those modules through vaults, Studio, desk, and Echo.
      </p>

      <h2 id="spine">Memory spine</h2>
      <p className="docs-prose">
        Design memory is append-only on the <strong>Chronicle</strong>: each save is a <strong>Commit</strong> in a{" "}
        <strong>Vault</strong>. Pointers (<strong>Jump</strong>) move “now” through history. Branches and merge room handle
        parallel work without silent overwrites of CAD binaries. Previews and files live as artifacts beside each state.
      </p>
      <p className="docs-prose">
        Terms:{" "}
        <Link href="/docs/ooo/vocabulary" className="docs-inline-link">
          Vocabulary
        </Link>
        .
      </p>

      <h2 id="feature-map">Esi ↔ OOO map</h2>
      <p className="docs-prose">How product surfaces map onto engine modules:</p>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Esi feature</th>
              <th>OOO concept</th>
              <th>Module</th>
              <th>What it does</th>
            </tr>
          </thead>
          <tbody>
            {ESI_FEATURES_ON_OOO.map((row) => (
              <tr key={row.moduleId}>
                <td>{row.esiFeature}</td>
                <td>{row.oooConcept}</td>
                <td>
                  <code className="docs-model-spec-mono">{row.moduleId}</code>
                </td>
                <td>{row.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="modules">Module IDs</h2>
      <p className="docs-prose">
        Modules are licensable contracts (<code className="docs-model-spec-mono">OOO-&lt;SHORT&gt;-&lt;MAJOR&gt;</code>).
        Majors bump on breaking API or data guarantees; they need not match across pillars.
      </p>
      <ul className="docs-pricing-ul">
        {OOO_MODULE_IDS.map((id) => (
          <li key={id}>
            <code className="docs-model-spec-mono">{id}</code>
          </li>
        ))}
      </ul>

      <h2 id="bundles">Named bundles</h2>
      <p className="docs-prose">
        A <strong>named bundle</strong> (marketed model stack) pins modules under a monotonic revision, e.g.{" "}
        <code className="docs-model-spec-mono">OOO-ECHO-r1</code> = FS-v1 + COMMIT-v1 + MAP-v1 + PTR-v1 (MERGE optional).
        Legacy alias: <code className="docs-model-spec-mono">OOO-ECHO-v1</code>. Bump{" "}
        <code className="docs-model-spec-mono">rN</code> by +1 whenever any pin for that bundle changes.
      </p>
      <p className="docs-prose">
        Do not mix namespaces: product UI version ≠ module major ≠ bundle revision. Customers can run Echo UI while
        licensing only a subset of modules.
      </p>

      <h2 id="models">Models on the spine</h2>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Model</th>
              <th>Primary modules</th>
              <th>User job</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <Link href="/docs/get-started/models-pricing/echo" className="docs-inline-link">
                  Echo
                </Link>
              </td>
              <td>COMMIT, MAP, FILE, PTR (+ MERGE optional)</td>
              <td>Record Rhino saves onto the Chronicle</td>
            </tr>
            <tr>
              <td>
                <Link href="/docs/get-started/models-pricing/orwrd" className="docs-inline-link">
                  Orwrd
                </Link>
              </td>
              <td>MAP, MERGE, COMMIT</td>
              <td>Inherit, rejoin, fork with license</td>
            </tr>
            <tr>
              <td>
                <Link href="/docs/get-started/models-pricing/tinum" className="docs-inline-link">
                  Tinum
                </Link>
              </td>
              <td>PTR, EXPORT, FILE</td>
              <td>Scrub, compare, restore any moment</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="manifest">Engine manifest</h2>
      <p className="docs-prose">
        Integrators should pin on{" "}
        <a href="/api/ooo/engine-manifest" className="docs-inline-link">
          <code className="docs-model-spec-mono">GET /api/ooo/engine-manifest</code>
        </a>
        . It returns schema version, module IDs, named bundles, positioning, vocabulary, and release pulse. Source of
        truth in code: <code className="docs-model-spec-mono">lib/ooo/</code>.
      </p>
      <p className="docs-prose">
        Related:{" "}
        <Link href="/docs/ooo/overview" className="docs-inline-link">
          OOO overview
        </Link>
        ,{" "}
        <Link href="/docs/api/overview" className="docs-inline-link">
          API
        </Link>
        ,{" "}
        <Link href="/docs/help" className="docs-inline-link">
          Help
        </Link>
        .
      </p>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

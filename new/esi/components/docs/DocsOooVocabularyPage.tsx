import Link from "next/link";
import { OOO_CORE_TERMS, OOO_LAYER_NAMES, OOO_VOCABULARY } from "@/lib/ooo/vocabulary";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";

const toc = [
  { id: "layers", label: "Layers" },
  { id: "core", label: "Core terms" },
  { id: "table", label: "Full table" },
  { id: "next", label: "Next" },
];

export function DocsOooVocabularyPage() {
  return (
    <DocsArticle breadcrumb="OOO" title="Vocabulary" toc={toc}>
      <p className="docs-lead">
        Shared language for vault memory. Engine code and APIs use OOO terms; Esi UI often uses friendlier product names
        for the same ideas.
      </p>

      <h2 id="layers">Layers</h2>
      <ul className="docs-pricing-ul">
        <li>
          <strong>{OOO_LAYER_NAMES.engine}</strong> — {OOO_LAYER_NAMES.engineTagline}
        </li>
        <li>
          <strong>{OOO_LAYER_NAMES.product}</strong> — {OOO_LAYER_NAMES.productTagline}
        </li>
      </ul>

      <h2 id="core">Core terms</h2>
      <p className="docs-prose">
        {OOO_CORE_TERMS.map((t, i) => (
          <span key={t}>
            {i > 0 ? " · " : null}
            <strong>{t}</strong>
          </span>
        ))}
      </p>

      <h2 id="table">Full table</h2>
      <p className="docs-prose">
        The “reference” column is an internal design analogy only — it is not shown in the product UI.
      </p>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>OOO</th>
              <th>Esi (when different)</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {OOO_VOCABULARY.map((row) => (
              <tr key={row.ooo}>
                <td>{row.ooo}</td>
                <td>{row.esi ?? "—"}</td>
                <td>{row.notes ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="next">Next</h2>
      <ul className="docs-pricing-ul">
        <li>
          <Link href="/docs/ooo/infrastructure" className="docs-inline-link">
            Model infrastructure
          </Link>{" "}
          — modules and feature map
        </li>
        <li>
          <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
            Models
          </Link>{" "}
          — Echo, Orwrd, Tinum
        </li>
        <li>
          <Link href="/docs/ooo/overview" className="docs-inline-link">
            OOO overview
          </Link>
        </li>
      </ul>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

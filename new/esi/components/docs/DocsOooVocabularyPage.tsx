import Link from "next/link";
import { ESI_DESK } from "@/lib/copy/brand";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";

const toc = [
  { id: "terms", label: "Terms" },
  { id: "lanes", label: "Lanes" },
  { id: "next", label: "Next" },
];

/** Product-facing glossary — from docs/ooo-vocabulary.md, without engine module IDs. */
const TERMS: { term: string; meaning: string }[] = [
  { term: "Vault", meaning: "One home for 2D/3D assets and timeline." },
  { term: "Commit / checkpoint", meaning: "A recorded state on the Chronicle." },
  { term: "Chronicle", meaning: "Ordered history of the vault — the timeline you scrub in Studio." },
  { term: "Time machine", meaning: "Jump to any past moment and land it safely." },
  { term: "Branch", meaning: "A parallel line of work from an existing save." },
  { term: "Merge room", meaning: "Human-reviewed converge — no silent overwrites on design binaries." },
  { term: "Studio", meaning: "Web workspace where you scrub Chronicle and manage vaults." },
  { term: ESI_DESK, meaning: "Windows app that pairs folders and commits from disk." },
  { term: "Paired folder", meaning: "Disk folder linked to a vault so saves stay in sync." },
  { term: "Lane", meaning: "Workstream on a commit: model, drawings, presentation, or other." },
  { term: "Now", meaning: "The active checkpoint on the vault." },
];

export function DocsOooVocabularyPage() {
  return (
    <DocsArticle breadcrumb="Platform" title="Glossary" toc={toc}>
      <p className="docs-lead">
        Everyday language for Esi. These are the words you see in product — aligned with how we talk about vault memory
        internally, without publishing engine contracts.
      </p>

      <h2 id="terms">Terms</h2>
      <div className="docs-table-wrap">
        <table className="docs-table">
          <thead>
            <tr>
              <th>Term</th>
              <th>Meaning</th>
            </tr>
          </thead>
          <tbody>
            {TERMS.map((row) => (
              <tr key={row.term}>
                <td>{row.term}</td>
                <td>{row.meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="lanes">Lanes</h2>
      <p className="docs-prose">When you commit, pick the lane that matches the work:</p>
      <ul className="docs-pricing-ul">
        <li>
          <strong>model</strong> — 3D / massing
        </li>
        <li>
          <strong>drawings</strong> — 2D plans, sections, diagrams
        </li>
        <li>
          <strong>presentation</strong> — decks and deliverables
        </li>
        <li>
          <strong>other</strong> — everything else
        </li>
      </ul>

      <h2 id="next">Next</h2>
      <ul className="docs-pricing-ul">
        <li>
          <Link href="/docs/get-started/quickstart" className="docs-inline-link">
            Quickstart
          </Link>
        </li>
        <li>
          <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
            Models
          </Link>
        </li>
        <li>
          <Link href="/docs/ooo/overview" className="docs-inline-link">
            How Esi remembers
          </Link>
        </li>
      </ul>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

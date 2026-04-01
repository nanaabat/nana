"use client";

import { useState } from "react";

const INITIAL_ROWS: { name: string; sub: string; input: string; cW: string; cR: string; out: string }[] = [
  { name: "Claude Sonnet", sub: "Anthropic", input: "$3", cW: "$3.75", cR: "$0.30", out: "$15" },
  { name: "Claude Opus", sub: "Anthropic", input: "$15", cW: "$18.75", cR: "$1.50", out: "$75" },
  { name: "Gemini 3.1 Pro", sub: "Google", input: "$2", cW: "—", cR: "$0.20", out: "$12" },
  { name: "GPT-4.1", sub: "OpenAI", input: "$2", cW: "$2.50", cR: "$0.20", out: "$8" },
  { name: "Composer 2", sub: "Esi", input: "$0.50", cW: "—", cR: "$0.20", out: "$2.50" },
];

const MORE_ROWS: typeof INITIAL_ROWS = [
  { name: "Grok 4.20", sub: "xAI", input: "$2.00", cW: "—", cR: "$0.20", out: "$6.00" },
  { name: "Llama 3.3 70B", sub: "Meta", input: "$0.50", cW: "$0.63", cR: "$0.05", out: "$2" },
];

export function DocsModelsPricingModelTable() {
  const [more, setMore] = useState(false);

  return (
    <>
      <p className="docs-prose docs-pricing-note">
        All prices are per million tokens, sourced from each provider&apos;s public API pricing where applicable. Esi may
        apply routing or platform fees on certain tiers — see your invoice for final rates.
      </p>
      <div className="docs-table-wrap">
        <table className="docs-table docs-pricing-model-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Input</th>
              <th>Cache write</th>
              <th>Cache read</th>
              <th>Output</th>
            </tr>
          </thead>
          <tbody>
            {INITIAL_ROWS.map((r) => (
              <ModelRow key={r.name} {...r} />
            ))}
            {more && MORE_ROWS.map((r) => <ModelRow key={r.name} {...r} />)}
          </tbody>
        </table>
      </div>
      {!more && (
        <div className="docs-welcome-models-more-wrap">
          <button type="button" className="docs-welcome-btn-outline" onClick={() => setMore(true)}>
            Show more models
          </button>
        </div>
      )}
    </>
  );
}

function ModelRow({
  name,
  sub,
  input,
  cW,
  cR,
  out,
}: {
  name: string;
  sub: string;
  input: string;
  cW: string;
  cR: string;
  out: string;
}) {
  return (
    <tr>
      <td>
        <div className="docs-welcome-model-name">
          <span className="docs-welcome-model-dot" aria-hidden />
          <span>
            {name}
            <span className="docs-welcome-model-sub">{sub}</span>
          </span>
        </div>
      </td>
      <td>{input}</td>
      <td>{cW}</td>
      <td>{cR}</td>
      <td>{out}</td>
    </tr>
  );
}

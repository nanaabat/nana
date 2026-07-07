"use client";

import Link from "next/link";
import { useState } from "react";

const EXTRA_ROWS: { name: string; sub: string; ctx: string; max: string; caps: string }[] = [
  { name: "Grok 4.20", sub: "xAI", ctx: "200k", max: "2M", caps: "∞◆" },
  { name: "Llama 3.3 70B", sub: "Meta", ctx: "128k", max: "—", caps: "∞◆" },
  { name: "DeepSeek V3", sub: "DeepSeek", ctx: "64k", max: "—", caps: "∞◆" },
];

export function DocsWelcomeModels() {
  const [showMore, setShowMore] = useState(false);

  return (
    <>
      <h2 className="docs-welcome-section-title docs-welcome-h2-rule" id="models">
        Models
      </h2>
      <p className="docs-prose docs-welcome-models-intro">
        Default limits depend on your plan.{" "}
        <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
          See all model attributes on the Models &amp; Pricing page
        </Link>
        .
      </p>

      <div className="docs-table-wrap docs-welcome-models-table-wrap">
        <table className="docs-table docs-welcome-models-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Default context</th>
              <th>Max mode</th>
              <th>Capabilities</th>
            </tr>
          </thead>
          <tbody>
            <ModelRow name="Claude Sonnet" sub="Anthropic" ctx="200k" max="1M" caps="∞◆○" />
            <ModelRow name="Claude Opus" sub="Anthropic" ctx="200k" max="—" caps="∞◆○" />
            <ModelRow name="GPT-4.1" sub="OpenAI" ctx="128k" max="272k" caps="∞◆○" />
            <ModelRow name="GPT-4.1 mini" sub="OpenAI" ctx="128k" max="—" caps="∞◆" />
            <ModelRow name="Gemini 3.1 Pro" sub="Google" ctx="200k" max="1M" caps="∞◆○" />
            <ModelRow name="Composer 2" sub="Esi" ctx="200k" max="—" caps="∞◆○" />
            {showMore &&
              EXTRA_ROWS.map((r) => (
                <ModelRow key={r.name} name={r.name} sub={r.sub} ctx={r.ctx} max={r.max} caps={r.caps} />
              ))}
          </tbody>
        </table>
      </div>

      {!showMore && (
        <div className="docs-welcome-models-more-wrap">
          <button type="button" className="docs-welcome-btn-outline" onClick={() => setShowMore(true)}>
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
  ctx,
  max,
  caps,
}: {
  name: string;
  sub: string;
  ctx: string;
  max: string;
  caps: string;
}) {
  const capChars = Array.from(caps);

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
      <td>{ctx}</td>
      <td>{max}</td>
      <td>
        <span className="docs-welcome-caps" title="Long context, tools, web">
          {capChars.map((ch, i) => (
            <span key={i} className="docs-welcome-cap-char">
              {ch}
            </span>
          ))}
        </span>
      </td>
    </tr>
  );
}

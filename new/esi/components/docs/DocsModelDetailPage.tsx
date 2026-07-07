import Link from "next/link";
import type { ModelDetailDoc } from "@/lib/docs/model-detail-registry";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";
import { DocsModelToolIcon } from "./DocsModelToolIcon";

const DEFAULT_MODEL_TOC = [
  { id: "specs", label: "Specs" },
  { id: "strengths", label: "Strengths" },
  { id: "limitations", label: "Limitations" },
  { id: "tools", label: "Tools" },
  { id: "pricing", label: "Pricing" },
] as const;

export function DocsModelDetailPage({ doc }: { doc: ModelDetailDoc }) {
  const heading =
    doc.h1Variant === "composer" ? (
      <>
        <span className="docs-model-composer-kicker" aria-hidden>
          <ComposerCubeIcon size={26} />
        </span>
        <span className="docs-model-title-text">{doc.displayTitle}</span>
      </>
    ) : (
      <>
        <span className="docs-model-ai-kicker">AI</span>
        <span className="docs-model-title-text">{doc.displayTitle}</span>
      </>
    );

  const pricingTiers = [doc.pricing, ...(doc.pricingRows ?? [])];
  const pricingNameIcon = doc.h1Variant === "composer" ? "cube" : "dot";

  return (
    <DocsArticle breadcrumb="Models" title={doc.displayTitle} toc={doc.toc ?? [...DEFAULT_MODEL_TOC]} heading={heading}>
      <p className="docs-lead">{doc.intro}</p>

      <div className="docs-model-spec-wrap" id="specs">
        <div className="docs-model-spec-grid">
          <div className="docs-model-spec-cell">
            <span className="docs-model-spec-label">Model ID</span>
            <code className="docs-model-spec-value docs-model-spec-mono">{doc.modelId}</code>
          </div>
          <div className="docs-model-spec-cell">
            <span className="docs-model-spec-label">Context window</span>
            <span className="docs-model-spec-value">{doc.contextWindow}</span>
          </div>
          <div className="docs-model-spec-cell">
            <span className="docs-model-spec-label">Max context</span>
            <span className="docs-model-spec-value">{doc.maxContext}</span>
          </div>
          <div className="docs-model-spec-cell">
            <span className="docs-model-spec-label">Provider</span>
            <span className="docs-model-spec-value">{doc.provider}</span>
          </div>
          <div className="docs-model-spec-cell">
            <span className="docs-model-spec-label">Capabilities</span>
            <span className="docs-model-spec-value docs-model-spec-caps">
              {doc.capabilities.map((c) => (
                <span key={c} className="docs-model-cap-pill">
                  {c}
                </span>
              ))}
            </span>
          </div>
          <div className="docs-model-spec-cell">
            <span className="docs-model-spec-label">Speed</span>
            <span className="docs-model-spec-value">{doc.speed}</span>
          </div>
          <div className="docs-model-spec-cell">
            <span className="docs-model-spec-label">Cost</span>
            <span className="docs-model-spec-value">{doc.cost}</span>
          </div>
          <div className="docs-model-spec-cell">
            <span className="docs-model-spec-label">Intelligence</span>
            <span className="docs-model-spec-value">{doc.intelligence}</span>
          </div>
        </div>
      </div>

      <h2 id="strengths">Strengths</h2>
      <ul className="docs-pricing-ul">
        {doc.strengths.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      {doc.limitations.length > 0 && (
        <>
          <h2 id="limitations">Limitations</h2>
          <ul className="docs-pricing-ul">
            {doc.limitations.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </>
      )}

      <h2 id="tools">Tools</h2>
      <p className="docs-prose">
        <strong>{doc.displayTitle}</strong> has access to all agent tools when used with Esi, including:
      </p>
      <div className="docs-model-tools">
        {doc.tools.map((t) => (
          <details key={t} className="docs-model-tool-acc">
            <summary className="docs-model-tool-summary">
              <span className="docs-model-tool-summary-main">
                <span className="docs-model-tool-summary-ico">
                  <DocsModelToolIcon toolName={t} />
                </span>
                {t}
              </span>
              <span className="docs-model-tool-chev" aria-hidden />
            </summary>
            <p className="docs-prose docs-model-tool-acc-body">
              Available when the agent selects this tool for your session. Configure MCP and permissions under{" "}
              <Link href="/docs/customizing/plugins" className="docs-inline-link">
                Plugins
              </Link>
              .
            </p>
          </details>
        ))}
      </div>
      <p className="docs-prose docs-model-tool-foot">
        Learn more about{" "}
        <Link href="/docs/agent/tools" className="docs-inline-link">
          how tools work
        </Link>{" "}
        and{" "}
        <Link href="/docs/agent/tools" className="docs-inline-link">
          tool calling fundamentals
        </Link>
        .
      </p>

      <h2 id="pricing">Pricing</h2>
      {doc.pricingSectionLeads?.length ? (
        doc.pricingSectionLeads.map((text, i) => (
          <p key={i} className="docs-prose">
            {text}
          </p>
        ))
      ) : (
        <p className="docs-prose">
          Esi plans include usage pools for Auto + Composer and separate API metering.{" "}
          {doc.pricingRows?.length
            ? "The table below reflects list rates for each tier (USD per 1M tokens). Your invoice may include platform or routing adjustments."
            : "The row below reflects list rates for this model (USD per 1M tokens). Your invoice may include platform or routing adjustments."}
        </p>
      )}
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
            {pricingTiers.map((row) => (
              <tr key={row.name}>
                <td>
                  <div className="docs-welcome-model-name">
                    {pricingNameIcon === "cube" ? (
                      <span className="docs-model-pricing-cube" aria-hidden>
                        <ComposerCubeIcon size={16} />
                      </span>
                    ) : (
                      <span className="docs-welcome-model-dot" aria-hidden />
                    )}
                    <span>{row.name}</span>
                  </div>
                </td>
                <td>{row.input}</td>
                <td>{row.cacheWrite}</td>
                <td>{row.cacheRead}</td>
                <td>{row.output}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {doc.pricingNote && <p className="docs-prose docs-model-pricing-note">{doc.pricingNote}</p>}
      <p className="docs-prose">
        See the full overview at{" "}
        <Link href="/docs/get-started/models-pricing" className="docs-inline-link">
          Models &amp; Pricing
        </Link>
        .
      </p>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

function ComposerCubeIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 2l8 4.5v9L12 20l-8-4.5v-9L12 2z" />
      <path d="M12 12l8-4.5M12 12v8M12 12L4 7.5" strokeLinecap="round" />
    </svg>
  );
}

import Link from "next/link";
import { ESI_DESK } from "@/lib/copy/brand";
import { productPages } from "@/lib/product/product-pages";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";

const toc = [
  { id: "what", label: "What Esi remembers" },
  { id: "models", label: "Three models" },
  { id: "surfaces", label: "Surfaces" },
  { id: "privacy", label: "What we publish" },
  { id: "resources", label: "Resources" },
];

export function DocsOooOverviewPage() {
  return (
    <DocsArticle breadcrumb="Platform" title="How Esi remembers" toc={toc}>
      <p className="docs-lead">
        Esi is the design time machine web, {ESI_DESK}, portfolio, and connectors. Under the product sits a design-memory
        platform that keeps vault history ordered, syncs checkpoints, and powers scrubbing, branching, and restore.
      </p>

      <h2 id="what">What Esi remembers</h2>
      <ul className="docs-pricing-ul">
        <li>
          <strong>Vault timeline</strong> every save can become a checkpoint on the Chronicle.
        </li>
        <li>
          <strong>Folder pairing</strong> disk folders map to vault lanes (model, drawings, presentation, other).
        </li>
        <li>
          <strong>File memory</strong> binaries, previews, and sidecars stay with each state.
        </li>
        <li>
          <strong>Time machine</strong> scrub to any commit and move “now” through history.
        </li>
        <li>
          <strong>Branch &amp; merge</strong> human-reviewed converge; no silent overwrites on design binaries.
        </li>
        <li>
          <strong>Export &amp; restore</strong> download exact files from any moment on the timeline.
        </li>
      </ul>

      <h2 id="models">Three models</h2>
      <ul className="docs-pricing-ul">
        <li>
          <strong>{productPages.echo.name}</strong> past → present: capture, branch, merge, land any checkpoint.{" "}
          <Link href="/docs/get-started/models-pricing/echo" className="docs-inline-link">
            Docs
          </Link>
        </li>
        <li>
          <strong>{productPages.orwrd.name}</strong> present → future: inherit, suggestions, rejoin, or fork.{" "}
          <Link href="/docs/get-started/models-pricing/orwrd" className="docs-inline-link">
            Docs
          </Link>
        </li>
        <li>
          <strong>{productPages.inum.name}</strong> multi-universe: scrub, compare, restore across surfaces.{" "}
          <Link href="/docs/get-started/models-pricing/inum" className="docs-inline-link">
            Docs
          </Link>
        </li>
      </ul>

      <h2 id="surfaces">Surfaces</h2>
      <p className="docs-prose">
        <Link href="/studio" className="docs-inline-link">
          Studio
        </Link>{" "}
        (web Chronicle),{" "}
        <Link href="/download/desktop" className="docs-inline-link">
          {ESI_DESK}
        </Link>{" "}
        (Windows folder pair + commit), and{" "}
        <Link href="/echo" className="docs-inline-link">
          {DOOD_NAME} for Rhino
        </Link>{" "}
        share one account and one vault story.
      </p>

      <h2 id="privacy">What we publish</h2>
      <p className="docs-prose">
        These pages cover capabilities, setup, and support. Low-level protocols and engine registries stay private so we can keep internal systems secure while studios still get clear product docs. Partners who need a technical
        review:{" "}
        <a href="mailto:support@esi.design" className="docs-inline-link">
          support@esi.design
        </a>
        .
      </p>

      <h2 id="resources">Resources</h2>
      <div className="docs-welcome-resource-grid">
        <Link href="/docs/ooo/infrastructure" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Platform</span>
          <span className="docs-welcome-resource-desc">How vault memory shows up day to day.</span>
        </Link>
        <Link href="/docs/ooo/vocabulary" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Glossary</span>
          <span className="docs-welcome-resource-desc">Vault, Chronicle, lane, merge room.</span>
        </Link>
        <Link href="/docs/get-started/models-pricing" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Models</span>
          <span className="docs-welcome-resource-desc">
            {productPages.echo.name}, {productPages.orwrd.name}, {productPages.inum.name}.
          </span>
        </Link>
        <Link href="/docs/help" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-title">Help</span>
          <span className="docs-welcome-resource-desc">Account and billing.</span>
        </Link>
      </div>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

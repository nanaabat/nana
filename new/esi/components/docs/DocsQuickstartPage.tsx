import Link from "next/link";
import { ESI_DESK } from "@/lib/copy/brand";
import { productPages } from "@/lib/product/product-pages";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { DocsArticle } from "./DocsArticle";

const toc = [
  { id: "step-1", label: "Sign in" },
  { id: "step-2", label: "Open a vault" },
  { id: "step-3", label: "Pair a folder" },
  { id: "step-4", label: "Record a commit" },
  { id: "step-5", label: "Scrub Chronicle" },
  { id: "next-cards", label: "Next steps" },
];

export function DocsQuickstartPage() {
  return (
    <DocsArticle breadcrumb="Get Started" title="Quickstart" toc={toc} tocHeading="Next steps">
      <p className="docs-lead docs-quickstart-lead">
        Get from sign-in to your first checkpoint on the Chronicle. Use Studio on the web for review; use {ESI_DESK} on
        Windows to pair a project folder and commit from disk.
      </p>

      <section className="docs-qstep" id="step-1" aria-labelledby="qstep-1-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            1
          </span>
          <h2 className="docs-qstep-title" id="qstep-1-title">
            Sign in
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            Create or sign in to the same Esi account on the web and on {ESI_DESK}. Vaults and History stay aligned across
            surfaces.
          </p>
          <div className="docs-quickstart-cta-row">
            <Link href="/download/desktop" className="docs-welcome-btn-outline docs-quickstart-download">
              Download {ESI_DESK}
            </Link>
            <Link href="/studio" className="docs-welcome-btn-outline docs-quickstart-download">
              Open Studio
            </Link>
          </div>
          <div className="docs-quickstart-accordion">
            <details className="docs-quickstart-details">
              <summary>Windows {ESI_DESK}</summary>
              <p className="docs-prose docs-quickstart-details-body">
                Run the installer from the download page. After install, open {ESI_DESK} and use <strong>Sign in</strong>{" "}
                to complete OAuth in your browser. Welcome actions include <strong>Open project</strong>,{" "}
                <strong>Open web</strong>, and <strong>New commit</strong>.
              </p>
            </details>
            <details className="docs-quickstart-details">
              <summary>Web Studio</summary>
              <p className="docs-prose docs-quickstart-details-body">
                Sign in on the site, then open <Link href="/studio" className="docs-inline-link">Studio</Link> to scrub
                Chronicle and manage vaults. macOS and Linux desk builds are not distributed yet use Studio on those
                platforms.
              </p>
            </details>
          </div>
        </div>
      </section>

      <section className="docs-qstep" id="step-2" aria-labelledby="qstep-2-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            2
          </span>
          <h2 className="docs-qstep-title" id="qstep-2-title">
            Create or open a vault
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            A <strong>vault</strong> is one home for your 2D/3D assets and timeline. In Studio, create or select a vault.
            On {ESI_DESK}, open Time Machine and pick the project you will pair.
          </p>
        </div>
      </section>

      <section className="docs-qstep" id="step-3" aria-labelledby="qstep-3-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            3
          </span>
          <h2 className="docs-qstep-title" id="qstep-3-title">
            Pair a project folder
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            On {ESI_DESK}, use <strong>Open project</strong> / link a folder so disk maps to your vault. Desk can watch
            saves in common design formats (including <code className="docs-model-spec-mono">.3dm</code>,{" "}
            <code className="docs-model-spec-mono">.dwg</code>, <code className="docs-model-spec-mono">.ai</code>, and
            related deliverables). Pair once Studio shows the same vault.
          </p>
        </div>
      </section>

      <section className="docs-qstep" id="step-4" aria-labelledby="qstep-4-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            4
          </span>
          <h2 className="docs-qstep-title" id="qstep-4-title">
            Record a commit
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            Open the commit panel (<strong>New commit</strong> on Welcome). Choose a{" "}
            <strong>lane</strong> that matches the work:
          </p>
          <ul className="docs-pricing-ul">
            <li>
              <strong>model</strong> 3D / massing (e.g. Rhino, Revit)
            </li>
            <li>
              <strong>drawings</strong> 2D plans, sections, diagrams
            </li>
            <li>
              <strong>presentation</strong> decks and jury-ready exports
            </li>
            <li>
              <strong>other</strong> everything else
            </li>
          </ul>
          <p className="docs-prose">
            Attach the primary file (and a preview when you can), write a short message, then commit. That checkpoint
            lands on the Chronicle it is not a Git push.
          </p>
          <p className="docs-prose">
            Optional: set up{" "}
            <Link href="/echo" className="docs-inline-link">
              {DOOD_NAME} for Rhino
            </Link>{" "}
            so Rhino 7/8 (Windows) or Rhino 8 (macOS) saves fill History as you work.
          </p>
        </div>
      </section>

      <section className="docs-qstep" id="step-5" aria-labelledby="qstep-5-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            5
          </span>
          <h2 className="docs-qstep-title" id="qstep-5-title">
            Scrub Chronicle in Studio
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            Open{" "}
            <Link href="/studio" className="docs-inline-link">
              Studio
            </Link>
            . Use the History dial to scrub checkpoints, compare two moments with previews, and restore when you need
            exact files from a past state. Branching and rejoining ({productPages.orwrd.name}) build on the same vault
            when your plan
            includes them.
          </p>
        </div>
      </section>

      <h2 className="docs-quickstart-next-heading" id="next-cards">
        Next steps
      </h2>
      <div className="docs-quickstart-next-grid">
        <Link href="/docs/get-started/models-pricing" className="docs-quickstart-next-card">
          <span className="docs-quickstart-next-ico" aria-hidden>
            <IcoGrid />
          </span>
          <span className="docs-quickstart-next-title">Models</span>
          <span className="docs-quickstart-next-desc">
            {productPages.echo.name}, {productPages.orwrd.name}, and {productPages.inum.name}: past, future, and
            multi-universe.
          </span>
        </Link>
        <Link href="/echo" className="docs-quickstart-next-card">
          <span className="docs-quickstart-next-ico" aria-hidden>
            <IcoPlan />
          </span>
          <span className="docs-quickstart-next-title">{DOOD_NAME} for Rhino</span>
          <span className="docs-quickstart-next-desc">
            Install live capture for Windows Rhino 7/8 or macOS Rhino 8.
          </span>
        </Link>
        <Link href="/docs/get-started/models-pricing/inum" className="docs-quickstart-next-card">
          <span className="docs-quickstart-next-ico" aria-hidden>
            <IcoSearch />
          </span>
          <span className="docs-quickstart-next-title">{productPages.inum.name}</span>
          <span className="docs-quickstart-next-desc">Scrub, compare, and restore on the dial.</span>
        </Link>
        <Link href="/docs/ooo/vocabulary" className="docs-quickstart-next-card">
          <span className="docs-quickstart-next-ico" aria-hidden>
            ≡
          </span>
          <span className="docs-quickstart-next-title">Glossary</span>
          <span className="docs-quickstart-next-desc">Vault, Chronicle, lane, merge room, time machine.</span>
        </Link>
      </div>
    </DocsArticle>
  );
}

function IcoGrid() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
    </svg>
  );
}
function IcoSearch() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15 15l6 6" strokeLinecap="round" />
    </svg>
  );
}
function IcoPlan() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 3" strokeLinecap="round" />
    </svg>
  );
}

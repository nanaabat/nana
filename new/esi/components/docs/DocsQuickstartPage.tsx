import Link from "next/link";
import { DocsArticle } from "./DocsArticle";

const toc = [
  { id: "step-1", label: "Install & sign in" },
  { id: "step-2", label: "Ask about your vault" },
  { id: "step-3", label: "Make a small change" },
  { id: "step-4", label: "Review & sync" },
  { id: "step-5", label: "Plan bigger work" },
  { id: "next-cards", label: "Next steps" },
];

export function DocsQuickstartPage() {
  return (
    <DocsArticle breadcrumb="Get Started" title="Quickstart" toc={toc} tocHeading="Next steps">
      <p className="docs-lead docs-quickstart-lead">
        Follow these steps to install Esi desk, connect your account, and open your first vault. You can do everything here
        on the web after sign-in; desk adds local folders and offline-friendly flows with Echo and Tinum.
      </p>

      <section className="docs-qstep" id="step-1" aria-labelledby="qstep-1-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            1
          </span>
          <h2 className="docs-qstep-title" id="qstep-1-title">
            Install Esi Desktop and sign in
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            Download the Windows installer from the download page, run it, then sign in with the same account you use on
            the web. Your vaults and API access stay in sync.
          </p>
          <div className="docs-quickstart-cta-row">
            <Link href="/download/desktop" className="docs-welcome-btn-outline docs-quickstart-download">
              Download Esi Desktop
            </Link>
          </div>
          <div className="docs-quickstart-accordion">
            <details className="docs-quickstart-details">
              <summary>Windows</summary>
              <p className="docs-prose docs-quickstart-details-body">
                Run the NSIS installer from the download page. After install, Esi opens to the Welcome screen — use{" "}
                <strong>Sign in</strong> to complete OAuth in your browser. If your org uses a proxy, configure{" "}
                <strong>Settings → Network</strong> in the desktop app.
              </p>
            </details>
            <details className="docs-quickstart-details">
              <summary>macOS</summary>
              <p className="docs-prose docs-quickstart-details-body">
                A signed macOS build is on the roadmap for this channel. For now, use the web app at your team&apos;s host
                or run from source in a dev environment. Check the changelog for release notes.
              </p>
            </details>
            <details className="docs-quickstart-details">
              <summary>Linux</summary>
              <p className="docs-prose docs-quickstart-details-body">
                Linux desktop packages are not distributed yet. Use the web app or{" "}
                <Link href="/docs/cli/overview" className="docs-inline-link">
                  CLI
                </Link>{" "}
                where available for headless workflows.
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
            Ask Esi to explain your vault
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            Open the <strong>composer</strong> (or agent panel) on the vault you care about. Use{" "}
            <kbd className="docs-kbd-inline">Ctrl</kbd> <span className="docs-kbd-plus">+</span>{" "}
            <kbd className="docs-kbd-inline">I</kbd> on Windows / Linux or{" "}
            <kbd className="docs-kbd-inline">⌘</kbd> <span className="docs-kbd-plus">+</span>{" "}
            <kbd className="docs-kbd-inline">I</kbd> on macOS when focus is in the editor to jump to the agent input.
          </p>
          <div className="docs-quickstart-prompt">
            <p className="docs-quickstart-prompt-text">
              Explain this vault. Point me to the main entry points, how state is stored, and where I should look for
              design history.
            </p>
            <Link href="/dashboard" className="docs-quickstart-try-btn">
              <span className="docs-quickstart-try-ico" aria-hidden>
                ↗
              </span>
              Try in Esi
            </Link>
          </div>
          <p className="docs-prose docs-quickstart-footlink">
            Want a deeper walkthrough? See{" "}
            <Link href="/docs/agent/overview" className="docs-inline-link">
              Agent overview
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="docs-qstep" id="step-3" aria-labelledby="qstep-3-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            3
          </span>
          <h2 className="docs-qstep-title" id="qstep-3-title">
            Make one small change
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            Stage a tiny edit or metadata tweak, write a short commit message, and push. Esi records the state so you can
            rewind or compare later.
          </p>
          <div className="docs-quickstart-prompt">
            <p className="docs-quickstart-prompt-text">
              Suggest three small, safe improvements in this vault. Explain tradeoffs and wait for me to pick one.
            </p>
            <Link href="/dashboard" className="docs-quickstart-try-btn">
              <span className="docs-quickstart-try-ico" aria-hidden>
                ↗
              </span>
              Try in Esi
            </Link>
          </div>
        </div>
      </section>

      <section className="docs-qstep" id="step-4" aria-labelledby="qstep-4-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            4
          </span>
          <h2 className="docs-qstep-title" id="qstep-4-title">
            Review and sync with your team
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            Open the project on the web to share context, review checkpoints, and align on what&apos;s merged. See{" "}
            <Link href="/docs/customizing/rules" className="docs-inline-link">
              Rules
            </Link>{" "}
            for persistent prompts and{" "}
            <Link href="/docs/agent/tools" className="docs-inline-link">
              Tools
            </Link>{" "}
            for how agents call your stack.
          </p>
        </div>
      </section>

      <section className="docs-qstep" id="step-5" aria-labelledby="qstep-5-title">
        <div className="docs-qstep-head">
          <span className="docs-qstep-badge" aria-hidden>
            5
          </span>
          <h2 className="docs-qstep-title" id="qstep-5-title">
            Use Plan Mode for bigger changes
          </h2>
        </div>
        <div className="docs-qstep-body">
          <p className="docs-prose">
            For larger refactors or multi-file work, switch the composer to a planning-style flow when available: the
            agent researches the vault, asks clarifying questions, and proposes a plan before applying edits.{" "}
            <kbd className="docs-kbd-inline">Shift</kbd> <span className="docs-kbd-plus">+</span>{" "}
            <kbd className="docs-kbd-inline">Tab</kbd> in the agent input toggles Plan Mode where supported.
          </p>
          <ol className="docs-quickstart-ol">
            <li>Research relevant files and prior states.</li>
            <li>Ask clarifying questions about requirements.</li>
            <li>Produce a written implementation plan.</li>
            <li>Wait for your approval before building.</li>
          </ol>
          <p className="docs-prose docs-quickstart-footlink">
            For a deeper walkthrough, see{" "}
            <Link href="/docs/agent/planning" className="docs-inline-link">
              Planning
            </Link>
            .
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
          <span className="docs-quickstart-next-desc">Echo, Orwrd, and Tinum — history, lineage, and the dial.</span>
        </Link>
        <Link href="/docs/customizing/rules" className="docs-quickstart-next-card">
          <span className="docs-quickstart-next-ico" aria-hidden>
            ≡
          </span>
          <span className="docs-quickstart-next-title">Rules</span>
          <span className="docs-quickstart-next-desc">Persistent instructions for your team and projects.</span>
        </Link>
        <Link href="/docs/get-started/models-pricing/tinum" className="docs-quickstart-next-card">
          <span className="docs-quickstart-next-ico" aria-hidden>
            <IcoSearch />
          </span>
          <span className="docs-quickstart-next-title">Tinum</span>
          <span className="docs-quickstart-next-desc">Scrub the Chronicle and restore any save.</span>
        </Link>
        <Link href="/docs/get-started/models-pricing/echo" className="docs-quickstart-next-card">
          <span className="docs-quickstart-next-ico" aria-hidden>
            <IcoPlan />
          </span>
          <span className="docs-quickstart-next-title">Echo</span>
          <span className="docs-quickstart-next-desc">Record Rhino history and open the same timeline on the web.</span>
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
function IcoList() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" strokeLinecap="round" />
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

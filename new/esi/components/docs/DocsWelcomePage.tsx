import Link from "next/link";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";
import { DocsWelcomeModels } from "./DocsWelcomeModels";

const toc = [
  { id: "start-here", label: "Start here" },
  { id: "what-you-can-do", label: "What you can do with Esi" },
  { id: "models", label: "Models" },
  { id: "ooo", label: "OOO & infrastructure" },
  { id: "more-resources", label: "More resources" },
];

export function DocsWelcomePage() {
  return (
    <DocsArticle breadcrumb="Get Started" title="Esi Documentation" toc={toc} tocHeading="Start here">
      <p className="docs-lead docs-welcome-lead">
        Esi is a design time machine for architecture and CAD. It remembers every save in a vault, lets you scrub history
        on web and desktop, branch without starting over, and restore any moment — so Rhino work, Studio scrubbing, and
        desk commits stay on one timeline.
      </p>

      <div className="docs-welcome-hero" aria-hidden="true">
        <div className="docs-welcome-hero-inner">
          <div className="docs-welcome-hero-glow" />
          <div className="docs-welcome-hero-mock">
            <div className="docs-welcome-hero-mock-chrome" />
            <div className="docs-welcome-hero-mock-body">
              <div className="docs-welcome-hero-mock-sidebar" />
              <div className="docs-welcome-hero-mock-editor" />
              <div className="docs-welcome-hero-mock-panel" />
            </div>
          </div>
        </div>
      </div>

      <h2 className="docs-welcome-section-title" id="start-here">
        Start here
      </h2>
      <div className="docs-welcome-start-grid">
        <Link href="/docs/get-started/quickstart" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconRocket />
          </span>
          <span className="docs-welcome-card-title">Get started</span>
          <span className="docs-welcome-card-desc">
            Install Esi desk, sign in, bind a folder, and open the same vault on web or desktop.
          </span>
        </Link>
        <Link href="/docs/get-started/models-pricing" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconLightbulb />
          </span>
          <span className="docs-welcome-card-title">Models</span>
          <span className="docs-welcome-card-desc">
            Echo records Rhino history. Orwrd branches lineage. Tinum is the time machine dial.
          </span>
        </Link>
        <Link href="/docs/get-started/changelog" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconSparkles />
          </span>
          <span className="docs-welcome-card-title">Changelog</span>
          <span className="docs-welcome-card-desc">What shipped recently across Studio, Echo, and Esi desk.</span>
        </Link>
      </div>

      <h2 className="docs-welcome-section-title docs-welcome-h2-rule" id="what-you-can-do">
        What you can do with Esi
      </h2>
      <div className="docs-welcome-feature-grid">
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconSearch />
          </span>
          <h3 className="docs-welcome-feature-title">Remember every save</h3>
          <p className="docs-welcome-feature-desc">
            Vault memory captures moments as you model — geometry, materials, and intent stay ordered on the Chronicle.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconMap />
          </span>
          <h3 className="docs-welcome-feature-title">Scrub the timeline</h3>
          <p className="docs-welcome-feature-desc">
            Drag the dial in Studio, jump to any checkpoint, and land a past moment without losing direction.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconBug />
          </span>
          <h3 className="docs-welcome-feature-title">Branch and rejoin</h3>
          <p className="docs-welcome-feature-desc">
            Peel off to explore a risky idea, inherit from a parent save, then rejoin the trunk — or fork with license.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconDiff />
          </span>
          <h3 className="docs-welcome-feature-title">Compare versions</h3>
          <p className="docs-welcome-feature-desc">
            Put two saves side by side, see what moved, and restore safely before you publish to collaborators.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconSliders />
          </span>
          <h3 className="docs-welcome-feature-title">Work in Rhino and on the web</h3>
          <p className="docs-welcome-feature-desc">
            Echo records in CAD; Studio and desk share the same vault id so History matches wherever you open it.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconLink />
          </span>
          <h3 className="docs-welcome-feature-title">Commit from disk</h3>
          <p className="docs-welcome-feature-desc">
            Pair a folder once with Esi desk. Commits and Rhino saves keep the Chronicle growing — even offline-first.
          </p>
        </div>
      </div>

      <DocsWelcomeModels />

      <h2 className="docs-welcome-section-title docs-welcome-h2-rule" id="ooo">
        OOO &amp; infrastructure
      </h2>
      <p className="docs-prose">
        Under the product sits <strong>OOO</strong> — memory infrastructure for vaults, commits, and the Chronicle. Read
        how Echo, Orwrd, and Tinum map onto modules and named bundles.
      </p>
      <div className="docs-welcome-start-grid">
        <Link href="/docs/ooo/overview" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconMap />
          </span>
          <span className="docs-welcome-card-title">OOO overview</span>
          <span className="docs-welcome-card-desc">Esi product layer, OOO engine, and the three models.</span>
        </Link>
        <Link href="/docs/ooo/infrastructure" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconSliders />
          </span>
          <span className="docs-welcome-card-title">Infrastructure</span>
          <span className="docs-welcome-card-desc">Module IDs, Echo bundles, and the Esi ↔ OOO feature map.</span>
        </Link>
        <Link href="/docs/ooo/vocabulary" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconDiff />
          </span>
          <span className="docs-welcome-card-title">Vocabulary</span>
          <span className="docs-welcome-card-desc">Vault, Chronicle, Jump, Branch, Merge — shared terms.</span>
        </Link>
      </div>

      <h2 className="docs-welcome-section-title docs-welcome-h2-rule" id="more-resources">
        More resources
      </h2>
      <div className="docs-welcome-resource-grid">
        <Link href="/download/desktop" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-ico" aria-hidden>
            <IconDownload />
          </span>
          <span className="docs-welcome-resource-title">Downloads</span>
          <span className="docs-welcome-resource-desc">Get Esi desk for Windows (x64) from the download page.</span>
        </Link>
        <Link href="/docs/api/overview" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-ico" aria-hidden>
            <IconLink />
          </span>
          <span className="docs-welcome-resource-title">API</span>
          <span className="docs-welcome-resource-desc">Engine manifest, session, and integrator endpoints.</span>
        </Link>
        <Link href="/docs/help" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-ico" aria-hidden>
            <IconHelp />
          </span>
          <span className="docs-welcome-resource-title">Help</span>
          <span className="docs-welcome-resource-desc">Vaults, models, billing, and troubleshooting for web and desk.</span>
        </Link>
        <a href="mailto:support@esi.design" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-ico" aria-hidden>
            <IconHeadset />
          </span>
          <span className="docs-welcome-resource-title">Support</span>
          <span className="docs-welcome-resource-desc">Account, billing, and studio questions — we reply by email.</span>
        </a>
      </div>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

function IconRocket() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M4.5 16.5c-1-4 2-9 7.5-11 5.5 2 8.5 7 7.5 11l-3.5 2-2-4.5-2.5 1.5v3l-2 1.5-2-4.5-2.5 1.5-2-3z" />
      <path d="M12 5.5l1 2" strokeLinecap="round" />
    </svg>
  );
}
function IconLightbulb() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M9 18h6M10 22h4M12 3a6 6 0 00-3 11.2V17h6v-2.8A6 6 0 0012 3z" strokeLinecap="round" />
    </svg>
  );
}
function IconSparkles() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M12 3l1.2 4.2L17 8.5l-3.8 1.3L12 14l-1.2-4.2L7 8.5l3.8-1.3L12 3z" strokeLinejoin="round" />
      <path d="M5 19l.7 2.3L8 22l-2.3.7L5 25l-.7-2.3L2 22l2.3-.7L5 19z" strokeLinejoin="round" />
    </svg>
  );
}
function IconSearch() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15 15l6 6" strokeLinecap="round" />
    </svg>
  );
}
function IconMap() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M9 4L3 7v13l6-3 6 3 6-3V4l-6 3-6-3z" strokeLinejoin="round" />
      <path d="M9 4v13" />
      <path d="M15 7v13" />
    </svg>
  );
}
function IconBug() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <ellipse cx="12" cy="13" rx="7" ry="5" />
      <path d="M5 13H2M22 13h-3M7 6L5 4M17 6l2-2M9 20l-1 2M15 20l1 2" strokeLinecap="round" />
    </svg>
  );
}
function IconDiff() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" strokeLinecap="round" />
    </svg>
  );
}
function IconSliders() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" strokeLinecap="round" />
    </svg>
  );
}
function IconLink() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M10 13a5 5 0 010-7l1-1a5 5 0 017 7l-1 1M14 11a5 5 0 010 7l-1 1a5 5 0 01-7-7l1-1" strokeLinecap="round" />
    </svg>
  );
}
function IconDownload() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M12 3v12m0 0l4-4m-4 4l-4-4M4 21h16" strokeLinecap="round" />
    </svg>
  );
}
function IconHelp() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 014.3 1.7c0 2-3 2.3-3 4.3M12 17h.01" strokeLinecap="round" />
    </svg>
  );
}
function IconHeadset() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M4 14v3a2 2 0 002 2h1M20 14v3a2 2 0 01-2 2h-1M4 14a8 8 0 0116 0M7 14v4M17 14v4" strokeLinecap="round" />
    </svg>
  );
}

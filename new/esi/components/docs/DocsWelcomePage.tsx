import Link from "next/link";
import { ESI_DESK } from "@/lib/copy/brand";
import { productPages } from "@/lib/product/product-pages";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";
import { DocsWelcomeModels } from "./DocsWelcomeModels";

const toc = [
  { id: "start-here", label: "Start here" },
  { id: "what-you-can-do", label: "What you can do" },
  { id: "models", label: "Models" },
  { id: "platform", label: "Platform" },
  { id: "more-resources", label: "More resources" },
];

export function DocsWelcomePage() {
  return (
    <DocsArticle breadcrumb="Get Started" title="Esi Documentation" toc={toc} tocHeading="Start here">
      <p className="docs-lead docs-welcome-lead">
        Esi is your design time machine for 2D and 3D creative work. It records meaningful saves in a vault,
        opens the same Chronicle in Studio and on {ESI_DESK}, and lets you scrub, branch, compare, and restore without
        losing the line.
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
          <span className="docs-welcome-card-title">Quickstart</span>
          <span className="docs-welcome-card-desc">
            Sign in, pair a folder with {ESI_DESK}, commit a checkpoint, and scrub Chronicle in Studio.
          </span>
        </Link>
        <Link href="/docs/get-started/models-pricing" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconLightbulb />
          </span>
          <span className="docs-welcome-card-title">Models</span>
          <span className="docs-welcome-card-desc">
            {productPages.echo.name} (past → present), {productPages.orwrd.name} (present → future),{" "}
            {productPages.inum.name} (multi-universe scrub).
          </span>
        </Link>
        <Link href="/changelog" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconSparkles />
          </span>
          <span className="docs-welcome-card-title">Changelog</span>
          <span className="docs-welcome-card-desc">
            What shipped recently across Studio, desk, and {DOOD_NAME}.
          </span>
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
            Each save becomes a checkpoint on the Chronicle labels, previews, and restore points stay in order.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconMap />
          </span>
          <h3 className="docs-welcome-feature-title">Scrub the Chronicle</h3>
          <p className="docs-welcome-feature-desc">
            Drag the dial in Studio, jump to any past moment, and land it without losing direction.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconBug />
          </span>
          <h3 className="docs-welcome-feature-title">Branch and rejoin</h3>
          <p className="docs-welcome-feature-desc">
            Peel off a line, explore, then merge back both paths stay. Nothing silent gets overwritten.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconDiff />
          </span>
          <h3 className="docs-welcome-feature-title">Compare versions</h3>
          <p className="docs-welcome-feature-desc">
            Put two checkpoints side by side with previews and metadata so you know what moved.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconSliders />
          </span>
          <h3 className="docs-welcome-feature-title">Work across surfaces</h3>
          <p className="docs-welcome-feature-desc">
            Studio on the web, {ESI_DESK} on Windows, and {DOOD_NAME} for Rhino share one vault and one History dial.
          </p>
        </div>
        <div className="docs-welcome-feature-card">
          <span className="docs-welcome-feature-ico" aria-hidden>
            <IconLink />
          </span>
          <h3 className="docs-welcome-feature-title">Commit from disk</h3>
          <p className="docs-welcome-feature-desc">
            Pair a project folder once. Desk watches saves and keeps the vault in sync even offline-first.
          </p>
        </div>
      </div>

      <DocsWelcomeModels />

      <h2 className="docs-welcome-section-title docs-welcome-h2-rule" id="platform">
        Platform
      </h2>
      <p className="docs-prose">
        Public docs describe what you can do in product. Deeper engine contracts stay private partners can request a
        technical review by email.
      </p>
      <div className="docs-welcome-start-grid">
        <Link href="/docs/ooo/overview" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconMap />
          </span>
          <span className="docs-welcome-card-title">How Esi remembers</span>
          <span className="docs-welcome-card-desc">Vault memory and the three models product view.</span>
        </Link>
        <Link href="/docs/ooo/infrastructure" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconSliders />
          </span>
          <span className="docs-welcome-card-title">Platform</span>
          <span className="docs-welcome-card-desc">Timeline, lanes, sync, branch, and restore as you use them.</span>
        </Link>
        <Link href="/docs/ooo/vocabulary" className="docs-welcome-start-card">
          <span className="docs-welcome-card-ico" aria-hidden>
            <IconDiff />
          </span>
          <span className="docs-welcome-card-title">Glossary</span>
          <span className="docs-welcome-card-desc">Vault, Chronicle, lane, merge room, time machine.</span>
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
          <span className="docs-welcome-resource-title">Download {ESI_DESK}</span>
          <span className="docs-welcome-resource-desc">Windows (x64) installer for local folder pairing.</span>
        </Link>
        <Link href="/echo" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-ico" aria-hidden>
            <IconLink />
          </span>
          <span className="docs-welcome-resource-title">{DOOD_NAME} for Rhino</span>
          <span className="docs-welcome-resource-desc">Set up live capture for Rhino 7 &amp; 8.</span>
        </Link>
        <Link href="/pricing" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-ico" aria-hidden>
            <IconHelp />
          </span>
          <span className="docs-welcome-resource-title">Pricing</span>
          <span className="docs-welcome-resource-desc">Free, Pro beta, and upcoming tiers.</span>
        </Link>
        <Link href="/docs/help" className="docs-welcome-resource-card">
          <span className="docs-welcome-resource-ico" aria-hidden>
            <IconHeadset />
          </span>
          <span className="docs-welcome-resource-title">Help</span>
          <span className="docs-welcome-resource-desc">Account, billing, and support email.</span>
        </Link>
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

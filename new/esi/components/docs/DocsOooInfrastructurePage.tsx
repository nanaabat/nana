import Link from "next/link";
import { ESI_DESK } from "@/lib/copy/brand";
import { productPages } from "@/lib/product/product-pages";
import { DOOD_NAME } from "@/lib/ooo/dood";
import { DocsArticle } from "./DocsArticle";
import { DocsFooterStrip } from "./DocsFooterStrip";

const toc = [
  { id: "experience", label: "What you experience" },
  { id: "lanes", label: "Lanes" },
  { id: "models", label: "Models" },
  { id: "sync", label: "Sync & devices" },
  { id: "trust", label: "Trust & privacy" },
];

export function DocsOooInfrastructurePage() {
  return (
    <DocsArticle breadcrumb="Platform" title="Platform" toc={toc}>
      <p className="docs-lead">
        Esi keeps design history available wherever you work. This page describes the experience not internal engine
        machinery.
      </p>

      <h2 id="experience">What you experience</h2>
      <ul className="docs-pricing-ul">
        <li>
          <strong>Vault timeline</strong> saves become checkpoints on the Chronicle.
        </li>
        <li>
          <strong>Folder pairing</strong> {ESI_DESK} and connectors stay linked to the same vault.
        </li>
        <li>
          <strong>File memory</strong> primary files and previews travel with each state so compare and restore work
          for creative binaries.
        </li>
        <li>
          <strong>Time machine</strong> scrub history and land a past moment safely.
        </li>
        <li>
          <strong>Branch &amp; merge</strong> explore in parallel; merge is a human-reviewed act in merge room.
        </li>
        <li>
          <strong>Export &amp; restore</strong> pull exact files from any checkpoint.
        </li>
      </ul>

      <h2 id="lanes">Lanes</h2>
      <p className="docs-prose">
        Commits carry a lane so 2D and 3D work stay organized: <strong>model</strong>, <strong>drawings</strong>,{" "}
        <strong>presentation</strong>, or <strong>other</strong>. The tool can change; the lane stays the workstream.
      </p>

      <h2 id="models">Models</h2>
      <p className="docs-prose">
        <Link href="/docs/get-started/models-pricing/echo" className="docs-inline-link">
          {productPages.echo.name}
        </Link>
        ,{" "}
        <Link href="/docs/get-started/models-pricing/orwrd" className="docs-inline-link">
          {productPages.orwrd.name}
        </Link>
        , and{" "}
        <Link href="/docs/get-started/models-pricing/inum" className="docs-inline-link">
          {productPages.inum.name}
        </Link>{" "}
        are the product faces of that memory. They share one vault; each focuses on a different job.
      </p>

      <h2 id="sync">Sync &amp; devices</h2>
      <p className="docs-prose">
        Sign in once. Studio, {ESI_DESK}, and {DOOD_NAME} for Rhino use the same account. Keep your usual local saves
        cloud
        pauses should not put your design file at risk.
      </p>

      <h2 id="trust">Trust &amp; privacy</h2>
      <p className="docs-prose">
        We publish enough for studios to adopt Esi with confidence. Protocols, storage layouts, and engine registries are
        not part of the public docs. For enterprise or partner technical review, email{" "}
        <a href="mailto:support@esi.design" className="docs-inline-link">
          support@esi.design
        </a>
        .
      </p>
      <p className="docs-prose">
        Related:{" "}
        <Link href="/docs/ooo/overview" className="docs-inline-link">
          How Esi remembers
        </Link>
        ,{" "}
        <Link href="/docs/ooo/vocabulary" className="docs-inline-link">
          Glossary
        </Link>
        ,{" "}
        <Link href="/docs/help" className="docs-inline-link">
          Help
        </Link>
        .
      </p>

      <DocsFooterStrip />
    </DocsArticle>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { OOO_CONNECT_COPY } from "@/lib/ooo/chronicle-identity";

type UrlMode = "web" | "id";

type VaultQuickSetupProps = {
  vaultTitle: string;
  vaultId: string;
  webOrigin: string;
  vaultUrl: string;
  ownerLabel: string;
  slug: string;
};

function CodeBlock({
  id,
  title,
  code,
  copied,
  onCopy,
}: {
  id: string;
  title: string;
  code: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="mt-4 rounded-lg border border-[var(--esi-border)] bg-[#0d0d0f]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2">
        <p className="text-xs font-medium text-[var(--esi-text-muted)]">{title}</p>
        <Button
          type="button"
          variant="secondary"
          className="h-7 text-xs"
          onClick={onCopy}
          aria-describedby={id}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre
        id={id}
        className="max-h-[min(360px,50vh)] overflow-x-auto overflow-y-auto p-3 font-mono text-[11px] leading-relaxed text-[#d4d4d8]"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * OOO Connect — Rhino/Desktop binds the folder via .ooo/config.json.
 * Manual web upload is only for legacy imports without OOO History.
 */
export function VaultQuickSetup({
  vaultTitle,
  vaultId,
  webOrigin,
  vaultUrl,
  ownerLabel,
  slug,
}: VaultQuickSetupProps) {
  const [urlMode, setUrlMode] = useState<UrlMode>("web");
  const [linkCopied, setLinkCopied] = useState(false);
  const [block1Copied, setBlock1Copied] = useState(false);
  const [block2Copied, setBlock2Copied] = useState(false);

  const displayValue = urlMode === "web" ? vaultUrl : vaultId;

  const newFolderSnippet = useMemo(
    () =>
      [
        `# Optional — CLI instead of OooConnect`,
        `mkdir "${slug.replace(/"/g, '\\"')}" && cd "${slug.replace(/"/g, '\\"')}"`,
        `ooo init --web-origin ${webOrigin}`,
        `# Set vault.id in .ooo/config.json:`,
        `#   "vault": { "id": "${vaultId}", "title": "${vaultTitle.replace(/"/g, '\\"')}", "slug": "${slug}" }`,
      ].join("\n"),
    [vaultId, vaultTitle, webOrigin, slug],
  );

  const existingFolderSnippet = useMemo(
    () =>
      [
        `# Existing folder — prefer OooConnect in Rhino (writes config for you)`,
        `cd path/to/your/folder`,
        `# Manual fallback: set vault.id in .ooo/config.json`,
        `"id": "${vaultId}"`,
      ].join("\n"),
    [vaultId],
  );

  const copyDisplay = useCallback(() => {
    void navigator.clipboard.writeText(displayValue).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  }, [displayValue]);

  const copyBlock1 = useCallback(() => {
    void navigator.clipboard.writeText(newFolderSnippet).then(() => {
      setBlock1Copied(true);
      setTimeout(() => setBlock1Copied(false), 2000);
    });
  }, [newFolderSnippet]);

  const copyBlock2 = useCallback(() => {
    void navigator.clipboard.writeText(existingFolderSnippet).then(() => {
      setBlock2Copied(true);
      setTimeout(() => setBlock2Copied(false), 2000);
    });
  }, [existingFolderSnippet]);

  return (
    <section
      id="connect"
      className="scroll-mt-24 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5"
      aria-labelledby="vault-connect-heading"
    >
      <h2 id="vault-connect-heading" className="text-lg font-semibold text-[var(--esi-text)]">
        OOO Connect
      </h2>
      <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
        {OOO_CONNECT_COPY.bind} Same vault id on every machine — PC1, PC2, Rhino, and this web
        timeline stay in sync.
      </p>

      <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text-muted)]">
        <li>
          <Link href="/get-ooo" className="font-medium text-[var(--esi-accent)] hover:underline">
            Install Echo &amp; authorize this PC
          </Link>
        </li>
        <li>
          In Rhino: open your saved <code className="rounded bg-[var(--esi-bg)] px-1 text-xs">.3dm</code>{" "}
          → run <code className="rounded bg-[var(--esi-bg)] px-1 text-xs">OooConnect</code> and pick
          this vault (<strong className="text-[var(--esi-text)]">{vaultTitle}</strong>).
        </li>
        <li>OOO History rows sync to the Chronicle — no separate folder pairing step.</li>
      </ol>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href="/get-ooo"
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)] hover:bg-[var(--esi-accent-hover)]"
        >
          Connect in Rhino
        </Link>
        <Link
          href="#legacy-upload"
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] hover:bg-[var(--esi-surface-elevated)]"
        >
          Legacy web upload
        </Link>
      </div>

      <div className="mt-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
          Vault id (already in Connect manifest)
        </p>
        <div className="mt-2 inline-flex rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] p-0.5">
          <button
            type="button"
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
              urlMode === "web"
                ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                : "text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
            }`}
            onClick={() => setUrlMode("web")}
          >
            Web
          </button>
          <button
            type="button"
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
              urlMode === "id"
                ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                : "text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
            }`}
            onClick={() => setUrlMode("id")}
          >
            Vault ID
          </button>
        </div>
        <p className="mt-1 text-[11px] text-[var(--esi-text-muted)]">
          {ownerLabel} / {slug}
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <code className="block max-w-full flex-1 break-all rounded-lg border border-[var(--esi-border)] bg-[#0d0d0f] px-3 py-2 font-mono text-xs text-[#e4e4e7]">
            {displayValue}
          </code>
          <Button
            type="button"
            variant="secondary"
            className="shrink-0 self-start text-xs sm:text-sm"
            onClick={copyDisplay}
          >
            {linkCopied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>

      <p className="mt-6 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] px-3 py-2 text-sm text-[var(--esi-text-muted)]">
        {OOO_CONNECT_COPY.legacyUpload}
      </p>

      <details className="mt-6 text-sm text-[var(--esi-text-muted)]">
        <summary className="cursor-pointer font-medium text-[var(--esi-text)]">
          Advanced — CLI or manual config.json
        </summary>
        <p className="mt-2 text-xs">
          Only if you cannot run OooConnect. Prefer Connect — it writes{" "}
          <code className="rounded bg-[var(--esi-bg)] px-1">.ooo/config.json</code> for you.
        </p>
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-[var(--esi-text)]">New folder (CLI)</h3>
          <CodeBlock
            id="ooo-new-folder"
            title="Terminal"
            code={newFolderSnippet}
            copied={block1Copied}
            onCopy={copyBlock1}
          />
        </div>
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-[var(--esi-text)]">Existing folder (manual id)</h3>
          <CodeBlock
            id="ooo-existing"
            title="Terminal"
            code={existingFolderSnippet}
            copied={block2Copied}
            onCopy={copyBlock2}
          />
        </div>
        <div className="mt-6 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] p-4">
          <h3 className="text-sm font-semibold text-[var(--esi-text)]">Esi Desktop</h3>
          <p className="mt-2 text-xs">
            Desktop uses the same Connect manifest. Sign in, select this vault, run Connect on the
            folder — it writes the same <code className="rounded bg-[var(--esi-surface-elevated)] px-1 text-xs">.ooo/config.json</code>{" "}
            anchor. No separate “link folder” step beyond Connect.
          </p>
        </div>
      </details>
    </section>
  );
}

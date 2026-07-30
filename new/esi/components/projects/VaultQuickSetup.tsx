"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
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
    <div className="mt-4 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--esi-border-subtle)] px-3 py-2">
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
        className="max-h-[min(360px,50vh)] overflow-x-auto overflow-y-auto p-3 font-mono text-[11px] leading-relaxed text-[var(--esi-text)]"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

/** Advanced empty-vault setup: GOS first, Echo History optional. */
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
  const [gosCopied, setGosCopied] = useState(false);

  const displayValue = urlMode === "web" ? vaultUrl : vaultId;

  const gosSnippet = useMemo(
    () =>
      [
        `# GOS CLI (after /gos/setup)`,
        `gos init --vault ${vaultId}`,
        `# Then Seal sheets from Desktop or: gos seal`,
      ].join("\n"),
    [vaultId],
  );

  const newFolderSnippet = useMemo(
    () =>
      [
        `# Optional Echo CLI (Rhino History)`,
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
        `# Existing folder: prefer OooConnect in Rhino`,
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

  const copyGos = useCallback(() => {
    void navigator.clipboard.writeText(gosSnippet).then(() => {
      setGosCopied(true);
      setTimeout(() => setGosCopied(false), 2000);
    });
  }, [gosSnippet]);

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
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
        {GOS_VAULT_COPY.eyebrow}
      </p>
      <h2 id="vault-connect-heading" className="text-lg font-semibold text-[var(--esi-text)]">
        {GOS_VAULT_COPY.emptyTitle}
      </h2>
      <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
        Open <strong className="text-[var(--esi-text)]">{vaultTitle}</strong> in Desktop and Bind
        the folder where you already work. Saved files become sheets. Only a human Seal creates a
        GOS moment on Chronicle.
      </p>

      <ul className="mt-4 space-y-1 text-xs text-[var(--esi-text-muted)]" aria-label="Make glossary">
        <li>{GOS_VAULT_COPY.glossarySave}</li>
        <li>{GOS_VAULT_COPY.glossarySeal}</li>
        <li>{GOS_VAULT_COPY.glossaryBranch}</li>
      </ul>

      <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text-muted)]">
        <li>
          Open this vault in Desktop (install from Download if needed), then choose{" "}
          <strong className="text-[var(--esi-text)]">Bind folder</strong>.
        </li>
        <li>Save normally in CAD. Sheets show up in the vault map.</li>
        <li>
          When ready, Seal from Desktop or the{" "}
          <Link href={GOS_VAULT_COPY.cliHref} className="font-medium text-[var(--esi-accent)] hover:underline">
            GOS CLI
          </Link>
          .
        </li>
      </ol>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={GOS_VAULT_COPY.desktopHref}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)] hover:bg-[var(--esi-accent-hover)]"
        >
          {GOS_VAULT_COPY.openDesktopCta}
        </Link>
        <Link
          href={GOS_VAULT_COPY.desktopHref}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] hover:bg-[var(--esi-bg)]"
        >
          {GOS_VAULT_COPY.desktopCta}
        </Link>
        <Link
          href={GOS_VAULT_COPY.cliHref}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] hover:bg-[var(--esi-bg)]"
        >
          {GOS_VAULT_COPY.cliCta}
        </Link>
        <Link
          href="#add-to-chronicle"
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
        >
          Web seed
        </Link>
      </div>
      <p className="mt-3 text-xs text-[var(--esi-text-muted)]">{GOS_VAULT_COPY.inviteHint}</p>

      <div className="mt-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
          Vault id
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
          <code className="block max-w-full flex-1 break-all rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] px-3 py-2 font-mono text-xs text-[var(--esi-text)]">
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

      <CodeBlock
        id="gos-cli-init"
        title="GOS CLI"
        code={gosSnippet}
        copied={gosCopied}
        onCopy={copyGos}
      />

      <details className="mt-6 text-sm text-[var(--esi-text-muted)]">
        <summary className="cursor-pointer font-medium text-[var(--esi-text)]">
          {GOS_VAULT_COPY.advancedEcho}
        </summary>
        <p className="mt-2 text-xs">{OOO_CONNECT_COPY.bind}</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs">
          <li>
            <Link href="/get-ooo" className="font-medium text-[var(--esi-accent)] hover:underline">
              Install Echo and authorize this PC
            </Link>
          </li>
          <li>
            In Rhino: open your saved{" "}
            <code className="rounded bg-[var(--esi-bg)] px-1">.3dm</code> → run{" "}
            <code className="rounded bg-[var(--esi-bg)] px-1">OooConnect</code> and pick this vault.
          </li>
          <li>OOO History rows sync to the Chronicle.</li>
        </ol>
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-[var(--esi-text)]">New folder (Echo CLI)</h3>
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
      </details>
    </section>
  );
}

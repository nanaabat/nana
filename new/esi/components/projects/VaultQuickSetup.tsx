"use client";

import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";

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
 * OOO quick setup: vault address, optional `ooo init`, and Esi Desktop folder bind.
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
        `# New folder — OOO local anchor (optional CLI; Esi Desktop can link instead)`,
        `mkdir "${slug.replace(/"/g, '\\"')}" && cd "${slug.replace(/"/g, '\\"')}"`,
        ``,
        `# Install CLI: cd packages/ooo-cli && npm install -g .`,
        `ooo init --web-origin ${webOrigin}`,
        ``,
        `# Open .ooo/config.json and set vault.id (and optional title/slug):`,
        `#   "vault": { "id": "${vaultId}", "title": "...", "slug": "${slug}" }`,
        ``,
        `# First state: web composer below, or Esi Desktop commit panel.`,
      ].join("\n"),
    [vaultId, webOrigin, slug]
  );

  const existingFolderSnippet = useMemo(
    () =>
      [
        `# Existing project folder`,
        `cd path/to/your/folder`,
        ``,
        `# If .ooo/config.json does not exist yet:`,
        `ooo init --web-origin ${webOrigin}`,
        ``,
        `# If it already exists, ooo init will refuse — open .ooo/config.json and set vault.id:`,
        `"id": "${vaultId}"`,
        ``,
        `# Link the same folder in Esi Desktop (sign in → select vault → link folder).`,
      ].join("\n"),
    [vaultId, webOrigin]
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

  const scrollDesktop = useCallback(() => {
    document.getElementById("esi-desktop-setup")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  return (
    <section
      className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5"
      aria-labelledby="vault-quick-setup-heading"
    >
      <h2
        id="vault-quick-setup-heading"
        className="text-lg font-semibold text-[var(--esi-text)]"
      >
        OOO quick setup
      </h2>
      <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
        Your vault is ready. Use the <strong className="text-[var(--esi-text)]">web URL</strong>{" "}
        or <strong className="text-[var(--esi-text)]">OOO CLI</strong> (
        <code className="rounded bg-[var(--esi-bg)] px-1 text-xs">ooo</code>) to bind a local
        folder to this vault, then record your first state in the Chronicle.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" className="text-sm" onClick={scrollDesktop}>
          Set up in Esi Desktop
        </Button>
        <span className="self-center text-xs text-[var(--esi-text-muted)]">
          or follow the terminal steps below
        </span>
      </div>

      <div className="mt-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
          Remote vault address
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

      <p className="mt-6 text-sm text-[var(--esi-text-muted)]">
        Get started by{" "}
        <strong className="text-[var(--esi-text)]">creating a file in the browser</strong>{" "}
        (commit composer below),{" "}
        <strong className="text-[var(--esi-text)]">uploading an existing file</strong>, or
        using the CLI. We recommend adding a README in your design workspace; OOO stores{" "}
        <code className="rounded bg-[var(--esi-bg)] px-1 text-xs">.ooo/config.json</code> for
        the local anchor.
      </p>

      <div className="mt-8">
        <h3 className="text-sm font-semibold text-[var(--esi-text)]">
          …or create a new folder on the command line
        </h3>
        <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
          Uses the <code className="rounded bg-[var(--esi-bg)] px-1">ooo</code> CLI (
          <code className="rounded bg-[var(--esi-bg)] px-1">packages/ooo-cli</code> in the Esi
          codebase). Run <code className="rounded bg-[var(--esi-bg)] px-1">ooo help</code> for
          commands.
        </p>
        <CodeBlock
          id="ooo-new-folder"
          title="Terminal"
          code={newFolderSnippet}
          copied={block1Copied}
          onCopy={copyBlock1}
        />
      </div>

      <div className="mt-8">
        <h3 className="text-sm font-semibold text-[var(--esi-text)]">
          …or point an existing folder at this vault
        </h3>
        <CodeBlock
          id="ooo-existing"
          title="Terminal"
          code={existingFolderSnippet}
          copied={block2Copied}
          onCopy={copyBlock2}
        />
      </div>

      <div
        id="esi-desktop-setup"
        className="mt-8 scroll-mt-24 rounded-lg border border-[var(--esi-border)] bg-[var(--esi-bg)] p-4"
      >
        <h3 className="text-sm font-semibold text-[var(--esi-text)]">Esi Desktop</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text-muted)]">
          <li>
            Install and run <strong className="text-[var(--esi-text)]">Esi Desktop</strong>{" "}
            (<code className="rounded bg-[var(--esi-surface-elevated)] px-1 text-xs">
              new/desktop
            </code>
            : <code className="rounded bg-[var(--esi-surface-elevated)] px-1 text-xs">npm run dev</code>
            ).
          </li>
          <li>
            Sign in with the <strong className="text-[var(--esi-text)]">same account</strong>{" "}
            as this browser session.
          </li>
          <li>
            <strong className="text-[var(--esi-text)]">Refresh vaults</strong>, select this
            vault, then <strong className="text-[var(--esi-text)]">link</strong> your local
            project folder.
          </li>
          <li>
            Use the commit panel to push; states appear in this vault&apos;s Chronicle on the
            web.
          </li>
        </ol>
      </div>
    </section>
  );
}


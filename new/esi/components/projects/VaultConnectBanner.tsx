"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";

type VaultConnectBannerProps = {
  vaultTitle: string;
  vaultId: string;
  variant?: "compact" | "full";
};

/** Empty vault: GOS-first Seal path; Echo History stays under Advanced setup. */
export function VaultConnectBanner({ vaultTitle, vaultId, variant = "compact" }: VaultConnectBannerProps) {
  const isFull = variant === "full";
  const [idCopied, setIdCopied] = useState(false);

  const copyVaultId = useCallback(() => {
    void navigator.clipboard.writeText(vaultId).then(() => {
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 2000);
    });
  }, [vaultId]);

  return (
    <section
      id="connect"
      className="scroll-mt-24 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5"
      aria-labelledby="vault-connect-heading"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
        {GOS_VAULT_COPY.eyebrow}
      </p>
      <h2 id="vault-connect-heading" className="mt-1 text-lg font-semibold text-[var(--esi-text)]">
        {GOS_VAULT_COPY.emptyTitle}
      </h2>
      <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
        <strong className="text-[var(--esi-text)]">{vaultTitle}</strong>
        {" is ready. Open Desktop, Bind your working folder, then Seal when a sheet is ready. "}
        {GOS_VAULT_COPY.glossarySave}. {GOS_VAULT_COPY.glossarySeal}.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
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
        <button
          type="button"
          onClick={copyVaultId}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] hover:bg-[var(--esi-bg)]"
        >
          {idCopied ? "Vault id copied" : "Copy vault id"}
        </button>
        <Link
          href={`/projects/${vaultId}#add-to-chronicle`}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
        >
          Web seed
        </Link>
      </div>
      <p className="mt-3 text-xs text-[var(--esi-text-muted)]">{GOS_VAULT_COPY.inviteHint}</p>

      {isFull ? (
        <p className="mt-4 text-xs text-[var(--esi-text-muted)]">
          Optional: Echo History via OooConnect in Rhino for automatic timelines.{" "}
          <Link href={`/projects/${vaultId}?setup=1#connect`} className="text-[var(--esi-accent)] hover:underline">
            {GOS_VAULT_COPY.advancedEcho}
          </Link>
        </p>
      ) : (
        <p className="mt-4 text-xs text-[var(--esi-text-muted)]">
          Vault id <code className="rounded bg-[var(--esi-bg)] px-1">{vaultId}</code>.{" "}
          <Link href={`/projects/${vaultId}?setup=1#connect`} className="text-[var(--esi-accent)] hover:underline">
            Advanced setup
          </Link>
          {" · "}
          <Link href="/get-ooo" className="text-[var(--esi-accent)] hover:underline">
            Echo / Rhino
          </Link>
        </p>
      )}
    </section>
  );
}

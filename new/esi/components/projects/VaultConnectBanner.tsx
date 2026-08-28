"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";

type VaultConnectBannerProps = {
  vaultTitle: string;
  vaultId: string;
  variant?: "compact" | "full";
};

/** Empty vault: one CTA to Desktop; advanced setup is opt-in. */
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
      className="scroll-mt-24 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4"
      aria-labelledby="vault-connect-heading"
    >
      <h2 id="vault-connect-heading" className="text-base font-semibold text-[var(--esi-text)]">
        {GOS_VAULT_COPY.emptyTitle}
      </h2>
      <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
        <strong className="text-[var(--esi-text)]">{vaultTitle}</strong>
        {" · bind a folder in Desktop, then Seal when a sheet is ready."}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href={GOS_VAULT_COPY.desktopHref}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)] hover:bg-[var(--esi-accent-hover)]"
        >
          {GOS_VAULT_COPY.openDesktopCta}
        </Link>
        <button
          type="button"
          onClick={copyVaultId}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] hover:bg-[var(--esi-bg)]"
        >
          {idCopied ? "Copied" : "Copy vault id"}
        </button>
        {isFull ? null : (
          <Link
            href={`/projects/${vaultId}?setup=1#connect`}
            className="inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
          >
            Advanced
          </Link>
        )}
      </div>
    </section>
  );
}

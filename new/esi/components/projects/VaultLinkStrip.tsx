"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/Button";

type VaultLinkStripProps = {
  vaultUrl: string;
  vaultId: string;
};

/** Compact copy helpers once the vault has states (full quick setup is hidden). */
export function VaultLinkStrip({ vaultUrl, vaultId }: VaultLinkStripProps) {
  const [urlCopied, setUrlCopied] = useState(false);
  const [idCopied, setIdCopied] = useState(false);

  const copyUrl = useCallback(() => {
    void navigator.clipboard.writeText(vaultUrl).then(() => {
      setUrlCopied(true);
      setTimeout(() => setUrlCopied(false), 2000);
    });
  }, [vaultUrl]);

  const copyId = useCallback(() => {
    void navigator.clipboard.writeText(vaultId).then(() => {
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 2000);
    });
  }, [vaultId]);

  return (
    <div className="mt-6 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-4">
      <p className="text-sm font-medium text-[var(--esi-text)]">OOO Connect</p>
      <p className="mt-1 text-xs text-[var(--esi-text-muted)]">
        Vault id for Connect manifest. Connect (dc) writes this into .ooo/config.json.
      </p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="min-w-0 flex-1">
          <code className="block break-all rounded-lg bg-[var(--esi-bg)] px-2 py-1.5 text-xs text-[var(--esi-text)]">
            {vaultUrl}
          </code>
          <Button type="button" variant="secondary" className="mt-2 text-xs" onClick={copyUrl}>
            {urlCopied ? "Copied" : "Copy URL"}
          </Button>
        </div>
        <div className="min-w-0 flex-1">
          <code className="block break-all rounded-lg bg-[var(--esi-bg)] px-2 py-1.5 text-xs text-[var(--esi-text)]">
            {vaultId}
          </code>
          <Button type="button" variant="secondary" className="mt-2 text-xs" onClick={copyId}>
            {idCopied ? "Copied" : "Copy vault ID"}
          </Button>
        </div>
      </div>
    </div>
  );
}

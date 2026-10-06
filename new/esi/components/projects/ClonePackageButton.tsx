"use client";

import { useState } from "react";
import { VaultIconButton } from "@/components/vault/VaultIconButton";
import { VaultCloneIcon } from "@/components/vault/VaultActionIcons";
import { downloadVaultPackage } from "@/lib/ooo/chronicle-exact-download";

/** Member cold-start: CAD tip plus vault bind sidecar (person, team, or company share). */
export function ClonePackageButton({
  projectId,
  iconOnly = false,
}: {
  projectId: string;
  iconOnly?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onClone() {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const message = await downloadVaultPackage(projectId);
      setNote(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not download this vault.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={iconOnly ? undefined : "esi-vault-clone-pkg"}>
      {iconOnly ? (
        <VaultIconButton
          label={busy ? "Downloading vault" : "Download vault"}
          icon={<VaultCloneIcon />}
          title="Download this sheet plus the vault bind so Connect rejoins the same vault"
          disabled={busy}
          onClick={() => void onClone()}
        />
      ) : (
        <button
          type="button"
          className="esi-vault-desk__btn"
          disabled={busy}
          onClick={() => void onClone()}
          title="Download this sheet plus the vault bind so Connect rejoins the same vault"
        >
          {busy ? "Downloading..." : "Download vault"}
        </button>
      )}
      {!iconOnly && note ? (
        <p className="esi-vault-desk__hint" role="status">
          {note}
        </p>
      ) : null}
      {!iconOnly && error ? <p className="esi-vault-hub__warn">{error}</p> : null}
    </div>
  );
}

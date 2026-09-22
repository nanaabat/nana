"use client";

import { useState } from "react";
import { EsiAskPanel } from "@/components/ooo/EsiAskPanel";
import { ESI_GLOBAL_VAULT_ID } from "@/lib/ooo/client-storage";
import { VaultIconButton } from "@/components/vault/VaultIconButton";
import { VaultAskIcon } from "@/components/vault/VaultActionIcons";

type TimeMachineAskButtonProps = {
  projectId?: string;
  className?: string;
  iconOnly?: boolean;
  showLabel?: boolean;
};

export function TimeMachineAskButton({
  projectId = ESI_GLOBAL_VAULT_ID,
  className = "esi-workspace__cta",
  iconOnly = false,
  showLabel = false,
}: TimeMachineAskButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {iconOnly ? (
        <VaultIconButton
          label="Ask"
          icon={<VaultAskIcon />}
          title="Ask about this vault"
          showLabel={showLabel}
          onClick={() => setOpen(true)}
        />
      ) : (
        <button
          type="button"
          className={className}
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
        >
          Ask
        </button>
      )}
      {open ? (
        <EsiAskPanel open={open} onClose={() => setOpen(false)} projectId={projectId} />
      ) : null}
    </>
  );
}

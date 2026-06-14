"use client";

import { useState } from "react";
import { EsiAskPanel } from "@/components/ooo/EsiAskPanel";
import { ESI_GLOBAL_VAULT_ID } from "@/lib/ooo/client-storage";

type TimeMachineAskButtonProps = {
  projectId?: string;
  className?: string;
};

export function TimeMachineAskButton({
  projectId = ESI_GLOBAL_VAULT_ID,
  className = "esi-workspace__cta",
}: TimeMachineAskButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        Ask
      </button>
      {open ? (
        <EsiAskPanel open={open} onClose={() => setOpen(false)} projectId={projectId} />
      ) : null}
    </>
  );
}

"use client";

import { TimeMachineEngineDial } from "@/components/studio/TimeMachineEngineDial";
import type { OooEngineProfile } from "@/lib/ooo/engine-profiles";
import { ESI_GLOBAL_VAULT_ID } from "@/lib/ooo/client-storage";

type TimeMachineEngineControlProps = {
  projectId?: string;
  layout?: "bezel" | "inline" | "opening";
  showAsk?: boolean;
  onEngineChange?: (profile: OooEngineProfile) => void;
};

/** @deprecated Prefer TimeMachineEngineDial directly on the machine bezel / dial. */
export function TimeMachineEngineControl({
  projectId = ESI_GLOBAL_VAULT_ID,
  layout = "bezel",
  onEngineChange,
}: TimeMachineEngineControlProps) {
  const variant = layout === "bezel" ? "bezel" : layout === "opening" ? "opening" : "inline";
  return (
    <TimeMachineEngineDial projectId={projectId} variant={variant} onChange={onEngineChange} />
  );
}

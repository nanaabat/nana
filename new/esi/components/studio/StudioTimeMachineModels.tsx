"use client";

import { useState } from "react";
import { HostModelsHub } from "@/components/models/HostModelsHub";
import { TimeMachineCockpit } from "@/components/studio/TimeMachineCockpit";
import type { StudioVaultChronicle } from "@/lib/db/states";
import type { ProjectWithMeta } from "@/types/project";
import "@/components/models/host-model-switcher.css";

type Mode = "time_machine" | "ooo_models";

type StudioTimeMachineModelsProps = {
  projects: ProjectWithMeta[];
  demoVaults?: StudioVaultChronicle[];
  demoProjectLinks?: boolean;
  selectedVaultId?: string | null;
  onSelectVault?: (id: string) => void;
};

/** Time Machine and OOO models side by side via a mode switch. */
export function StudioTimeMachineModels({
  projects,
  demoVaults,
  demoProjectLinks,
  selectedVaultId,
  onSelectVault,
}: StudioTimeMachineModelsProps) {
  const [mode, setMode] = useState<Mode>("time_machine");

  return (
    <div className="esi-tm-models">
      <div className="esi-tm-models__tabs" role="tablist" aria-label="Studio surface">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "time_machine"}
          className={
            "esi-tm-models__tab" + (mode === "time_machine" ? " is-active" : "")
          }
          onClick={() => setMode("time_machine")}
        >
          Time Machine
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "ooo_models"}
          className={"esi-tm-models__tab" + (mode === "ooo_models" ? " is-active" : "")}
          onClick={() => setMode("ooo_models")}
        >
          OOO models
        </button>
      </div>

      {mode === "time_machine" ? (
        <TimeMachineCockpit
          projects={projects}
          demoVaults={demoVaults}
          demoProjectLinks={demoProjectLinks}
          selectedVaultId={selectedVaultId}
          onSelectVault={onSelectVault}
        />
      ) : (
        <div className="esi-echo-card esi-tm-models__panel">
          <div className="esi-echo-card__head">
            <h2 className="esi-echo-card__title">OOO models</h2>
          </div>
          <HostModelsHub variant="compact" />
        </div>
      )}
    </div>
  );
}

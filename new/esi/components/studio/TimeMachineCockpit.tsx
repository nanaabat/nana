"use client";

import { useEffect, useMemo, useState } from "react";
import { TimeMachineDisplay } from "@/components/studio/TimeMachineDisplay";
import { TimeMachineMomentsDisplay } from "@/components/studio/TimeMachineMomentsDisplay";
import { TimeMachineIgnition } from "@/components/studio/TimeMachineIgnition";
import { TimeMachineOpening } from "@/components/studio/TimeMachineOpening";
import { TIME_MACHINE_BRAND, TIME_MACHINE_STUDIO } from "@/lib/copy/time-machine";
import type { StudioVaultChronicle } from "@/lib/db/states";
import type { ProjectWithMeta } from "@/types/project";

type TimeMachineCockpitProps = {
  projects: ProjectWithMeta[];
  /** When set, skips API and uses showcase vaults (demo mode). */
  demoVaults?: StudioVaultChronicle[];
  demoProjectLinks?: boolean;
  selectedVaultId?: string | null;
  onSelectVault?: (id: string) => void;
};

export function TimeMachineCockpit({
  projects,
  demoVaults,
  demoProjectLinks = false,
  selectedVaultId: controlledVaultId,
  onSelectVault,
}: TimeMachineCockpitProps) {
  const isDemo = Boolean(demoVaults?.length);
  const [vaults, setVaults] = useState<StudioVaultChronicle[]>(demoVaults ?? []);
  const [loading, setLoading] = useState(!isDemo);
  const [internalVaultId, setInternalVaultId] = useState<string | null>(
    demoVaults?.[0]?.project.id ?? null
  );
  const selectedVaultId = controlledVaultId ?? internalVaultId;
  const setSelectedVaultId = onSelectVault ?? setInternalVaultId;
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (demoVaults?.length) {
      setVaults(demoVaults);
      if (!controlledVaultId && demoVaults[0]) {
        setSelectedVaultId(demoVaults[0].project.id);
      }
      setLoading(false);
      return;
    }

    async function load() {
      try {
        const res = await fetch("/api/studio/chronicle", { credentials: "include", cache: "no-store" });
        if (res.ok) {
          const json = (await res.json()) as { vaults: StudioVaultChronicle[] };
          setVaults(json.vaults);
          if (json.vaults[0]) {
            setSelectedVaultId(json.vaults[0].project.id);
          } else if (projects[0]) {
            setSelectedVaultId(projects[0].id);
          }
        } else if (projects[0]) {
          setSelectedVaultId(projects[0].id);
        }
      } catch {
        if (projects[0]) setSelectedVaultId(projects[0].id);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [projects, demoVaults]);

  const activeVault = useMemo(
    () => vaults.find((v) => v.project.id === selectedVaultId) ?? null,
    [vaults, selectedVaultId]
  );

  const states = activeVault?.states ?? [];
  const oooMoments = activeVault?.ooo_moments ?? [];
  const hasLiveMoments = oooMoments.length > 0;
  const hasFileStates = states.length > 0;

  useEffect(() => {
    if (!activeVault) return;
    if (hasLiveMoments) {
      setSelectedIndex(Math.max(0, oooMoments.length - 1));
      return;
    }
    if (activeVault.states.length === 0) return;
    const sts = activeVault.states;
    const currentIdx = sts.findIndex((s) => s.current);
    setSelectedIndex(currentIdx >= 0 ? currentIdx : sts.length - 1);
  }, [selectedVaultId, activeVault, hasLiveMoments, oooMoments.length]);

  if (loading) {
    return (
      <TimeMachineOpening
        mode="loading"
        stamp="live"
        dialAnimate
        subtitle=""
      />
    );
  }

  if (projects.length === 0) {
    return <TimeMachineIgnition variant="no-vault" />;
  }

  if (vaults.length === 0) {
    return <TimeMachineIgnition variant="awaiting-save" project={projects[0]} />;
  }

  return (
    <section className="esi-tm-cockpit" aria-labelledby="tm-cockpit-heading">
      <header className="esi-tm-cockpit__header">
        <div>
          <p className="esi-studio__eyebrow">{TIME_MACHINE_BRAND.eyebrow}</p>
          <h2 id="tm-cockpit-heading" className="esi-tm-cockpit__title">
            {TIME_MACHINE_BRAND.title}
          </h2>
          <p className="esi-tm-cockpit__lede">{TIME_MACHINE_STUDIO.cockpit.lede}</p>
        </div>

        {vaults.length > 1 ? (
          <div className="esi-tm-cockpit__vault-tabs" role="tablist" aria-label="Vaults">
            {vaults.map((vault) => (
              <button
                key={vault.project.id}
                type="button"
                role="tab"
                aria-selected={vault.project.id === selectedVaultId}
                className={`esi-tm-cockpit__vault-tab${vault.project.id === selectedVaultId ? " is-active" : ""}`}
                onClick={() => setSelectedVaultId(vault.project.id)}
              >
                {vault.project.title}
                <span>
                  {Math.max(vault.project.state_count, vault.ooo_moments?.length ?? 0)}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {activeVault && hasLiveMoments && activeVault.ooo_vault_id ? (
        <TimeMachineMomentsDisplay
          vaultTitle={activeVault.project.title}
          vaultId={activeVault.project.id}
          oooVaultId={activeVault.ooo_vault_id}
          moments={oooMoments}
          lanes={activeVault.ooo_lanes}
          demoMode={demoProjectLinks}
        />
      ) : activeVault && hasFileStates ? (
        <TimeMachineDisplay
          vaultTitle={activeVault.project.title}
          vaultId={activeVault.project.id}
          states={states}
          index={selectedIndex}
          onIndexChange={setSelectedIndex}
          demoMode={demoProjectLinks}
        />
      ) : activeVault ? (
        <TimeMachineIgnition
          variant="awaiting-save"
          project={projects.find((p) => p.id === activeVault.project.id) ?? projects[0]}
        />
      ) : null}
    </section>
  );
}

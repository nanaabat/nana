"use client";

import { useEffect, useMemo, useState } from "react";
import { TimeMachineDisplay } from "@/components/studio/TimeMachineDisplay";
import { TimeMachineIgnition } from "@/components/studio/TimeMachineIgnition";
import type { StudioVaultChronicle } from "@/lib/db/states";
import type { ProjectWithMeta } from "@/types/project";

type TimeMachineCockpitProps = {
  projects: ProjectWithMeta[];
};

export function TimeMachineCockpit({ projects }: TimeMachineCockpitProps) {
  const [vaults, setVaults] = useState<StudioVaultChronicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVaultId, setSelectedVaultId] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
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
  }, [projects]);

  const activeVault = useMemo(
    () => vaults.find((v) => v.project.id === selectedVaultId) ?? null,
    [vaults, selectedVaultId]
  );

  const states = activeVault?.states ?? [];

  useEffect(() => {
    if (!activeVault || activeVault.states.length === 0) return;
    const sts = activeVault.states;
    const currentIdx = sts.findIndex((s) => s.current);
    setSelectedIndex(currentIdx >= 0 ? currentIdx : sts.length - 1);
  }, [selectedVaultId, activeVault]);

  if (loading) {
    return (
      <div className="esi-tm-cockpit esi-tm-cockpit--loading" aria-busy="true">
        <div className="esi-tm-machine esi-tm-machine--loading">
          <p className="esi-tm-cockpit__loading">Loading project into the machine…</p>
        </div>
      </div>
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
          <p className="esi-studio__eyebrow">Design time machine</p>
          <h2 id="tm-cockpit-heading" className="esi-tm-cockpit__title">
            Your vault, on the machine.
          </h2>
          <p className="esi-tm-cockpit__lede">
            Scrub through every commit — the project appears in the viewport exactly as it was saved.
          </p>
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
                <span>{vault.project.state_count}</span>
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {activeVault && states.length > 0 ? (
        <TimeMachineDisplay
          vaultTitle={activeVault.project.title}
          vaultId={activeVault.project.id}
          states={states}
          index={selectedIndex}
          onIndexChange={setSelectedIndex}
        />
      ) : null}
    </section>
  );
}

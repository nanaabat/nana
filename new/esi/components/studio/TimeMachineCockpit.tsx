"use client";

import { useEffect, useMemo, useState } from "react";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { ZipInboxPanel } from "@/components/projects/ZipInboxPanel";
import { TimeMachineIgnition } from "@/components/studio/TimeMachineIgnition";
import { TimeMachineOpening } from "@/components/studio/TimeMachineOpening";
import { TIME_MACHINE_BRAND, TIME_MACHINE_STUDIO } from "@/lib/copy/time-machine";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { StudioVaultChronicle } from "@/lib/db/states";
import type { ProjectWithMeta } from "@/types/project";

type TimeMachineCockpitProps = {
  projects: ProjectWithMeta[];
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
    demoVaults?.[0]?.project.id ?? null,
  );
  const selectedVaultId = controlledVaultId ?? internalVaultId;
  const setSelectedVaultId = onSelectVault ?? setInternalVaultId;
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeBranch, setActiveBranch] = useState("main");
  const [branchFrames, setBranchFrames] = useState<PublicChronicleFrame[] | null>(null);
  const [branchLoading, setBranchLoading] = useState(false);
  const [creatorHandle, setCreatorHandle] = useState<string | null>(null);

  async function loadStudioChronicle(preserveIndex = false) {
    try {
      const res = await fetch("/api/studio/chronicle", { credentials: "include", cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as {
          vaults: StudioVaultChronicle[];
          creatorHandle?: string | null;
        };
        setVaults(json.vaults);
        if (json.creatorHandle) setCreatorHandle(json.creatorHandle);
        if (!controlledVaultId && json.vaults[0]) {
          setSelectedVaultId(json.vaults[0].project.id);
        } else if (!json.vaults.length && projects[0]) {
          setSelectedVaultId(projects[0].id);
        }
        if (!preserveIndex && json.vaults.length > 0) {
          const active = json.vaults.find((v) => v.project.id === selectedVaultId) ?? json.vaults[0];
          const count = active?.frames.length ?? 0;
          if (count > 0) setSelectedIndex(count - 1);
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

  useEffect(() => {
    if (demoVaults?.length) {
      setVaults(demoVaults);
      if (!controlledVaultId && demoVaults[0]) {
        setSelectedVaultId(demoVaults[0].project.id);
      }
      setLoading(false);
      return;
    }

    let cancelled = false;
    void (async () => {
      await loadStudioChronicle();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when project list identity/length changes
  }, [projects.length, demoVaults, controlledVaultId]);

  useEffect(() => {
    if (isDemo) return;
    const timer = window.setInterval(() => {
      void loadStudioChronicle(true);
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [isDemo, selectedVaultId]);

  const activeVault = useMemo(
    () => vaults.find((v) => v.project.id === selectedVaultId) ?? null,
    [vaults, selectedVaultId],
  );

  const waitingProject = useMemo(() => {
    if (!selectedVaultId) return projects[0] ?? null;
    return projects.find((p) => p.id === selectedVaultId) ?? projects[0] ?? null;
  }, [projects, selectedVaultId]);

  const frames = branchFrames ?? activeVault?.frames ?? [];
  const branches = activeVault?.branches ?? ["main"];

  useEffect(() => {
    setActiveBranch("main");
    setBranchFrames(null);
  }, [selectedVaultId]);

  useEffect(() => {
    if (!activeVault || isDemo || activeBranch === "main") {
      setBranchFrames(null);
      return;
    }

    let cancelled = false;
    void (async () => {
      setBranchLoading(true);
      try {
        const qs = `?branch=${encodeURIComponent(activeBranch)}`;
        const res = await fetch(
          `/api/projects/${encodeURIComponent(activeVault.project.id)}/chronicle${qs}`,
          { credentials: "include", cache: "no-store" },
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { frames?: PublicChronicleFrame[] };
        if (!cancelled) setBranchFrames(json.frames ?? []);
      } finally {
        if (!cancelled) setBranchLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeVault, activeBranch, isDemo]);

  useEffect(() => {
    if (frames.length === 0) return;
    setSelectedIndex(frames.length - 1);
  }, [selectedVaultId, activeBranch, frames.length]);

  if (loading) {
    return (
      <TimeMachineOpening mode="loading" stamp="live" dialAnimate subtitle="" />
    );
  }

  if (projects.length === 0) {
    return <TimeMachineIgnition variant="no-vault" />;
  }

  const hasTimeline = vaults.some((v) => v.frames.length > 0 || v.states.length > 0);

  if (!hasTimeline) {
    return <TimeMachineIgnition variant="awaiting-history" project={waitingProject} />;
  }

  const activeHasTimeline = Boolean(activeVault && (frames.length > 0 || activeVault.states.length > 0));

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
            {vaults.map((vault) => {
              const stepCount = vault.frames.length || vault.project.event_count || vault.project.state_count;
              return (
                <button
                  key={vault.project.id}
                  type="button"
                  role="tab"
                  aria-selected={vault.project.id === selectedVaultId}
                  className={`esi-tm-cockpit__vault-tab${vault.project.id === selectedVaultId ? " is-active" : ""}`}
                  onClick={() => setSelectedVaultId(vault.project.id)}
                >
                  {vault.project.title}
                  <span>{stepCount}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </header>

      {activeVault && activeHasTimeline ? (
        <>
          <ZipInboxPanel projectId={activeVault.project.id} />
          <ChronicleMachineDisplay
            projectId={activeVault.project.id}
            projectTitle={activeVault.project.title}
            frames={frames}
            index={selectedIndex}
            onIndexChange={setSelectedIndex}
            variant="studio"
            demoMode={demoProjectLinks}
            loading={branchLoading}
            branches={branches}
            activeBranch={activeBranch}
            onBranchChange={setActiveBranch}
            creatorHandle={creatorHandle}
            forkParentId={activeVault.project.fork_parent_id}
          />
        </>
      ) : activeVault ? (
        <>
          <ZipInboxPanel projectId={activeVault.project.id} />
          <ChronicleMachineDisplay
            projectId={activeVault.project.id}
            projectTitle={activeVault.project.title}
            frames={[]}
            index={0}
            onIndexChange={() => {}}
            variant="studio"
            forkParentId={activeVault.project.fork_parent_id}
          />
        </>
      ) : waitingProject ? (
        <TimeMachineIgnition variant="awaiting-history" project={waitingProject} />
      ) : null}
    </section>
  );
}

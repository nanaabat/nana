"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { ZipInboxPanel } from "@/components/projects/ZipInboxPanel";
import { TimeMachineIgnition } from "@/components/studio/TimeMachineIgnition";
import { TimeMachineOpening } from "@/components/studio/TimeMachineOpening";
import { TIME_MACHINE_BRAND, TIME_MACHINE_STUDIO } from "@/lib/copy/time-machine";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { StudioVaultChronicle } from "@/lib/db/states";
import {
  getWarmManifest,
  setWarmManifest,
  warmAround,
} from "@/lib/media/warm-cache";
import { studioChronicleWarmScope } from "@/lib/studio/chronicle-focus";
import type { ProjectWithMeta } from "@/types/project";

type TimeMachineCockpitProps = {
  projects: ProjectWithMeta[];
  demoVaults?: StudioVaultChronicle[];
  demoProjectLinks?: boolean;
  selectedVaultId?: string | null;
  onSelectVault?: (id: string) => void;
};

type StudioChronicleWarmPayload = {
  vaults: StudioVaultChronicle[];
  creatorHandle?: string | null;
  focusProjectId?: string | null;
};

function warmFocusFrames(frames: PublicChronicleFrame[]) {
  if (frames.length === 0) return;
  warmAround(
    frames.map((f) => ({ id: f.oooEventId ?? f.stateId, previewUrl: f.previewUrl })),
    frames.length - 1,
  );
}

function mergeVaultsPreservingLoadedFrames(
  incoming: StudioVaultChronicle[],
  previous: StudioVaultChronicle[],
): StudioVaultChronicle[] {
  const prevById = new Map(previous.map((v) => [v.project.id, v]));
  return incoming.map((v) => {
    if (v.frames.length > 0) return v;
    const existing = prevById.get(v.project.id);
    if (existing && existing.frames.length > 0) {
      return {
        ...v,
        frames: existing.frames,
        branches: existing.branches.length ? existing.branches : v.branches,
      };
    }
    return v;
  });
}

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
  const [vaultFramesLoading, setVaultFramesLoading] = useState(false);
  const vaultsRef = useRef(vaults);
  vaultsRef.current = vaults;
  const selectedVaultIdRef = useRef(selectedVaultId);
  selectedVaultIdRef.current = selectedVaultId;
  const creatorHandleRef = useRef(creatorHandle);
  creatorHandleRef.current = creatorHandle;

  const warmUserIsh = useMemo(() => {
    if (creatorHandle) return creatorHandle;
    const ids = projects
      .map((p) => p.id)
      .sort()
      .join(",")
      .slice(0, 80);
    return ids || "local";
  }, [creatorHandle, projects]);

  const warmScope = useMemo(() => studioChronicleWarmScope(warmUserIsh), [warmUserIsh]);
  const warmScopeRef = useRef(warmScope);
  warmScopeRef.current = warmScope;

  const persistWarm = useCallback(
    (nextVaults: StudioVaultChronicle[], handle: string | null, focusId: string | null) => {
      setWarmManifest(warmScopeRef.current, {
        vaults: nextVaults,
        creatorHandle: handle,
        focusProjectId: focusId,
      } satisfies StudioChronicleWarmPayload);
      const focus = nextVaults.find((v) => v.project.id === focusId) ?? nextVaults[0];
      if (focus?.frames.length) warmFocusFrames(focus.frames);
    },
    [],
  );

  const loadStudioChronicle = useCallback(
    async (preserveIndex = false) => {
      try {
        const focus =
          selectedVaultIdRef.current ??
          projects[0]?.id ??
          vaultsRef.current[0]?.project.id ??
          "";
        const qs = focus ? `?focus=${encodeURIComponent(focus)}` : "";
        const res = await fetch(`/api/studio/chronicle${qs}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (res.ok) {
          const json = (await res.json()) as {
            vaults: StudioVaultChronicle[];
            creatorHandle?: string | null;
          };
          const merged = mergeVaultsPreservingLoadedFrames(json.vaults, vaultsRef.current);
          setVaults(merged);
          const handle = json.creatorHandle?.trim() || null;
          if (handle) setCreatorHandle(handle);
          if (!controlledVaultId && json.vaults[0] && !selectedVaultIdRef.current) {
            setSelectedVaultId(json.vaults[0].project.id);
          } else if (!json.vaults.length && projects[0]) {
            setSelectedVaultId(projects[0].id);
          }
          if (!preserveIndex && merged.length > 0) {
            const active =
              merged.find((v) => v.project.id === (selectedVaultIdRef.current || focus)) ??
              merged[0];
            const count = active?.frames.length ?? 0;
            if (count > 0) setSelectedIndex(count - 1);
          }
          persistWarm(merged, handle, focus || merged[0]?.project.id || null);
        } else if (projects[0]) {
          setSelectedVaultId(projects[0].id);
        }
      } catch {
        if (projects[0]) setSelectedVaultId(projects[0].id);
      } finally {
        setLoading(false);
      }
    },
    [controlledVaultId, projects, setSelectedVaultId, persistWarm],
  );

  useEffect(() => {
    if (demoVaults?.length) {
      setVaults(demoVaults);
      if (!controlledVaultId && demoVaults[0]) {
        setSelectedVaultId(demoVaults[0].project.id);
      }
      setLoading(false);
      return;
    }

    const cached = getWarmManifest<StudioChronicleWarmPayload>(warmScope);
    if (cached?.vaults?.length) {
      setVaults(cached.vaults);
      if (cached.creatorHandle) setCreatorHandle(cached.creatorHandle);
      if (!controlledVaultId) {
        const focusId =
          cached.focusProjectId ||
          cached.vaults.find((v) => v.frames.length > 0)?.project.id ||
          cached.vaults[0]?.project.id ||
          null;
        if (focusId) setSelectedVaultId(focusId);
      }
      const focus =
        cached.vaults.find((v) => v.project.id === cached.focusProjectId) ??
        cached.vaults.find((v) => v.frames.length > 0) ??
        cached.vaults[0];
      if (focus?.frames.length) {
        setSelectedIndex(focus.frames.length - 1);
        warmFocusFrames(focus.frames);
      }
      setLoading(false);
    }

    let cancelled = false;
    void (async () => {
      await loadStudioChronicle();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
    // Reload when project list identity/length or warm scope changes; vault switches use on-demand fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional lean cold-start deps
  }, [projects.length, demoVaults, controlledVaultId, warmScope]);

  useEffect(() => {
    if (isDemo) return;
    const timer = window.setInterval(() => {
      void loadStudioChronicle(true);
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [isDemo, loadStudioChronicle]);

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

  // On-demand: when user switches to a lean vault (empty frames), fetch project chronicle.
  useEffect(() => {
    if (isDemo || !selectedVaultId) return;
    const vault = vaultsRef.current.find((v) => v.project.id === selectedVaultId);
    if (!vault) return;
    if (vault.frames.length > 0) return;
    if (vault.project.event_count <= 0 && vault.project.state_count <= 0) return;

    const projectId = vault.project.id;
    let cancelled = false;
    void (async () => {
      setVaultFramesLoading(true);
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/chronicle`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          frames?: PublicChronicleFrame[];
          branches?: string[];
        };
        const nextFrames = Array.isArray(json.frames) ? json.frames : [];
        const nextBranches = json.branches?.length ? json.branches : ["main"];
        if (cancelled) return;
        setVaults((prev) => {
          const next = prev.map((v) =>
            v.project.id === projectId
              ? { ...v, frames: nextFrames, branches: nextBranches }
              : v,
          );
          persistWarm(next, creatorHandleRef.current, projectId);
          return next;
        });
        if (nextFrames.length > 0) {
          setSelectedIndex(nextFrames.length - 1);
          warmFocusFrames(nextFrames);
        }
      } finally {
        if (!cancelled) setVaultFramesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedVaultId, isDemo, persistWarm]);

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

  const hasTimeline = vaults.some(
    (v) =>
      v.frames.length > 0 ||
      v.states.length > 0 ||
      v.project.event_count > 0 ||
      v.project.state_count > 0,
  );

  if (!hasTimeline) {
    return <TimeMachineIgnition variant="awaiting-history" project={waitingProject} />;
  }

  const activeHasTimeline = Boolean(
    activeVault &&
      (frames.length > 0 ||
        activeVault.states.length > 0 ||
        vaultFramesLoading ||
        activeVault.project.event_count > 0 ||
        activeVault.project.state_count > 0),
  );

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
              const stepCount =
                vault.frames.length || vault.project.event_count || vault.project.state_count;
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
            loading={branchLoading || vaultFramesLoading}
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

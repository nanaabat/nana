"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChronicleMachineDisplay } from "@/components/chronicle/ChronicleMachineDisplay";
import { ZipInboxPanel } from "@/components/projects/ZipInboxPanel";
import { TimeMachineIgnition } from "@/components/studio/TimeMachineIgnition";
import { TimeMachineOpening } from "@/components/studio/TimeMachineOpening";
import { TIME_MACHINE_BRAND, TIME_MACHINE_STUDIO } from "@/lib/copy/time-machine";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { StudioVaultChronicle } from "@/lib/db/states";
import {
  prefetchProjectChronicle,
  readCachedProjectChronicle,
  scheduleChronicleIdle,
} from "@/lib/media/prefetch-project-chronicle";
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
    const cached = readCachedProjectChronicle(v.project.id);
    if (cached?.frames?.length) {
      return {
        ...v,
        frames: cached.frames,
        branches: cached.branches.length ? cached.branches : v.branches,
      };
    }
    return v;
  });
}

function applyFramesToVault(
  prev: StudioVaultChronicle[],
  projectId: string,
  frames: PublicChronicleFrame[],
  branches: string[],
): StudioVaultChronicle[] {
  return prev.map((v) =>
    v.project.id === projectId
      ? { ...v, frames, branches: branches.length ? branches : v.branches }
      : v,
  );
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
  /** Soft background fetch for the selected vault (never blanks machine if cache/sticky exists). */
  const [vaultFramesSoftLoading, setVaultFramesSoftLoading] = useState(false);
  const vaultsRef = useRef(vaults);
  vaultsRef.current = vaults;
  const selectedVaultIdRef = useRef(selectedVaultId);
  selectedVaultIdRef.current = selectedVaultId;
  const creatorHandleRef = useRef(creatorHandle);
  creatorHandleRef.current = creatorHandle;
  /** Last painted frames so vault switches never flash empty loading. */
  const stickyFramesRef = useRef<PublicChronicleFrame[]>([]);
  const stickyVaultIdRef = useRef<string | null>(null);
  const prefetchingRef = useRef<Set<string>>(new Set());
  const vaultRailRef = useRef<HTMLDivElement>(null);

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

  const mergePrefetchedVault = useCallback(
    (projectId: string, frames: PublicChronicleFrame[], branches: string[]) => {
      setVaults((prev) => {
        const next = applyFramesToVault(prev, projectId, frames, branches);
        persistWarm(next, creatorHandleRef.current, selectedVaultIdRef.current || projectId);
        return next;
      });
    },
    [persistWarm],
  );

  const prefetchVault = useCallback(
    async (projectId: string, opts?: { force?: boolean }) => {
      if (isDemo || !projectId) return;
      const existing = vaultsRef.current.find((v) => v.project.id === projectId);
      if (!opts?.force && existing && existing.frames.length > 0) {
        warmFocusFrames(existing.frames);
        return;
      }
      if (
        !opts?.force &&
        existing &&
        existing.project.event_count <= 0 &&
        existing.project.state_count <= 0
      ) {
        return;
      }
      if (prefetchingRef.current.has(projectId) && !opts?.force) return;
      prefetchingRef.current.add(projectId);
      try {
        const payload = await prefetchProjectChronicle(projectId, {
          force: opts?.force,
        });
        if (!payload) return;
        mergePrefetchedVault(projectId, payload.frames, payload.branches);
      } finally {
        prefetchingRef.current.delete(projectId);
      }
    },
    [isDemo, mergePrefetchedVault],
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
      const hydrated = mergeVaultsPreservingLoadedFrames(cached.vaults, []);
      setVaults(hydrated);
      if (cached.creatorHandle) setCreatorHandle(cached.creatorHandle);
      if (!controlledVaultId) {
        const focusId =
          cached.focusProjectId ||
          hydrated.find((v) => v.frames.length > 0)?.project.id ||
          hydrated[0]?.project.id ||
          null;
        if (focusId) setSelectedVaultId(focusId);
      }
      const focus =
        hydrated.find((v) => v.project.id === cached.focusProjectId) ??
        hydrated.find((v) => v.frames.length > 0) ??
        hydrated[0];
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

  // Idle: warm adjacent vaults after first vault has frames (Instagram intent).
  useEffect(() => {
    if (isDemo || loading) return;
    const focusId = selectedVaultId;
    if (!focusId) return;
    const idx = vaults.findIndex((v) => v.project.id === focusId);
    if (idx < 0) return;
    const neighbors = [vaults[idx - 1], vaults[idx + 1], vaults[idx + 2]].filter(Boolean);
    return scheduleChronicleIdle(() => {
      for (const v of neighbors) {
        if (!v) continue;
        if (v.frames.length > 0) {
          warmFocusFrames(v.frames);
          continue;
        }
        void prefetchVault(v.project.id);
      }
    });
  }, [isDemo, loading, selectedVaultId, vaults, prefetchVault]);

  const activeVault = useMemo(
    () => vaults.find((v) => v.project.id === selectedVaultId) ?? null,
    [vaults, selectedVaultId],
  );

  const waitingProject = useMemo(() => {
    if (!selectedVaultId) return projects[0] ?? null;
    return projects.find((p) => p.id === selectedVaultId) ?? projects[0] ?? null;
  }, [projects, selectedVaultId]);

  const liveFrames = branchFrames ?? activeVault?.frames ?? [];
  const branches = activeVault?.branches ?? ["main"];

  // Sticky paint: never blank to Loading OOO History when we have any cache/sticky frames.
  const paintFrames = useMemo(() => {
    if (liveFrames.length > 0) return liveFrames;
    if (
      vaultFramesSoftLoading &&
      stickyFramesRef.current.length > 0 &&
      stickyVaultIdRef.current !== selectedVaultId
    ) {
      return stickyFramesRef.current;
    }
    return liveFrames;
  }, [liveFrames, vaultFramesSoftLoading, selectedVaultId]);

  useEffect(() => {
    if (liveFrames.length > 0 && selectedVaultId) {
      stickyFramesRef.current = liveFrames;
      stickyVaultIdRef.current = selectedVaultId;
    }
  }, [liveFrames, selectedVaultId]);

  useEffect(() => {
    setActiveBranch("main");
    setBranchFrames(null);
  }, [selectedVaultId]);

  // On-demand: when user switches to a lean vault (empty frames), soft-fetch without wiping UI.
  useEffect(() => {
    if (isDemo || !selectedVaultId) return;
    const vault = vaultsRef.current.find((v) => v.project.id === selectedVaultId);
    if (!vault) return;

    // Hydrate from per-vault WarmCache instantly (hover/idle prefetch or prior visit).
    if (vault.frames.length === 0) {
      const cached = readCachedProjectChronicle(selectedVaultId);
      if (cached?.frames?.length) {
        mergePrefetchedVault(selectedVaultId, cached.frames, cached.branches);
        setSelectedIndex(cached.frames.length - 1);
        warmFocusFrames(cached.frames);
        // Soft refresh in background; do not set loading.
        void prefetchVault(selectedVaultId, { force: true });
        return;
      }
    }

    if (vault.frames.length > 0) {
      // Soft refresh in background when revisiting a warm vault.
      void prefetchVault(selectedVaultId, { force: false });
      return;
    }
    if (vault.project.event_count <= 0 && vault.project.state_count <= 0) return;

    const projectId = vault.project.id;
    let cancelled = false;
    void (async () => {
      setVaultFramesSoftLoading(true);
      try {
        const payload = await prefetchProjectChronicle(projectId);
        if (!payload || cancelled) return;
        mergePrefetchedVault(projectId, payload.frames, payload.branches);
        if (payload.frames.length > 0) {
          setSelectedIndex(payload.frames.length - 1);
        }
      } finally {
        if (!cancelled) setVaultFramesSoftLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedVaultId, isDemo, mergePrefetchedVault, prefetchVault]);

  useEffect(() => {
    if (!activeVault || isDemo || activeBranch === "main") {
      setBranchFrames(null);
      return;
    }

    let cancelled = false;
    void (async () => {
      setBranchLoading(true);
      try {
        const payload = await prefetchProjectChronicle(activeVault.project.id, {
          branch: activeBranch,
        });
        if (!cancelled) setBranchFrames(payload?.frames ?? []);
      } finally {
        if (!cancelled) setBranchLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeVault, activeBranch, isDemo]);

  useEffect(() => {
    if (paintFrames.length === 0) return;
    if (liveFrames.length > 0) {
      setSelectedIndex(liveFrames.length - 1);
    }
  }, [selectedVaultId, activeBranch, liveFrames.length, paintFrames.length]);

  useEffect(() => {
    const rail = vaultRailRef.current;
    if (!rail || !selectedVaultId) return;
    const active = rail.querySelector<HTMLElement>(".esi-tm-cockpit__vault-tab.is-active");
    if (!active) return;
    const railRect = rail.getBoundingClientRect();
    const itemRect = active.getBoundingClientRect();
    if (itemRect.top < railRect.top) {
      rail.scrollTop -= railRect.top - itemRect.top;
    } else if (itemRect.bottom > railRect.bottom) {
      rail.scrollTop += itemRect.bottom - railRect.bottom;
    }
  }, [selectedVaultId, vaults]);

  function selectVault(id: string) {
    // Click first: paint from cache immediately; fetch only if miss.
    setSelectedVaultId(id);
    const vault = vaultsRef.current.find((v) => v.project.id === id);
    const cached = vault?.frames.length
      ? vault.frames
      : readCachedProjectChronicle(id)?.frames ?? [];
    if (cached.length > 0) {
      setSelectedIndex(cached.length - 1);
      warmFocusFrames(cached);
    }
  }

  function onVaultTabIntent(projectId: string) {
    void prefetchVault(projectId);
  }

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
      (paintFrames.length > 0 ||
        activeVault.states.length > 0 ||
        vaultFramesSoftLoading ||
        activeVault.project.event_count > 0 ||
        activeVault.project.state_count > 0),
  );

  // Never pass loading=true when any frames are painted (cache, sticky, or live).
  const machineLoading =
    (branchLoading || vaultFramesSoftLoading) && paintFrames.length === 0;

  function onVaultTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const key = event.key;
    if (key !== "ArrowDown" && key !== "ArrowUp" && key !== "Home" && key !== "End") return;
    event.preventDefault();
    const nextIndex =
      key === "Home"
        ? 0
        : key === "End"
          ? vaults.length - 1
          : key === "ArrowDown"
            ? Math.min(vaults.length - 1, index + 1)
            : Math.max(0, index - 1);
    const next = vaults[nextIndex];
    if (!next) return;
    selectVault(next.project.id);
    const tabs = vaultRailRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  }

  const machine = activeVault && activeHasTimeline ? (
    <ChronicleMachineDisplay
      projectId={activeVault.project.id}
      projectTitle={activeVault.project.title}
      frames={paintFrames}
      index={selectedIndex}
      onIndexChange={setSelectedIndex}
      variant="studio"
      demoMode={demoProjectLinks}
      loading={machineLoading}
      branches={branches}
      activeBranch={activeBranch}
      onBranchChange={setActiveBranch}
      creatorHandle={creatorHandle}
      forkParentId={activeVault.project.fork_parent_id}
    />
  ) : activeVault ? (
    <ChronicleMachineDisplay
      projectId={activeVault.project.id}
      projectTitle={activeVault.project.title}
      frames={[]}
      index={0}
      onIndexChange={() => {}}
      variant="studio"
      forkParentId={activeVault.project.fork_parent_id}
    />
  ) : waitingProject ? (
    <TimeMachineIgnition variant="awaiting-history" project={waitingProject} />
  ) : null;

  return (
    <section className="esi-tm-cockpit" aria-labelledby="tm-cockpit-heading">
      <header className="esi-tm-cockpit__header esi-tm-cockpit__header--chrono">
        <div>
          <p className="esi-studio__eyebrow esi-tm-cockpit__eyebrow">
            <span className="esi-tm-cockpit__live" aria-hidden />
            {TIME_MACHINE_BRAND.eyebrow}
          </p>
          <h2 id="tm-cockpit-heading" className="esi-tm-cockpit__title">
            {TIME_MACHINE_BRAND.title}
          </h2>
          <p className="esi-tm-cockpit__lede">{TIME_MACHINE_STUDIO.cockpit.lede}</p>
        </div>
      </header>

      {activeVault ? <ZipInboxPanel projectId={activeVault.project.id} /> : null}

      <div className="esi-tm-cockpit__stage">
        {vaults.length > 1 ? (
          <div className="esi-tm-cockpit__vault-rail">
            <div
              ref={vaultRailRef}
              className="esi-tm-cockpit__vault-rail-scroll"
              role="tablist"
              aria-label="Vaults"
              aria-orientation="vertical"
            >
              <p className="esi-tm-cockpit__vault-rail-label">Vaults</p>
              {vaults.map((vault, index) => {
                const stepCount =
                  vault.frames.length || vault.project.event_count || vault.project.state_count;
                const title = vault.project.title;
                return (
                  <button
                    key={vault.project.id}
                    type="button"
                    role="tab"
                    aria-selected={vault.project.id === selectedVaultId}
                    className={`esi-tm-cockpit__vault-tab${vault.project.id === selectedVaultId ? " is-active" : ""}`}
                    title={title}
                    onClick={() => selectVault(vault.project.id)}
                    onKeyDown={(event) => onVaultTabKeyDown(event, index)}
                    onMouseEnter={() => onVaultTabIntent(vault.project.id)}
                    onFocus={() => onVaultTabIntent(vault.project.id)}
                    onPointerDown={() => onVaultTabIntent(vault.project.id)}
                  >
                    <span className="esi-tm-cockpit__vault-name">{title}</span>
                    <span>{stepCount}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
        <div className="esi-tm-cockpit__machine">{machine}</div>
      </div>
    </section>
  );
}

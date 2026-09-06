"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
import { ProjectCard } from "./ProjectCard";
import { PaidPlanMark } from "./PaidPlanMark";
import { VaultsFloatingDock, type VaultsDockSurface } from "./VaultsFloatingDock";
import { partitionVaultMembership } from "@/lib/projects/vault-membership";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import type { ProjectWithMeta } from "@/types/project";
import type { PlanSlug } from "@/types/user";

type VaultverseMode = "trending" | "pills" | "explore";

type ProfileSeed = {
  handle?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  joinedLabel?: string | null;
};

type VaultverseUser = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  tagline: string;
};

type VaultverseVault = {
  id: string;
  title: string;
  slug: string;
  state_count: number;
  cover_preview_url?: string | null;
  owner_handle: string;
};

interface ProjectListProps {
  projects: ProjectWithMeta[];
  canCreateProject: boolean;
  createProjectHref?: string;
  onCreateProject?: () => void;
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
  onCoverChange?: (projectId: string, coverPreviewUrl: string) => void;
  profile?: ProfileSeed | null;
  plan?: PlanSlug;
  /** Quiet refresh in progress (content already painted). */
  refreshing?: boolean;
}

function MasonryGrid({
  projects,
  ownedProjects,
  pinIds,
  onPinsChange,
  onCoverChange,
}: {
  projects: ProjectWithMeta[];
  ownedProjects: ProjectWithMeta[];
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
  onCoverChange?: (projectId: string, coverPreviewUrl: string) => void;
}) {
  return (
    <div className="esi-vault-masonry">
      {projects.map((p) => (
        <div key={p.id} className="esi-vault-masonry__item">
          <ProjectCard
            project={p}
            pinIds={pinIds}
            ownedProjects={ownedProjects}
            onPinsChange={onPinsChange}
            onCoverChange={onCoverChange}
          />
        </div>
      ))}
    </div>
  );
}

function StillPill({
  href,
  cover,
  title,
  meta,
}: {
  href: string;
  cover?: string | null;
  title: string;
  meta: string;
}) {
  return (
    <Link href={href} className="esi-vault-pill">
      <span className="esi-vault-pill__cover">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" />
        ) : (
          <span className="esi-vault-pill__empty">Seal</span>
        )}
      </span>
      <span className="esi-vault-pill__meta">
        <span className="esi-vault-pill__title">{title}</span>
        <span className="esi-vault-pill__sub">{meta}</span>
      </span>
    </Link>
  );
}

function pillWeight(stateCount: number, max: number): 1 | 2 | 3 | 4 {
  if (max <= 0) return 1;
  const t = stateCount / max;
  if (t >= 0.75) return 4;
  if (t >= 0.45) return 3;
  if (t >= 0.2) return 2;
  return 1;
}

export function ProjectList({
  projects,
  canCreateProject,
  createProjectHref = "/projects/new",
  onCreateProject,
  pinIds = null,
  onPinsChange,
  onCoverChange,
  profile = null,
  plan = "free",
  refreshing = false,
}: ProjectListProps) {
  const router = useRouter();
  const [tab, setTab] = useState<VaultsDockSurface>(() => {
    if (typeof window === "undefined") return "vaults";
    const t = new URLSearchParams(window.location.search).get("tab");
    return t === "vaultverse" ? "vaultverse" : "vaults";
  });
  const [vvMode, setVvMode] = useState<VaultverseMode>("pills");
  const [query, setQuery] = useState("");
  const [vvUsers, setVvUsers] = useState<VaultverseUser[]>([]);
  const [vvVaults, setVvVaults] = useState<VaultverseVault[]>([]);
  const [vvLoading, setVvLoading] = useState(false);
  const [pillsReady, setPillsReady] = useState(false);
  const [openPillId, setOpenPillId] = useState<string | null>(null);

  const { owned, shared } = partitionVaultMembership(projects);
  const hasRoles = projects.some((p) => p.membership_role);
  const ownedList = hasRoles ? owned : projects;
  const sharedList = hasRoles ? shared : [];

  const handle = String(profile?.handle || ownedList[0]?.owner_slug || "").replace(/^@/, "");
  const displayName = String(profile?.displayName || handle || "You").trim() || "You";
  const initial = (displayName[0] || "V").toUpperCase();
  const vaultCount = ownedList.length;
  const sealMoments = ownedList.reduce((n, p) => n + (p.state_count || 0), 0);

  const selectTab = useCallback((next: VaultsDockSurface) => {
    setTab(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === "vaultverse") url.searchParams.set("tab", "vaultverse");
    else url.searchParams.delete("tab");
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  }, []);

  const goNewVault = useCallback(() => {
    if (!canCreateProject) return;
    if (onCreateProject) {
      onCreateProject();
      return;
    }
    router.push(createProjectHref);
  }, [canCreateProject, createProjectHref, onCreateProject, router]);

  const loadVaultverse = useCallback(async (q: string) => {
    setVvLoading(true);
    try {
      const qs = q.trim()
        ? `?q=${encodeURIComponent(q.trim())}`
        : "?mode=trending";
      const res = await fetch(`/api/vaultverse/search${qs}`, {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) {
        setVvUsers([]);
        setVvVaults([]);
        return;
      }
      const data = (await res.json()) as {
        users?: VaultverseUser[];
        vaults?: VaultverseVault[];
      };
      setVvUsers(data.users ?? []);
      setVvVaults(data.vaults ?? []);
    } catch {
      setVvUsers([]);
      setVvVaults([]);
    } finally {
      setVvLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== "vaultverse") return;
    const t = window.setTimeout(() => {
      void loadVaultverse(query);
    }, query.trim() ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [tab, query, loadVaultverse]);

  useEffect(() => {
    if (tab !== "vaultverse" || vvMode !== "pills") {
      setPillsReady(false);
      return;
    }
    setPillsReady(false);
    const t = window.setTimeout(() => setPillsReady(true), 40);
    return () => window.clearTimeout(t);
  }, [tab, vvMode, vvVaults]);

  const pills = useMemo(() => vvVaults.slice(0, 28), [vvVaults]);
  const maxSeals = useMemo(
    () => pills.reduce((m, v) => Math.max(m, v.state_count || 0), 0),
    [pills],
  );
  const openPill = useMemo(
    () => pills.find((v) => v.id === openPillId) ?? null,
    [openPillId, pills],
  );

  return (
    <section className="esi-project-list esi-project-list--docked" aria-labelledby="esi-vaults-heading">
      {refreshing ? (
        <p className="esi-vaults-tabs__quiet esi-vaults-tabs__quiet--float">Updating…</p>
      ) : null}

      {tab === "vaults" ? (
        <>
          <header className="esi-vaults-hero esi-vaults-hero--cursor">
            <div className="esi-vaults-hero__row">
              <span className="esi-vaults-hero__avatar" aria-hidden>
                {profile?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatarUrl} alt="" />
                ) : (
                  initial
                )}
              </span>
              <div className="esi-vaults-hero__id">
                <h2 id="esi-vaults-heading" className="esi-vaults-hero__name">
                  <span>{displayName}</span>
                  <PaidPlanMark plan={plan} className="esi-vaults-hero__mark" />
                </h2>
                {handle ? (
                  <p className="esi-vaults-hero__handle">@{handle}</p>
                ) : null}
              </div>
              <div className="esi-vaults-hero__actions">
                {handle ? (
                  <Link href={`/u/${encodeURIComponent(handle)}`} className="esi-vaults-hero__btn">
                    Share
                  </Link>
                ) : null}
                <Link href="/settings/profile" className="esi-vaults-hero__btn">
                  Edit
                </Link>
              </div>
            </div>
            {profile?.joinedLabel ? (
              <p className="esi-vaults-hero__joined">{profile.joinedLabel}</p>
            ) : null}
            <div className="esi-vaults-hero__stats">
              <div>
                <span className="esi-vaults-hero__stat-label">Vaults</span>
                <span className="esi-vaults-hero__stat-value">{vaultCount}</span>
              </div>
              <div>
                <span className="esi-vaults-hero__stat-label">Seals</span>
                <span className="esi-vaults-hero__stat-value">{sealMoments}</span>
              </div>
              <div>
                <span className="esi-vaults-hero__stat-label">Shared</span>
                <span className="esi-vaults-hero__stat-value">{sharedList.length}</span>
              </div>
              <div>
                <span className="esi-vaults-hero__stat-label">Plan</span>
                <span className="esi-vaults-hero__stat-value esi-vaults-hero__stat-value--plan">
                  {String(plan || "free").replace("_", "+")}
                </span>
              </div>
            </div>
          </header>

          {!canCreateProject && (
            <p className="esi-project-list__limit mt-2 text-sm text-[var(--esi-text-muted)]">
              You&apos;ve reached your vault limit. Upgrade to add more.
            </p>
          )}

          {projects.length === 0 ? (
            <div className="esi-project-list__empty mt-6 rounded-xl border border-dashed border-[var(--esi-border)] bg-[var(--esi-surface)] p-8 text-center">
              <p className="text-[var(--esi-text-muted)]">{GOS_VAULT_COPY.listEmpty}</p>
            </div>
          ) : (
            <>
              <MasonryGrid
                projects={ownedList}
                ownedProjects={ownedList}
                pinIds={pinIds}
                onPinsChange={onPinsChange}
                onCoverChange={onCoverChange}
              />
              {sharedList.length > 0 ? (
                <>
                  <p className="esi-vaults-section-label">Shared with you</p>
                  <MasonryGrid
                    projects={sharedList}
                    ownedProjects={ownedList}
                    pinIds={pinIds}
                    onPinsChange={onPinsChange}
                    onCoverChange={onCoverChange}
                  />
                </>
              ) : null}
            </>
          )}
        </>
      ) : (
        <div className="esi-vaultverse esi-vaultverse--worlds">
          <header className="esi-vaultverse__head">
            <h2 className="esi-vaultverse__title">Vaultverse</h2>
            <p className="esi-vaultverse__lede">
              Worlds of public vaults. Trending · Pills · Explore.
            </p>
            <label className="esi-vaultverse__search">
              <span className="sr-only">Search Vaultverse</span>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.trim()) setVvMode("explore");
                }}
                placeholder="Search @username or vault"
                className="esi-vaultverse__input"
              />
            </label>
            <div className="esi-vaultverse__modes" role="tablist" aria-label="Vaultverse mode">
              {(
                [
                  ["trending", "Trending"],
                  ["pills", "Pills"],
                  ["explore", "Explore"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={vvMode === id}
                  className={`esi-vaultverse__mode${vvMode === id ? " is-on" : ""}`}
                  onClick={() => setVvMode(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </header>

          {vvLoading && pills.length === 0 ? (
            <p className="text-sm text-[var(--esi-text-muted)]">Loading Vaultverse…</p>
          ) : null}

          {vvMode === "pills" ? (
            <div
              className={`esi-vaultverse-pills${pillsReady ? " is-ready" : ""}${
                openPill ? " has-focus" : ""
              }`}
            >
              <p className="esi-vaultverse-pills__lede">Pills of vault worlds. Heat lifts the loud ones.</p>
              {pills.length === 0 && !vvLoading ? (
                <p className="esi-vaultverse-pills__empty">
                  No pills yet. Public vaults with Seal faces collect here.
                </p>
              ) : (
                <ul className="esi-vaultverse-pills__cloud">
                  {pills.map((v, i) => {
                    const weight = pillWeight(v.state_count || 0, maxSeals);
                    const open = openPillId === v.id;
                    const short = v.title.length > 28 ? `${v.title.slice(0, 26)}…` : v.title;
                    return (
                      <li
                        key={v.id}
                        className={`esi-vaultverse-pills__item is-w${weight}${open ? " is-open" : ""}`}
                        style={{ ["--pill-i" as string]: String(i) }}
                      >
                        <button
                          type="button"
                          className={`esi-vaultverse-pills__pill is-w${weight}${open ? " is-on" : ""}`}
                          onClick={() => setOpenPillId(open ? null : v.id)}
                        >
                          <span className="esi-vaultverse-pills__text">{short}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {openPill ? (
                <div className="esi-vaultverse-pills__sheet" key={openPill.id}>
                  <div className="esi-vaultverse-pills__sheet-rail" aria-hidden />
                  <StillPill
                    href={publicVaultDetailsHref({
                      handle: openPill.owner_handle,
                      vaultId: openPill.id,
                      slug: openPill.slug,
                      visibility: "public",
                    })}
                    cover={openPill.cover_preview_url}
                    title={openPill.title}
                    meta={`@${openPill.owner_handle} · ${openPill.state_count} seals`}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {(vvMode === "trending" || vvMode === "explore") && pills.length > 0 ? (
            <div className="esi-vault-pills">
              {pills.map((v) => (
                <StillPill
                  key={v.id}
                  href={publicVaultDetailsHref({
                    handle: v.owner_handle,
                    vaultId: v.id,
                    slug: v.slug,
                    visibility: "public",
                  })}
                  cover={v.cover_preview_url}
                  title={v.title}
                  meta={`@${v.owner_handle} · ${v.state_count} seals`}
                />
              ))}
            </div>
          ) : null}

          {(vvMode === "explore" || query.trim()) && vvUsers.length > 0 ? (
            <>
              <p className="esi-vaults-section-label">People</p>
              <ul className="esi-vaultverse__people">
                {vvUsers.map((u) => (
                  <li key={u.userId}>
                    <Link href={`/u/${encodeURIComponent(u.handle)}`} className="esi-vaultverse__person">
                      <span className="esi-vaultverse__person-av" aria-hidden>
                        {(u.displayName || u.handle || "?").slice(0, 1).toUpperCase()}
                      </span>
                      <span>
                        <strong>{u.displayName || u.handle}</strong>
                        <span className="esi-vaultverse__person-handle">@{u.handle}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {query.trim() && !vvLoading && vvUsers.length === 0 && vvVaults.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--esi-text-muted)]">
              No people or public vaults match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : null}
        </div>
      )}

      <VaultsFloatingDock
        surface={tab}
        onSurface={selectTab}
        onNewVault={goNewVault}
        canCreate={canCreateProject}
      />
    </section>
  );
}

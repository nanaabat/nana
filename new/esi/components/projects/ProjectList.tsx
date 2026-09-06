"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
import { ProjectCard } from "./ProjectCard";
import { partitionVaultMembership } from "@/lib/projects/vault-membership";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import type { ProjectWithMeta } from "@/types/project";

type UniverseTab = "vaults" | "vaultverse";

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
  profile?: ProfileSeed | null;
  /** Quiet refresh in progress (content already painted). */
  refreshing?: boolean;
}

const createBtnClass =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)] transition hover:opacity-90 disabled:pointer-events-none disabled:opacity-50";

function MasonryGrid({
  projects,
  ownedProjects,
  pinIds,
  onPinsChange,
}: {
  projects: ProjectWithMeta[];
  ownedProjects: ProjectWithMeta[];
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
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
          />
        </div>
      ))}
    </div>
  );
}

function PillCard({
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

export function ProjectList({
  projects,
  canCreateProject,
  createProjectHref = "/projects/new",
  onCreateProject,
  pinIds = null,
  onPinsChange,
  profile = null,
  refreshing = false,
}: ProjectListProps) {
  const [tab, setTab] = useState<UniverseTab>(() => {
    if (typeof window === "undefined") return "vaults";
    const t = new URLSearchParams(window.location.search).get("tab");
    return t === "vaultverse" ? "vaultverse" : "vaults";
  });
  const [query, setQuery] = useState("");
  const [vvUsers, setVvUsers] = useState<VaultverseUser[]>([]);
  const [vvVaults, setVvVaults] = useState<VaultverseVault[]>([]);
  const [vvLoading, setVvLoading] = useState(false);

  const { owned, shared } = partitionVaultMembership(projects);
  const hasRoles = projects.some((p) => p.membership_role);
  const ownedList = hasRoles ? owned : projects;
  const sharedList = hasRoles ? shared : [];

  const handle = String(profile?.handle || ownedList[0]?.owner_slug || "").replace(/^@/, "");
  const displayName = String(profile?.displayName || handle || "You").trim() || "You";
  const initial = (displayName[0] || "V").toUpperCase();
  const vaultCount = ownedList.length;
  const sealMoments = ownedList.reduce((n, p) => n + (p.state_count || 0), 0);

  const selectTab = useCallback((next: UniverseTab) => {
    setTab(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === "vaultverse") url.searchParams.set("tab", "vaultverse");
    else url.searchParams.delete("tab");
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  }, []);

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

  const pills = useMemo(() => vvVaults.slice(0, 12), [vvVaults]);

  return (
    <section className="esi-project-list" aria-labelledby="esi-vaults-heading">
      <div className="esi-vaults-tabs" role="tablist" aria-label="Vaults and Vaultverse">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "vaults"}
          className={`esi-vaults-tabs__btn${tab === "vaults" ? " is-active" : ""}`}
          onClick={() => selectTab("vaults")}
        >
          Vaults
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "vaultverse"}
          className={`esi-vaults-tabs__btn${tab === "vaultverse" ? " is-active" : ""}`}
          onClick={() => selectTab("vaultverse")}
        >
          Vaultverse
        </button>
        {refreshing ? (
          <span className="esi-vaults-tabs__quiet">Updating…</span>
        ) : null}
      </div>

      {tab === "vaults" ? (
        <>
          <header className="esi-vaults-hero">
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
                  {displayName}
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
                {canCreateProject && createProjectHref ? (
                  <Link href={createProjectHref} className={createBtnClass}>
                    New vault
                  </Link>
                ) : (
                  <Button variant="primary" onClick={onCreateProject} disabled={!canCreateProject}>
                    New vault
                  </Button>
                )}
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
                <span className="esi-vaults-hero__stat-label">Seals / moments</span>
                <span className="esi-vaults-hero__stat-value">{sealMoments}</span>
              </div>
              <div>
                <span className="esi-vaults-hero__stat-label">Shared</span>
                <span className="esi-vaults-hero__stat-value">{sharedList.length}</span>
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
              {canCreateProject && createProjectHref ? (
                <Link href={createProjectHref} className={`${createBtnClass} mt-4`}>
                  Create vault
                </Link>
              ) : null}
            </div>
          ) : (
            <>
              <p className="esi-vaults-section-label">Your vaults</p>
              <MasonryGrid
                projects={ownedList}
                ownedProjects={ownedList}
                pinIds={pinIds}
                onPinsChange={onPinsChange}
              />
              {sharedList.length > 0 ? (
                <>
                  <p className="esi-vaults-section-label">Shared with you</p>
                  <MasonryGrid
                    projects={sharedList}
                    ownedProjects={ownedList}
                    pinIds={pinIds}
                    onPinsChange={onPinsChange}
                  />
                </>
              ) : null}
            </>
          )}
        </>
      ) : (
        <div className="esi-vaultverse">
          <h2 className="esi-vaultverse__title">Vaultverse</h2>
          <p className="esi-vaultverse__lede">
            Trending Seal faces, then search people and public vaults.
          </p>
          <label className="esi-vaultverse__search">
            <span className="sr-only">Search Vaultverse</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search @username or vault"
              className="esi-vaultverse__input"
            />
          </label>

          <p className="esi-vaults-section-label">
            {query.trim() ? "Results" : "Trending pills"}
          </p>
          {vvLoading && pills.length === 0 ? (
            <p className="text-sm text-[var(--esi-text-muted)]">Loading Vaultverse…</p>
          ) : null}
          <div className="esi-vault-pills">
            {pills.map((v) => (
              <PillCard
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

          {vvUsers.length > 0 ? (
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
              No people or public vaults match “{query.trim()}”.
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
import { ProjectCard } from "./ProjectCard";
import { PaidPlanMark } from "./PaidPlanMark";
import { VaultFaceMedia } from "./VaultFaceMedia";
import { VaultsFloatingDock, type VaultsDockSurface } from "./VaultsFloatingDock";
import { partitionVaultMembership } from "@/lib/projects/vault-membership";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { buildVaultsPulseFromProjects } from "@/lib/projects/vaults-pulse";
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
  cover_media_kind?: "image" | "video" | null;
  owner_handle: string;
};

interface ProjectListProps {
  projects: ProjectWithMeta[];
  canCreateProject: boolean;
  createProjectHref?: string;
  onCreateProject?: () => void;
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
  onCoverChange?: (
    projectId: string,
    coverPreviewUrl: string,
    coverMediaKind?: "image" | "video" | null,
  ) => void;
  profile?: ProfileSeed | null;
  plan?: PlanSlug;
  refreshing?: boolean;
}

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

function MasonryGrid({
  projects,
  ownedProjects,
  pinIds,
  onPinsChange,
  onCoverChange,
  slim = false,
}: {
  projects: ProjectWithMeta[];
  ownedProjects: ProjectWithMeta[];
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
  onCoverChange?: (
    projectId: string,
    coverPreviewUrl: string,
    coverMediaKind?: "image" | "video" | null,
  ) => void;
  slim?: boolean;
}) {
  return (
    <div className={`esi-vault-masonry${slim ? " esi-vault-masonry--slim" : ""}`}>
      {projects.map((p) => (
        <div key={p.id} className="esi-vault-masonry__item">
          <ProjectCard
            project={p}
            pinIds={pinIds}
            ownedProjects={ownedProjects}
            onPinsChange={onPinsChange}
            onCoverChange={onCoverChange}
            stillsOnly={slim}
          />
        </div>
      ))}
    </div>
  );
}

function VaultCardPill({
  href,
  cover,
  coverKind,
  title,
  index,
}: {
  href: string;
  cover?: string | null;
  coverKind?: "image" | "video" | null;
  title: string;
  index: number;
}) {
  const h = (index % 4) + 1;
  return (
    <Link href={href} className={`esi-vv-card-pill esi-vv-card-pill--h${h}`} aria-label={title}>
      <span className="esi-vv-card-pill__media">
        {cover ? (
          <VaultFaceMedia src={cover} kind={coverKind} />
        ) : (
          <span className="esi-vv-card-pill__empty">Seal</span>
        )}
      </span>
      <span className="esi-vv-card-pill__more" aria-hidden>
        ···
      </span>
    </Link>
  );
}

function RecordsLine({
  series,
  total,
}: {
  series: { label: string; value: number }[];
  total: number;
}) {
  const max = Math.max(1, ...series.map((s) => s.value));
  const w = 320;
  const h = 88;
  const pad = 4;
  const pts = series.map((s, i) => {
    const x = pad + (i / Math.max(1, series.length - 1)) * (w - pad * 2);
    const y = h - pad - (s.value / max) * (h - pad * 2);
    return `${x},${y}`;
  });
  const area = `M${pad},${h - pad} L${pts.join(" L")} L${w - pad},${h - pad} Z`;
  const line = pts.length ? `M${pts.join(" L")}` : "";
  const first = series[0]?.label || "";
  const last = series[series.length - 1]?.label || "Today";

  return (
    <div className="esi-vaurs-records">
      <p className="esi-vaurs-records__label">Records</p>
      <p className="esi-vaurs-records__total">{total.toLocaleString()} seals</p>
      <svg className="esi-vaurs-records__chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Seal records over time">
        <path className="esi-vaurs-records__area" d={area} />
        <path className="esi-vaurs-records__line" d={line} fill="none" strokeWidth="2.2" />
      </svg>
      <div className="esi-vaurs-records__axis">
        <span>{first}</span>
        <span>{last}</span>
      </div>
    </div>
  );
}

function parseSurface(raw: string | null): VaultsDockSurface {
  if (raw === "vaultverse" || raw === "verse" || raw === "vaults" || raw === "vaurs") return raw;
  return "vaurs";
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
    if (typeof window === "undefined") return "vaurs";
    return parseSurface(new URLSearchParams(window.location.search).get("tab"));
  });
  const [vvMode, setVvMode] = useState<VaultverseMode>("pills");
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

  const pulse = useMemo(() => buildVaultsPulseFromProjects(ownedList), [ownedList]);

  const selectTab = useCallback((next: VaultsDockSurface) => {
    setTab(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === "vaurs") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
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

  const loadVaultverse = useCallback(async (q: string, feedMode?: "verse" | "trending") => {
    setVvLoading(true);
    try {
      const qs = q.trim()
        ? `?q=${encodeURIComponent(q.trim())}`
        : feedMode === "verse"
          ? "?mode=verse"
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
    if (tab !== "vaultverse" && tab !== "verse") return;
    const t = window.setTimeout(() => {
      void loadVaultverse(query, tab === "verse" ? "verse" : undefined);
    }, query.trim() ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [tab, query, loadVaultverse]);

  const pills = useMemo(() => vvVaults.slice(0, 36), [vvVaults]);

  const hero = (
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
          {handle ? <p className="esi-vaults-hero__handle">@{handle}</p> : null}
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
          <span className="esi-vaults-hero__stat-label">Active days</span>
          <span className="esi-vaults-hero__stat-value">{pulse.contributions}</span>
        </div>
      </div>
    </header>
  );

  return (
    <section className="esi-project-list esi-project-list--docked" aria-labelledby="esi-vaults-heading">
      {refreshing ? (
        <p className="esi-vaults-tabs__quiet esi-vaults-tabs__quiet--float">Updating…</p>
      ) : null}

      {tab === "vaurs" ? (
        <div className="esi-vaurs">
          {hero}
          <div className="esi-vaurs-pulse" aria-label={`Pulse ${pulse.year}`}>
            <div className="esi-vaurs-pulse__head">
              <p className="esi-vaurs-pulse__count">
                <strong>{pulse.contributions}</strong> Seal days in {pulse.year}
              </p>
            </div>
            <div className="esi-vaurs-pulse__months" aria-hidden>
              {MONTHS.map((m, i) => (
                <span key={`${m}-${i}`}>{m}</span>
              ))}
            </div>
            <div className="esi-vaurs-pulse__grid" role="img" aria-label="Seal activity calendar">
              {pulse.heatmap.map((week, wi) => (
                <div key={wi} className="esi-vaurs-pulse__week">
                  {week.map((level, di) => (
                    <span
                      key={di}
                      className={`esi-vaurs-pulse__cell esi-vaurs-pulse__cell--${level}`}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div className="esi-vaurs-pulse__legend">
              <span>Less</span>
              <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--0" />
              <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--1" />
              <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--2" />
              <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--3" />
              <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--4" />
              <span>More</span>
            </div>
          </div>
          <RecordsLine series={pulse.recordSeries} total={pulse.totalRecords} />
          <p className="esi-vaurs-models__label">Your vault feed</p>
          <p className="esi-vaurs-models__hint">
            Stills are how you look in Vaultverse. Tap a face to adjust; ··· to open the vault.
          </p>
          {ownedList.length === 0 ? (
            <p className="esi-vv-card-pills__empty">Create a vault, then add its still face.</p>
          ) : (
            <MasonryGrid
              projects={ownedList}
              ownedProjects={ownedList}
              pinIds={pinIds}
              onPinsChange={onPinsChange}
              onCoverChange={onCoverChange}
              slim
            />
          )}
        </div>
      ) : null}

      {tab === "vaults" ? (
        <>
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
              <h2 id="esi-vaults-heading" className="sr-only">
                Your vaults
              </h2>
              <MasonryGrid
                projects={ownedList}
                ownedProjects={ownedList}
                pinIds={pinIds}
                onPinsChange={onPinsChange}
                onCoverChange={onCoverChange}
                slim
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
                    slim
                  />
                </>
              ) : null}
            </>
          )}
        </>
      ) : null}

      {tab === "vaultverse" ? (
        <div className="esi-vaultverse esi-vaultverse--worlds">
          <header className="esi-vaultverse__head">
            <h2 className="esi-vaultverse__title">Vaultverse</h2>
            <p className="esi-vaultverse__lede">Public vault worlds. Stills only.</p>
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
                  ["pills", "Vault cards"],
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
            <div className="esi-vv-card-pills" aria-label="Vault card pills">
              <p className="esi-vv-card-pills__lede">Pills of vault cards. Mismatched stills.</p>
              {pills.length === 0 && !vvLoading ? (
                <p className="esi-vv-card-pills__empty">
                  No public vault faces yet. Seal stills appear here when vaults go public.
                </p>
              ) : (
                <div className="esi-vv-card-pills__masonry">
                  {pills.map((v, i) => (
                    <VaultCardPill
                      key={v.id}
                      index={i}
                      href={publicVaultDetailsHref({
                        handle: v.owner_handle,
                        vaultId: v.id,
                        slug: v.slug,
                        visibility: "public",
                      })}
                      cover={v.cover_preview_url}
                      coverKind={v.cover_media_kind}
                      title={v.title}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {(vvMode === "trending" || vvMode === "explore") && pills.length > 0 ? (
            <div className="esi-vv-card-pills__masonry">
              {pills.map((v, i) => (
                <VaultCardPill
                  key={v.id}
                  index={i}
                  href={publicVaultDetailsHref({
                    handle: v.owner_handle,
                    vaultId: v.id,
                    slug: v.slug,
                    visibility: "public",
                  })}
                  cover={v.cover_preview_url}
                  coverKind={v.cover_media_kind}
                  title={v.title}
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
        </div>
      ) : null}

      {tab === "verse" ? (
        <div className="esi-verse">
          <h2 className="esi-vaultverse__title">Verse</h2>
          <p className="esi-vaultverse__lede">
            Daily public vault stills. Yours and everyone else&apos;s published faces.
          </p>
          <label className="esi-vaultverse__search">
            <span className="sr-only">Search Verse</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search @username or vault"
              className="esi-vaultverse__input"
            />
          </label>
          {vvLoading && pills.length === 0 ? (
            <p className="text-sm text-[var(--esi-text-muted)]">Loading Verse…</p>
          ) : null}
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
          {pills.length > 0 ? (
            <div className="esi-vv-card-pills__masonry esi-verse__feed" aria-label="Verse still feed">
              {pills.map((v, i) => (
                <VaultCardPill
                  key={v.id}
                  index={i}
                  href={
                    v.owner_handle
                      ? `/u/${encodeURIComponent(v.owner_handle)}`
                      : publicVaultDetailsHref({
                          handle: v.owner_handle,
                          vaultId: v.id,
                          slug: v.slug,
                          visibility: "public",
                        })
                  }
                  cover={v.cover_preview_url}
                  coverKind={v.cover_media_kind}
                  title={v.owner_handle ? `@${v.owner_handle} · ${v.title}` : v.title}
                />
              ))}
            </div>
          ) : null}
          {!vvLoading && pills.length === 0 && vvUsers.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--esi-text-muted)]">
              {query.trim()
                ? `No people or public vaults match "${query.trim()}".`
                : "No public vault stills yet. Publish a vault to appear in Verse."}
            </p>
          ) : null}
        </div>
      ) : null}

      <VaultsFloatingDock
        surface={tab}
        onSurface={selectTab}
        onNewVault={goNewVault}
        canCreate={canCreateProject}
      />
    </section>
  );
}

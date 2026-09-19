"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { VaultAccessControls } from "@/components/projects/VaultAccessControls";
import { VaultCollaboratorsPanel } from "@/components/projects/VaultCollaboratorsPanel";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";
import {
  normalizeVaultHubTab,
  openHostLabel,
  productRoleLabel,
  sheetCountCopy,
  vaultHubTabLabel,
  vaultHubTabsForRole,
  VAULT_HUB_DEFAULT_TAB,
  type OpenHost,
  type VaultHubTab,
} from "@/lib/projects/vault-hub";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { VaultReviewsPanel } from "@/components/projects/VaultReviewsPanel";
import { VaultLinePanel } from "@/components/projects/VaultLinePanel";
import { VaultChecksPanel } from "@/components/projects/VaultChecksPanel";
import { VaultPinupProgressPanel } from "@/components/projects/VaultPinupProgressPanel";
import { CritPanel } from "@/components/projects/CritPanel";
import { FORK_COPY } from "@/lib/projects/vault-vocab";
import { publicVaultDetailsHref, vaultSidebarDisplayPath } from "@/lib/projects/public-vault-href";
import { normalizeLineQuery } from "@/lib/projects/line";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";
import type { ProjectRole } from "@/lib/db/project-access-types";
import { Ii1ForkActionIcon } from "@/components/feed/Ii1ActionIcons";
import { ClonePackageButton } from "@/components/projects/ClonePackageButton";
import { VaultIconButton } from "@/components/vault/VaultIconButton";
import { VaultInviteIcon, VaultSealsIcon } from "@/components/vault/VaultActionIcons";
import { ZipInboxPanel } from "@/components/projects/ZipInboxPanel";
import { VaultHubIcon } from "./VaultHubIcon";
import { isVaultProductHost } from "@/lib/config/public-hosts";
import {
  prefetchProjectChronicle,
  scheduleChronicleIdle,
} from "@/lib/media/prefetch-project-chronicle";

type SheetRow = {
  sheet_key: string;
  ext: string;
  kind_label: string;
  tool: string | null;
  open_host: OpenHost;
  main_tip_id: string | null;
  main_tip_label: string | null;
  main_tip_at: string | null;
  open_pinups: number;
  lane_keys?: string[];
  claim?: {
    claimed: boolean;
    actor_label: string | null;
    lane_key: string | null;
  };
  pull_required?: boolean;
};

type VaultHubProps = {
  project: ProjectWithMeta;
  plan: PlanSlug | null;
  currentUserId: string | null;
  origin: string;
  isOwner: boolean;
  isShared: boolean;
  deleting: boolean;
  onDelete: () => void;
  onProjectUpdated: (p: ProjectWithMeta) => void;
  childrenChronicle: ReactNode;
  emptySetup: ReactNode;
};

export function VaultHub({
  project,
  plan,
  currentUserId,
  origin,
  isOwner,
  isShared,
  deleting,
  onDelete,
  onProjectUpdated,
  childrenChronicle,
  emptySetup,
}: VaultHubProps) {
  const router = useRouter();
  const role = (project.membership_role || "owner") as ProjectRole | string;
  const hubTabs = useMemo(() => {
    const order: VaultHubTab[] = ["chronicle", "pinups", "sheets", "line", "people", "office_hours", "checks", "crit", "settings"];
    return order.filter(t => vaultHubTabsForRole(role).includes(t));
  }, [role]);
  const [tab, setTab] = useState<VaultHubTab>(VAULT_HUB_DEFAULT_TAB);
  const [sheets, setSheets] = useState<SheetRow[]>([]);
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sheetFilter, setSheetFilter] = useState("");
  const [peopleCount, setPeopleCount] = useState(0);
  const [openPinups, setOpenPinups] = useState(0);
  const [pinupFromUrl, setPinupFromUrl] = useState<string | null>(null);
  const [focusVaultLine, setFocusVaultLine] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [vaultSearch, setVaultSearch] = useState("");
  /** Keep Moments (chronicle) mounted after first visit so dock switches stay warm. */
  const [chronicleMounted, setChronicleMounted] = useState(false);

  const prefetchMoments = useCallback(() => {
    void prefetchProjectChronicle(project.id);
  }, [project.id]);

  useEffect(() => {
    // Prefetch Moments chronicle as soon as the vault desk mounts.
    return scheduleChronicleIdle(() => {
      prefetchMoments();
      setChronicleMounted(true);
    }, 900);
  }, [prefetchMoments]);

  useEffect(() => {
    if (tab === "chronicle") setChronicleMounted(true);
  }, [tab]);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [sRes, pRes, cRes] = await Promise.all([
        fetch(`/api/projects/${project.id}/sheets`, { cache: "no-store" }),
        fetch(`/api/projects/${project.id}/pull-requests`, { cache: "no-store" }),
        fetch(`/api/projects/${project.id}/collaborators`, { cache: "no-store" }),
      ]);
      const sJson = (await sRes.json().catch(() => ({}))) as { sheets?: SheetRow[] };
      if (sRes.ok && Array.isArray(sJson.sheets)) {
        setSheets(sJson.sheets);
        setActiveSheet((cur) => cur || sJson.sheets?.[0]?.sheet_key || null);
      }
      const pJson = (await pRes.json().catch(() => ({}))) as {
        pull_requests?: Array<{ status?: string }>;
      };
      if (pRes.ok && Array.isArray(pJson.pull_requests)) {
        setOpenPinups(
          pJson.pull_requests.filter((r) => {
            const st = String(r.status || "open");
            return st !== "merged" && st !== "folded" && st !== "closed";
          }).length
        );
      }
      const cJson = (await cRes.json().catch(() => ({}))) as {
        collaborators?: unknown[];
      };
      if (cRes.ok && Array.isArray(cJson.collaborators)) {
        setPeopleCount(cJson.collaborators.length + 1);
      } else {
        setPeopleCount(1);
      }
    } catch {
      setLoadError("Could not load sheets.");
    }
  }, [project.id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    const nextTab = normalizeVaultHubTab(q.get("tab"));
    const pinup = String(q.get("pinup") || q.get("review") || "").trim();
    const line = normalizeLineQuery(q.get("line"));
    const hash = window.location.hash.replace(/^#/, "");
    const wantChronicle =
      q.get("chronicle") === "1" ||
      q.get("from") === "desktop" ||
      hash === "chronicle" ||
      hash.startsWith("state-");
    setPinupFromUrl(pinup || null);
    setFocusVaultLine(line === "vault");
    if (pinup || line === "thread") setTab("office_hours");
    else if (line === "vault" && hubTabs.includes("line")) setTab("line");
    else if (wantChronicle && hubTabs.includes("chronicle")) {
      setChronicleMounted(true);
      setTab("chronicle");
    } else if (hubTabs.includes(nextTab)) {
      if (nextTab === "chronicle") setChronicleMounted(true);
      setTab(nextTab);
    } else setTab(VAULT_HUB_DEFAULT_TAB);
  }, [hubTabs]);

  function go(next: VaultHubTab) {
    if (!hubTabs.includes(next)) {
      setTab(VAULT_HUB_DEFAULT_TAB);
      return;
    }
    if (next === "chronicle") {
      setChronicleMounted(true);
      prefetchMoments();
    }
    setTab(next);
    setFocusVaultLine(next === "line");
    document.querySelector(".esi-workspace__content")?.scrollTo({ top: 0 });
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  }

  const active = sheets.find((s) => s.sheet_key === activeSheet) || sheets[0] || null;
  const filteredSheets = useMemo(() => {
    const q = sheetFilter.trim().toLowerCase();
    if (!q) return sheets;
    return sheets.filter((s) => s.sheet_key.toLowerCase().includes(q) || s.kind_label.toLowerCase().includes(q));
  }, [sheets, sheetFilter]);

  const vis = String(project.visibility || "private");
  const visLabel = vis.charAt(0).toUpperCase() + vis.slice(1);
  const vaultHref = publicVaultDetailsHref({
    handle: project.owner_slug,
    vaultId: project.id,
    slug: project.slug,
    visibility: project.visibility,
  });
  const vaultPath = vaultSidebarDisplayPath({
    handle: project.owner_slug,
    slug: project.slug,
    title: project.title,
  });

  const searchTabs: VaultHubTab[] = ["office_hours", "checks", "crit", "pinups"];
  const showVaultSearch = searchTabs.includes(tab);
  const [vaultHomeHref, setVaultHomeHref] = useState("/projects");
  useEffect(() => {
    if (isVaultProductHost(window.location.hostname)) {
      setVaultHomeHref("/projects?tab=verse");
    }
  }, []);

  return (
    <div className="esi-vault-desk">
      <header className="esi-vault-desk__crumb">
        <Link href={vaultHomeHref} className="esi-vault-desk__back">
          ← Back
        </Link>
        <span className="esi-vault-desk__owner">{project.owner_slug || "you"}</span>
        <span className="esi-vault-desk__slash">/</span>
        <h1 className="esi-vault-desk__name">{project.title}</h1>
        <span className={`esi-vault-desk__vis esi-vault-desk__vis--${vis}`}>{visLabel}</span>
        {isShared ? <span className="esi-vault-desk__shared">Shared with me</span> : null}
        <span className="esi-vault-desk__role-pill">{productRoleLabel(role)}</span>
      </header>

      <nav className="esi-vault-desk__tabs esi-vault-detail-dock" aria-label="Vault sections">
        {hubTabs.map((t) => (
          <button
            key={t}
            type="button"
            className={`esi-vault-desk__tab${tab === t ? " is-active" : ""}`}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => go(t)}
            onMouseEnter={() => {
              if (t === "chronicle") prefetchMoments();
            }}
            onFocus={() => {
              if (t === "chronicle") prefetchMoments();
            }}
            onPointerDown={() => {
              if (t === "chronicle") prefetchMoments();
            }}
          >
            <VaultHubIcon name={t} />
            <span>{vaultHubTabLabel(t)}</span>
            {t === "office_hours" && openPinups > 0 ? (
              <span className="esi-vault-desk__badge">{openPinups}</span>
            ) : null}
            {t === "checks" && openPinups > 0 ? <span className="esi-vault-desk__badge">{openPinups}</span> : null}
            {t === "people" && peopleCount > 0 ? <span className="esi-vault-desk__badge">{peopleCount}</span> : null}
          </button>
        ))}
      </nav>

      {showVaultSearch ? (
        <label className="esi-vault-desk__search-wrap">
          <span className="sr-only">Search Office Hours, Checks, Crit, and Pinup</span>
          <input
            type="search"
            className="esi-vault-hub__input esi-vault-desk__search"
            value={vaultSearch}
            onChange={(e) => setVaultSearch(e.target.value)}
            placeholder="Search Office Hours, Checks, Crit, Pinup"
            aria-label="Search vault workflow"
          />
        </label>
      ) : null}

      {loadError ? <p className="esi-vault-hub__warn">{loadError}</p> : null}

      <div className="esi-vault-desk__grid">
        <div className="esi-vault-desk__main">
          {chronicleMounted || tab === "chronicle" ? (
            <section
              className={`esi-vault-desk__section esi-vault-desk__keepalive-panel${tab === "chronicle" ? " is-active" : " is-hidden"}`}
              aria-hidden={tab !== "chronicle"}
              inert={tab !== "chronicle" || undefined}
              data-vault-tab="chronicle"
            >
              <div className="esi-vault-desk__card-head">
                <div>
                  <p className="esi-vault-desk__kicker">Moments</p>
                </div>
                <div className="esi-vault-desk__head-actions">
                  <Link
                    href={`/studio?vault=${encodeURIComponent(project.id)}`}
                    className="esi-vault-desk__btn esi-vault-desk__btn--primary"
                  >
                    Open in Studio
                  </Link>
                </div>
              </div>
              {childrenChronicle}
            </section>
          ) : null}

          {tab === "sheets" ? (
            <>
              <section className="esi-vault-desk__section">
                <div className="esi-vault-desk__card-head">
                  <div>
                    <p className="esi-vault-desk__kicker">Sheets</p>
                  </div>
                  <div className="esi-vault-desk__head-actions">
                    <Link href={ESI_DESK_DOWNLOAD_HREF} className="esi-vault-desk__chip">
                      Desktop
                    </Link>
                  </div>
                </div>

                <div className="esi-vault-desk__lanebar">
                  <span className="esi-vault-desk__lane">main</span>
                  <span className="esi-vault-desk__muted">{sheetCountCopy(sheets.length)}</span>
                  {sheets.length > 0 ? (
                    <input
                      className="esi-vault-hub__input esi-vault-desk__filter"
                      value={sheetFilter}
                      onChange={(e) => setSheetFilter(e.target.value)}
                      placeholder="Go to file"
                      aria-label="Go to file"
                    />
                  ) : null}
                </div>

                {sheets.length === 0 ? (
                  <div className="esi-vault-quest">{emptySetup}</div>
                ) : (
                  <table className="esi-vault-sheets">
                    <caption className="sr-only">Sheets in this vault</caption>
                    <thead>
                      <tr>
                        <th>Sheet</th>
                        <th>Kind</th>
                        <th>Host</th>
                        <th>Main tip</th>
                        <th>Office Hours</th>
                        <th>Open</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSheets.map((s) => {
                        const selected = s.sheet_key === (active?.sheet_key || "");
                        return (
                          <tr
                            key={s.sheet_key}
                            className={selected ? "is-selected" : undefined}
                            onClick={() => setActiveSheet(s.sheet_key)}
                          >
                            <td>{s.sheet_key}</td>
                            <td>
                              <span className="esi-vault-sheets__kind">{s.ext || s.kind_label}</span>
                            </td>
                            <td>{s.tool || s.open_host}</td>
                            <td>{s.main_tip_label || "none yet"}</td>
                            <td>{s.open_pinups}</td>
                            <td>{openHostLabel(s.open_host)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
                {active ? (
                  <div className="esi-vault-look">
                    <p className="esi-vault-desk__kicker">Selected sheet</p>
                    <h2 className="esi-vault-desk__empty-title">{active.sheet_key}</h2>
                    <p className="esi-vault-desk__hint">
                      Main tip: {active.main_tip_label || "none yet"}
                      {active.open_pinups > 0 ? ` · ${active.open_pinups} open Office Hours` : ""}
                    </p>
                    <div className="esi-vault-desk__empty-actions">
                      <button
                        type="button"
                        className="esi-vault-desk__btn esi-vault-desk__btn--primary"
                        onClick={() => {
                          if (!active) {
                            go("chronicle");
                            return;
                          }
                          const url = new URL(window.location.href);
                          url.searchParams.set("tab", "chronicle");
                          url.searchParams.set("view", "seals");
                          url.searchParams.set("sheet", active.sheet_key);
                          url.searchParams.delete("depth");
                          url.searchParams.delete("seal");
                          setTab("chronicle");
                          router.replace(`${url.pathname}${url.search}`, { scroll: false });
                        }}
                      >
                        View moments
                      </button>
                      {active.open_pinups > 0 ? (
                        <button type="button" className="esi-vault-desk__btn" onClick={() => go("office_hours")}>
                          Office Hours
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </section>

              {project.readme ? (
                <section className="esi-vault-desk__section">
                  <p className="esi-vault-desk__kicker">README</p>
                  <pre className="esi-vault-desk__readme">{project.readme}</pre>
                </section>
              ) : null}

              {isOwner || role === "maintainer" ? (
                <section className="esi-vault-desk__section">
                  <p className="esi-vault-desk__kicker">Fork Zip</p>
                  <ZipInboxPanel projectId={project.id} />
                </section>
              ) : null}
            </>
          ) : null}

          {tab === "office_hours" ? (
            <VaultReviewsPanel projectId={project.id} role={role} initialPinupId={pinupFromUrl} searchQuery={vaultSearch} />
          ) : null}

          {tab === "checks" ? (
            <VaultChecksPanel
              projectId={project.id}
              searchQuery={vaultSearch}
              onOpenCrit={() => go("crit")}
              onOpenOfficeHours={() => go("office_hours")}
              onOpenPinup={() => go("pinups")}
            />
          ) : null}

          {tab === "crit" ? (
            <CritPanel
              projectId={project.id}
              searchQuery={vaultSearch}
              initialPinupId={pinupFromUrl}
              onOpenChronicle={() => go("chronicle")}
              onOpenOfficeHours={() => go("office_hours")}
              onOpenChecks={() => go("checks")}
            />
          ) : null}

          {tab === "pinups" ? (
            <VaultPinupProgressPanel
              projectId={project.id}
              searchQuery={vaultSearch}
              onOpenOfficeHours={() => go("office_hours")}
              onOpenChecks={() => go("checks")}
            />
          ) : null}

          {tab === "line" && hubTabs.includes("line") ? <VaultLinePanel projectId={project.id} autofocus={focusVaultLine} /> : null}
          {tab === "people" && hubTabs.includes("people") ? (
            <>
              <section className="esi-vault-desk__section">
                <VaultCollaboratorsPanel
                  projectId={project.id}
                  plan={plan}
                  currentUserId={currentUserId}
                />
              </section>

            </>
          ) : null}

          {tab === "settings" && hubTabs.includes("settings") ? (
            <section className="esi-vault-desk__section">
              <p className="esi-vault-desk__kicker">Settings</p>
              {isOwner ? (
                <>
                  <VaultAccessControls project={project} onUpdated={onProjectUpdated} />
                  <div className="esi-vault-desk__empty-actions">
                    <Button variant="secondary" onClick={onDelete} disabled={deleting}>
                      {deleting ? "Deleting…" : "Delete vault"}
                    </Button>
                  </div>
                </>
              ) : (
                <p className="esi-vault-desk__lede">Members can Leave from People. Only the owner changes visibility.</p>
              )}
            </section>
          ) : null}
        </div>

        <aside className="esi-vault-desk__about" aria-label="About this vault"><details><summary>About this vault</summary>
          <section>
            <div className="esi-vault-desk__about-head">
              <h2 className="esi-vault-desk__about-title">About</h2>
            </div>

            <dl className="esi-vault-desk__kv">
              <div>
                <dt>Vault</dt>
                <dd>{project.title}</dd>
              </div>
              <div>
                <dt>Visibility</dt>
                <dd>
                  <span className={`esi-vault-desk__vis esi-vault-desk__vis--${vis}`}>{visLabel}</span>
                </dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{productRoleLabel(role)}</dd>
              </div>
              <div>
                <dt>Folder</dt>
                <dd>
                  <Link href={ESI_DESK_DOWNLOAD_HREF} className="esi-vault-desk__link">
                    Bind in Desktop
                  </Link>
                </dd>
              </div>
            </dl>

            <a className="esi-vault-desk__web-card" href={vaultHref}>
              <span className="esi-vault-desk__web-path">{vaultPath}</span>
            </a>

            <div className="esi-vault-desk__icon-toolbar" aria-label="Vault actions">
              <VaultIconButton
                label="Moments"
                icon={<VaultSealsIcon />}
                title="Open Moments Chronicle"
                onMouseEnter={prefetchMoments}
                onFocus={prefetchMoments}
                onPointerDown={prefetchMoments}
                onClick={() => {
                  prefetchMoments();
                  setChronicleMounted(true);
                  const url = new URL(window.location.href);
                  url.searchParams.set("tab", "chronicle");
                  url.searchParams.set("view", "moments");
                  setTab("chronicle");
                  router.replace(`${url.pathname}${url.search}`, { scroll: false });
                }}
              />
              <VaultIconButton
                label="Fork"
                icon={<Ii1ForkActionIcon />}
                title={FORK_COPY}
                onClick={() => setForkOpen(true)}
              />
              <ClonePackageButton projectId={project.id} iconOnly />
              {isOwner || role === "maintainer" ? (
                <VaultIconButton
                  label="Invite"
                  icon={<VaultInviteIcon />}
                  title="Invite collaborators"
                  onClick={() => go("people")}
                />
              ) : null}
            </div>
          </section>

          <ul className="esi-vault-desk__stats" aria-label="Vault stats">
            <li>
              <span>Stars</span>
              <strong>{project.star_count || 0}</strong>
            </li>
            <li>
              <span>Views</span>
              <strong>{project.public_page_visits || 0}</strong>
            </li>
            <li>
              <span>Copies</span>
              <strong>{project.fork_count || 0}</strong>
            </li>
            <li>
              <span>Sheets</span>
              <strong>{sheets.length}</strong>
            </li>
          </ul>
        </details></aside>
      </div>

      <ForkVaultModal
        open={forkOpen}
        onClose={() => setForkOpen(false)}
        parentProjectId={project.id}
        parentTitle={project.title}
      />
    </div>
  );
}


"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { VaultAccessControls } from "@/components/projects/VaultAccessControls";
import { VaultCollaboratorsPanel } from "@/components/projects/VaultCollaboratorsPanel";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";
import {
  normalizeVaultHubTab,
  openHostLabel,
  overviewNextAction,
  primaryOpenActions,
  productRoleLabel,
  sheetCountCopy,
  shortenVaultId,
  vaultHubTabLabel,
  vaultHubTabsForRole,
  vaultRoleSentence,
  type OpenHost,
  type VaultHubTab,
} from "@/lib/projects/vault-hub";
import { vaultCloneDirName } from "@/lib/projects/start-paths";
import { ZipInboxPanel } from "@/components/projects/ZipInboxPanel";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { VaultReviewsPanel } from "@/components/projects/VaultReviewsPanel";
import { VaultLinePanel } from "@/components/projects/VaultLinePanel";
import { VaultChecksPanel } from "@/components/projects/VaultChecksPanel";
import { VaultPinupProgressPanel } from "@/components/projects/VaultPinupProgressPanel";
import { CritPanel } from "@/components/projects/CritPanel";
import { CLONE_COPY, FORK_COPY, KNIFE_COPY } from "@/lib/projects/vault-vocab";
import {
  COMPARE_LOOKING_COPY,
  FOLD_IS_VERSION_COPY,
  SHEET_SYNC_COPY,
  mapSheetLooks,
  mappingLine,
} from "@/lib/projects/sheet-mapping";
import { normalizeLineQuery } from "@/lib/projects/line";
import { canGosSealVault } from "@/lib/projects/vault-membership";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";
import type { ProjectRole } from "@/lib/db/project-access-types";
import { ClonePackageButton } from "@/components/projects/ClonePackageButton";
import { GuestLookShare } from "@/components/projects/GuestLookShare";
import { sheetClaimLine } from "@/lib/projects/sheet-claim";
import { pullFirstBanner } from "@/lib/projects/pull-first";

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
  const role = (project.membership_role || "owner") as ProjectRole | string;
  const hubTabs = useMemo(() => vaultHubTabsForRole(role), [role]);
  const [tab, setTab] = useState<VaultHubTab>("chronicle");
  const [sheets, setSheets] = useState<SheetRow[]>([]);
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sheetFilter, setSheetFilter] = useState("");
  const [peopleCount, setPeopleCount] = useState(0);
  const [openPinups, setOpenPinups] = useState(0);
  const [idCopied, setIdCopied] = useState(false);
  const [pinupFromUrl, setPinupFromUrl] = useState<string | null>(null);
  const [focusVaultLine, setFocusVaultLine] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);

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
    else if (line === "vault" && hubTabs.includes("people")) setTab("people");
    else if (wantChronicle && hubTabs.includes("chronicle")) setTab("chronicle");
    else if (hubTabs.includes(nextTab)) setTab(nextTab);
    else setTab("chronicle");
  }, [hubTabs]);

  function go(next: VaultHubTab) {
    if (!hubTabs.includes(next)) {
      setTab("chronicle");
      return;
    }
    setTab(next);
    setFocusVaultLine(next === "people");
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  }

  const cloneDir = vaultCloneDirName({ slug: project.slug, title: project.title, vaultId: project.id });
  const active = sheets.find((s) => s.sheet_key === activeSheet) || sheets[0] || null;
  const openActions = primaryOpenActions({
    sheetKey: active?.sheet_key,
    tool: active?.tool,
    includeDesktop: true,
  });
  const canSeal = canGosSealVault(role as ProjectRole);
  const filteredSheets = useMemo(() => {
    const q = sheetFilter.trim().toLowerCase();
    if (!q) return sheets;
    return sheets.filter((s) => s.sheet_key.toLowerCase().includes(q) || s.kind_label.toLowerCase().includes(q));
  }, [sheets, sheetFilter]);

  const mapping = mapSheetLooks(
    active?.sheet_key || "",
    sheets.map((s) => s.sheet_key)
  );
  const laneCount = active?.lane_keys?.length || (sheets.length ? 1 : 0);
  const vis = String(project.visibility || "private");
  const visLabel = vis.charAt(0).toUpperCase() + vis.slice(1);
  const webHost = origin ? origin.replace(/^https?:\/\//, "") : "tryesi.com";
  const webPath = `/projects/${project.id}`;
  const idShort = shortenVaultId(project.id);

  async function copyVaultId() {
    try {
      await navigator.clipboard.writeText(project.id);
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 1600);
    } catch {
      setIdCopied(false);
    }
  }

  return (
    <div className="esi-vault-desk">
      <header className="esi-vault-desk__crumb">
        <span className="esi-vault-desk__owner">{project.owner_slug || "you"}</span>
        <span className="esi-vault-desk__slash">/</span>
        <h1 className="esi-vault-desk__name">{project.title}</h1>
        <span className={`esi-vault-desk__vis esi-vault-desk__vis--${vis}`}>{visLabel}</span>
        {isShared ? <span className="esi-vault-desk__shared">Shared with me</span> : null}
        <span className="esi-vault-desk__role-pill">{productRoleLabel(role)}</span>
      </header>

      <nav className="esi-vault-desk__tabs" aria-label="Vault">
        {hubTabs.map((t) => (
          <button
            key={t}
            type="button"
            className={`esi-vault-desk__tab${tab === t ? " is-active" : ""}`}
            aria-selected={tab === t}
            onClick={() => go(t)}
          >
            {vaultHubTabLabel(t)}
            {t === "office_hours" && openPinups > 0 ? (
              <span className="esi-vault-desk__badge">{openPinups}</span>
            ) : null}
            {t === "checks" && openPinups > 0 ? <span className="esi-vault-desk__badge">{openPinups}</span> : null}
            {t === "people" && peopleCount > 0 ? <span className="esi-vault-desk__badge">{peopleCount}</span> : null}
          </button>
        ))}
      </nav>

      {loadError ? <p className="esi-vault-hub__warn">{loadError}</p> : null}

      <div className="esi-vault-desk__grid">
        <div className="esi-vault-desk__main">
          {tab === "chronicle" ? (
            <section className="esi-vault-desk__card esi-vault-desk__card--flush">
              <div className="esi-vault-desk__card-head">
                <div>
                  <p className="esi-vault-desk__kicker">Chronicle</p>
                  <p className="esi-vault-desk__lede">
                    Scrub process, download exact tip, Open in CAD when Desk/Echo can open the sheet. Same Time Machine as
                    Studio.
                  </p>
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
              <section className="esi-vault-desk__card">
                <div className="esi-vault-desk__card-head">
                  <div>
                    <p className="esi-vault-desk__kicker">Sheets</p>
                    <p className="esi-vault-desk__hint">
                      Bind a folder once. This app remembers the path for this vault until you change it. One sheet, Seals as versions.
                    </p>
                  </div>
                  <div className="esi-vault-desk__head-actions">
                    <Link href={ESI_DESK_DOWNLOAD_HREF} className="esi-vault-desk__chip">
                      Folder setup
                    </Link>
                    <span className="esi-vault-desk__chip esi-vault-desk__chip--on">Vault map</span>
                    <span className="esi-vault-desk__chip">Looks</span>
                  </div>
                </div>

                <div className="esi-vault-desk__lanebar">
                  <span className="esi-vault-desk__lane">main</span>
                  <span className="esi-vault-desk__muted">
                    {laneCount} {laneCount === 1 ? "lane" : "lanes"}
                  </span>
                  <span className="esi-vault-desk__muted">{sheetCountCopy(sheets.length)}</span>
                  <input
                    className="esi-vault-hub__input esi-vault-desk__filter"
                    value={sheetFilter}
                    onChange={(e) => setSheetFilter(e.target.value)}
                    placeholder="Go to sheet"
                    aria-label="Go to sheet"
                  />
                  <span className="esi-vault-desk__chip">Add sheet</span>
                  <span className="esi-vault-desk__chip">{active ? openHostLabel(active.open_host) : "Open"}</span>
                </div>

                {sheets.length === 0 ? (
                  <div className="esi-vault-desk__empty">
                    <h2 className="esi-vault-desk__empty-title">Connect a working folder</h2>
                    <p className="esi-vault-desk__lede">
                      Pick the folder where you already design. Desktop shows saved files as sheets. No plugin required.
                    </p>
                    <div className="esi-vault-desk__empty-actions">
                      <Link href={ESI_DESK_DOWNLOAD_HREF} className="esi-vault-desk__btn esi-vault-desk__btn--primary">
                        Open in Desktop
                      </Link>
                      <button type="button" className="esi-vault-desk__btn" onClick={() => go("chronicle")}>
                        Open Chronicle
                      </button>
                    </div>
                    <ul className="esi-vault-desk__glossary">
                      <li>{GOS_VAULT_COPY.glossarySave}</li>
                      <li>{GOS_VAULT_COPY.glossarySeal}</li>
                      <li>Lane = your direction inside this vault (not a Fork)</li>
                    </ul>
                    <p className="esi-vault-desk__lede">{overviewNextAction(role)}</p>
                    {emptySetup}
                  </div>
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
                    <p className="esi-vault-desk__lede">{SHEET_SYNC_COPY}</p>
                    <p className="esi-vault-desk__hint">{FOLD_IS_VERSION_COPY}</p>
                    <p className="esi-vault-desk__hint">{mappingLine(mapping)}</p>
                    <p className="esi-vault-desk__hint">{COMPARE_LOOKING_COPY}</p>
                    {active.claim?.claimed ? (
                      <p className="esi-vault-desk__hint">
                        {sheetClaimLine({
                          sheet_key: active.sheet_key,
                          claimed: true,
                          actor_id: null,
                          actor_label: active.claim.actor_label,
                          lane_key: active.claim.lane_key,
                          claimed_at: null,
                        })}
                      </p>
                    ) : (
                      <p className="esi-vault-desk__hint">{sheetClaimLine({ sheet_key: active.sheet_key, claimed: false, actor_id: null, actor_label: null, lane_key: null, claimed_at: null })}</p>
                    )}
                    {active.pull_required && active.main_tip_id ? (
                      <p className="esi-vault-desk__hint">
                        {pullFirstBanner(active.sheet_key, active.main_tip_label)}
                      </p>
                    ) : null}
                    <div className="esi-vault-compare" aria-label="Compare Looking">
                      <div className="esi-vault-compare__pane">
                        <span>Main</span>
                        <strong>{active.main_tip_label || "no Seal yet"}</strong>
                        <em>{mapping.look_sheet || "Seal viewport"}</em>
                      </div>
                      <div className="esi-vault-compare__pane">
                        <span>This Seal</span>
                        <strong>{active.open_pinups ? "Office Hours tip" : "Working lane"}</strong>
                        <em>{mapping.look_kind === "seal_viewport" ? "Rhino viewport" : mapping.look_kind}</em>
                      </div>
                    </div>
                    <div className="esi-vault-desk__empty-actions">
                      <button type="button" className="esi-vault-desk__btn" onClick={() => go("chronicle")}>
                        Land in Chronicle
                      </button>
                      {active.open_pinups > 0 ? (
                        <button type="button" className="esi-vault-desk__btn esi-vault-desk__btn--primary" onClick={() => go("office_hours")}>
                          Open Office Hours
                        </button>
                      ) : canSeal && role === "contributor" ? (
                        <button type="button" className="esi-vault-desk__btn esi-vault-desk__btn--primary" onClick={() => go("office_hours")}>
                          Start Office Hours
                        </button>
                      ) : null}
                      <button type="button" className="esi-vault-desk__btn" onClick={() => go("pinups")}>
                        Pinup (main)
                      </button>
                    </div>
                  </div>
                ) : null}
              </section>

              <section className="esi-vault-desk__card">
                <p className="esi-vault-desk__kicker">Documentation</p>
                <h2 className="esi-vault-desk__empty-title">README</h2>
                {project.readme ? (
                  <pre className="esi-vault-desk__readme">{project.readme}</pre>
                ) : (
                  <>
                    <p className="esi-vault-desk__lede">
                      No README in this vault yet. Add a short note so teammates understand lanes, tools, and how to
                      hand off work.
                    </p>
                    <p className="esi-vault-desk__hint">
                      Clone folder default: <code>{cloneDir}</code>. Vault id is identity; the folder name may differ.
                    </p>
                    <p className="esi-vault-desk__hint">{CLONE_COPY}</p>
                    <p className="esi-vault-desk__hint">{KNIFE_COPY}</p>
                    <p className="esi-vault-desk__hint">{FORK_COPY}</p>
                  </>
                )}
              </section>

              {isOwner || role === "maintainer" ? (
                <section className="esi-vault-desk__card">
                  <p className="esi-vault-desk__kicker">Fork Zip</p>
                  <ZipInboxPanel projectId={project.id} />
                </section>
              ) : null}
            </>
          ) : null}

          {tab === "office_hours" ? (
            <VaultReviewsPanel projectId={project.id} role={role} initialPinupId={pinupFromUrl} />
          ) : null}

          {tab === "checks" ? (
            <VaultChecksPanel
              projectId={project.id}
              onOpenCrit={() => go("crit")}
              onOpenOfficeHours={() => go("office_hours")}
              onOpenPinup={() => go("pinups")}
            />
          ) : null}

          {tab === "crit" ? (
            <CritPanel
              projectId={project.id}
              role={String(role)}
              initialPinupId={pinupFromUrl}
              onOpenChronicle={() => go("chronicle")}
              onOpenOfficeHours={() => go("office_hours")}
              onOpenChecks={() => go("checks")}
            />
          ) : null}

          {tab === "pinups" ? (
            <VaultPinupProgressPanel
              projectId={project.id}
              onOpenOfficeHours={() => go("office_hours")}
              onOpenChecks={() => go("checks")}
            />
          ) : null}

          {tab === "people" && hubTabs.includes("people") ? (
            <>
              <section className="esi-vault-desk__card">
                <p className="esi-vault-desk__kicker">People</p>
                <p className="esi-vault-desk__lede">{GOS_VAULT_COPY.inviteHint}</p>
                <p className="esi-vault-desk__hint">
                  People is only for vault members. A studio of five: Owner Folds and invites. Every teammate is a
                  Contributor who adds files (Seal, Office Hours, Crit). Pinup shows updates on main. Vault Line is how
                  they talk.
                </p>
                <VaultCollaboratorsPanel
                  projectId={project.id}
                  plan={plan}
                  currentUserId={currentUserId}
                />
              </section>
              <section className="esi-vault-desk__card">
                <VaultLinePanel projectId={project.id} autofocus={focusVaultLine} />
              </section>
            </>
          ) : null}

          {tab === "settings" && hubTabs.includes("settings") ? (
            <section className="esi-vault-desk__card">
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

        <aside className="esi-vault-desk__about" aria-label="About this vault">
          <section>
            <div className="esi-vault-desk__about-head">
              <h2 className="esi-vault-desk__about-title">About</h2>
            </div>
            <p className="esi-vault-desk__hint">{vaultRoleSentence(role)}</p>
            <p className="esi-vault-desk__hint">{overviewNextAction(role)}</p>
            {canSeal && role === "contributor" ? (
              <p className="esi-vault-desk__hint">Sealing to your lane. You cannot overwrite main.</p>
            ) : null}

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
                <dt>Your role</dt>
                <dd>{productRoleLabel(role)}</dd>
              </div>
              <div>
                <dt>Vault ID</dt>
                <dd>
                  <button type="button" className="esi-vault-desk__id" title={project.id} onClick={() => void copyVaultId()}>
                    {idCopied ? "Copied" : idShort}
                  </button>
                </dd>
              </div>
              <div>
                <dt>Linked folder</dt>
                <dd>Bind in Desktop</dd>
              </div>
            </dl>

            <p className="esi-vault-desk__kv-label">Open</p>
            <a className="esi-vault-desk__web-card" href={webPath}>
              <span className="esi-vault-desk__web-host">{webHost}</span>
              <span className="esi-vault-desk__web-path">{webPath}</span>
            </a>
            <div className="esi-vault-desk__about-actions">
              <button
                type="button"
                className="esi-vault-desk__btn esi-vault-desk__btn--primary"
                onClick={() => setForkOpen(true)}
                title={FORK_COPY}
              >
                Fork vault
              </button>
              <ClonePackageButton projectId={project.id} />
              <GuestLookShare
                projectId={project.id}
                visibility={String(project.visibility || "private")}
                origin={origin}
                canShare={isOwner || role === "maintainer"}
              />
              {openActions.map((a) =>
                a.href ? (
                  <Link key={a.host} href={a.href} className="esi-vault-desk__btn esi-vault-desk__btn--primary">
                    {a.label}
                  </Link>
                ) : (
                  <span key={a.host} className="esi-vault-desk__btn">
                    {a.label}
                  </span>
                )
              )}
              <button type="button" className="esi-vault-desk__btn" onClick={() => go("chronicle")}>
                Open Chronicle
              </button>
              {role === "reviewer" || role === "contributor" || isOwner || role === "maintainer" ? (
                <>
                  <button type="button" className="esi-vault-desk__btn" onClick={() => go("office_hours")}>
                    Open Office Hours
                  </button>
                  <button type="button" className="esi-vault-desk__btn" onClick={() => go("pinups")}>
                    Pinup (main)
                  </button>
                </>
              ) : null}
              {isOwner || role === "maintainer" ? (
                <button type="button" className="esi-vault-desk__btn" onClick={() => go("people")}>
                  Invite people
                </button>
              ) : null}
            </div>
          </section>

          <section>
            <h3 className="esi-vault-desk__about-title">Activity</h3>
            <p className="esi-vault-desk__hint">
              {project.state_count || 0} Chronicle states
              {project.last_state_at ? ` · last ${new Date(project.last_state_at).toLocaleString()}` : ""}
            </p>
            <p className="esi-vault-desk__hint">{openPinups} open Office Hours · {peopleCount} people</p>
            <button type="button" className="esi-vault-desk__link" onClick={() => go("chronicle")}>
              Open Chronicle
            </button>
          </section>

          <ul className="esi-vault-desk__stats" aria-label="Vault stats">
            <li>
              <span>Stars</span>
              <strong>{project.star_count || 0}</strong>
            </li>
            <li>
              <span>Visits</span>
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
          <p className="esi-vault-desk__file-types">Rhino 3DM · PDF · PNG · JPEG · WebP · TIFF</p>
        </aside>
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

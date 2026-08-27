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
  productRoleLabel,
  sheetCountCopy,
  shortenVaultId,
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
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { normalizeLineQuery } from "@/lib/projects/line";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";
import type { ProjectRole } from "@/lib/db/project-access-types";
import { ClonePackageButton } from "@/components/projects/ClonePackageButton";
import { ZipInboxPanel } from "@/components/projects/ZipInboxPanel";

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
  const [tab, setTab] = useState<VaultHubTab>(VAULT_HUB_DEFAULT_TAB);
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
  const [glossaryOpen, setGlossaryOpen] = useState(false);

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
    else setTab(VAULT_HUB_DEFAULT_TAB);
  }, [hubTabs]);

  function go(next: VaultHubTab) {
    if (!hubTabs.includes(next)) {
      setTab(VAULT_HUB_DEFAULT_TAB);
      return;
    }
    setTab(next);
    setFocusVaultLine(next === "people");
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

  const laneCount = active?.lane_keys?.length || (sheets.length ? 1 : 0);
  const vis = String(project.visibility || "private");
  const visLabel = vis.charAt(0).toUpperCase() + vis.slice(1);
  const webHost = origin ? origin.replace(/^https?:\/\//, "") : "tryesi.com";
  const webPath = publicVaultDetailsHref({
    handle: project.owner_slug,
    vaultId: project.id,
    slug: project.slug,
    visibility: project.visibility,
  });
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
                      {sheets.length === 0
                        ? "Step 1: bind a folder in Desktop. Sheets show up here."
                        : "Pick a sheet. Seals become Chronicle versions."}
                    </p>
                  </div>
                  <div className="esi-vault-desk__head-actions">
                    <Link href={ESI_DESK_DOWNLOAD_HREF} className="esi-vault-desk__chip">
                      Folder setup
                    </Link>
                    <span className="esi-vault-desk__chip esi-vault-desk__chip--on">Vault map</span>
                    <span className="esi-vault-desk__chip">Artifact drawings</span>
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
                    placeholder="Go to file"
                    aria-label="Go to file"
                  />
                  <span className="esi-vault-desk__chip">Add file</span>
                  <span className="esi-vault-desk__chip">{active ? openHostLabel(active.open_host) : "Design"}</span>
                </div>

                {sheets.length === 0 ? (
                  <div className="esi-vault-quest">
                    <p className="esi-vault-quest__step">1 · Bind folder</p>
                    <h2 className="esi-vault-desk__empty-title">Click Bind in Desktop</h2>
                    <p className="esi-vault-desk__lede">
                      Open Desktop, bind the folder where you design. Saved files become sheets. Then Seal when you want a Chronicle tip.
                    </p>
                    <div className="esi-vault-desk__empty-actions">
                      <Link href={ESI_DESK_DOWNLOAD_HREF} className="esi-vault-desk__btn esi-vault-desk__btn--primary esi-vault-quest__cta">
                        Open Desktop · Bind folder
                      </Link>
                      <button type="button" className="esi-vault-desk__btn" onClick={() => go("chronicle")}>
                        Skip to Chronicle
                      </button>
                    </div>
                    <ol className="esi-vault-quest__trail" aria-label="Next steps">
                      <li className="is-now">Bind folder</li>
                      <li>Save a sheet</li>
                      <li>Seal once</li>
                      <li>Invite people</li>
                    </ol>
                    <button
                      type="button"
                      className="esi-vault-desk__link"
                      onClick={() => setGlossaryOpen((v) => !v)}
                      aria-expanded={glossaryOpen}
                    >
                      {glossaryOpen ? "Hide meanings" : "What do these mean?"}
                    </button>
                    {glossaryOpen ? (
                      <ul className="esi-vault-desk__glossary">
                        <li>{GOS_VAULT_COPY.glossarySave}</li>
                        <li>{GOS_VAULT_COPY.glossarySeal}</li>
                        <li>Lane = your direction inside this vault (not a Fork)</li>
                      </ul>
                    ) : null}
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
                    <p className="esi-vault-desk__hint">
                      Main tip: {active.main_tip_label || "none yet"}
                      {active.open_pinups > 0 ? ` · ${active.open_pinups} open Office Hours` : ""}
                    </p>
                    <div className="esi-vault-desk__empty-actions">
                      <button type="button" className="esi-vault-desk__btn esi-vault-desk__btn--primary" onClick={() => go("chronicle")}>
                        Open Chronicle for this sheet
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

              <section className="esi-vault-desk__card">
                <p className="esi-vault-desk__kicker">README</p>
                {project.readme ? (
                  <pre className="esi-vault-desk__readme">{project.readme}</pre>
                ) : (
                  <p className="esi-vault-desk__hint">
                    No README yet. Add a short note in the linked folder when teammates join.
                  </p>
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
                <dt>Vault ID</dt>
                <dd>
                  <button type="button" className="esi-vault-desk__id" title={project.id} onClick={() => void copyVaultId()}>
                    {idCopied ? "Copied" : idShort}
                  </button>
                </dd>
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

            <a className="esi-vault-desk__web-card" href={webPath}>
              <span className="esi-vault-desk__web-host">{webHost}</span>
              <span className="esi-vault-desk__web-path">{webPath}</span>
            </a>

            <div className="esi-vault-desk__about-actions">
              <button type="button" className="esi-vault-desk__btn" onClick={() => go("chronicle")}>
                Chronicle
              </button>
              <button
                type="button"
                className="esi-vault-desk__btn"
                onClick={() => setForkOpen(true)}
                title={FORK_COPY}
              >
                Fork
              </button>
              <ClonePackageButton projectId={project.id} />
              {isOwner || role === "maintainer" ? (
                <button type="button" className="esi-vault-desk__btn" onClick={() => go("people")}>
                  Invite
                </button>
              ) : null}
            </div>
          </section>

          <ul className="esi-vault-desk__stats" aria-label="Vault stats">
            <li title="Stars show appreciation">
              <span>Stars</span>
              <strong>{project.star_count || 0}</strong>
            </li>
            {isOwner ? (
              <li title="Public page visits (only you can see this)">
                <span>Visits</span>
                <strong>{project.public_page_visits || 0}</strong>
              </li>
            ) : null}
            <li title="Fork copies">
              <span>Copies</span>
              <strong>{project.fork_count || 0}</strong>
            </li>
            <li>
              <span>Sheets</span>
              <strong>{sheets.length}</strong>
            </li>
          </ul>
          <p className="esi-vault-desk__hint">
            {project.state_count || 0} Seals
            {openPinups ? ` · ${openPinups} Office Hours` : ""}
            {peopleCount ? ` · ${peopleCount} people` : ""}
          </p>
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

"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { VaultCollaboratorsPanel } from "@/components/projects/VaultCollaboratorsPanel";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta, Visibility } from "@/types/project";
import {
  normalizeVaultHubTab,
  openHostLabel,
  productRoleLabel,
  sheetCountCopy,
  vaultHubTabLabel,
  vaultHubTabsForRole,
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
import { ZipInboxPanel } from "@/components/projects/ZipInboxPanel";
import { isVaultProductHost } from "@/lib/config/public-hosts";
import {
  prefetchProjectChronicle,
  scheduleChronicleIdle,
} from "@/lib/media/prefetch-project-chronicle";
import { VaultVisibilityControl } from "@/components/projects/VaultVisibilityControl";
import {
  VaultOverflowMenu,
  type VaultOverflowItem,
} from "@/components/projects/VaultOverflowMenu";
import { VaultDetailsRail } from "@/components/projects/VaultDetailsRail";
import {
  VaultDetailsSidePanel,
  type VaultOpenTab,
  type VaultSideOhItem,
} from "@/components/projects/VaultDetailsSidePanel";
import { VaultHubIcon } from "@/components/projects/VaultHubIcon";

const TOOL_TABS: VaultHubTab[] = [
  "office_hours",
  "checks",
  "pinups",
  "line",
  "people",
  "crit",
];

function ohSideNumber(id: string): string {
  const compact = String(id || "").replace(/-/g, "");
  return compact.slice(0, 6).toUpperCase() || "------";
}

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

/**
 * Vault details: Cursor-style chrome.
 * Header owns visibility + overflow (Delete). Body is Moments/Seals first.
 */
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
    const order: VaultHubTab[] = [
      "chronicle",
      "sheets",
      "people",
      "office_hours",
      "checks",
      "crit",
      "pinups",
      "line",
    ];
    return order.filter((t) => vaultHubTabsForRole(role).includes(t));
  }, [role]);
  const [tab, setTab] = useState<VaultHubTab>("chronicle");
  const [sheets, setSheets] = useState<SheetRow[]>([]);
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sheetFilter, setSheetFilter] = useState("");
  const [peopleCount, setPeopleCount] = useState(0);
  const [openPinups, setOpenPinups] = useState(0);
  const [ohSideItems, setOhSideItems] = useState<VaultSideOhItem[]>([]);
  const [pinupFromUrl, setPinupFromUrl] = useState<string | null>(null);
  const [focusVaultLine, setFocusVaultLine] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [vaultSearch, setVaultSearch] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [chronicleView, setChronicleView] = useState<"moments" | "seals">("moments");
  /** Keep Moments (chronicle) mounted after first visit so tab switches stay warm. */
  const [chronicleMounted, setChronicleMounted] = useState(true);

  const prefetchMoments = useCallback(() => {
    void prefetchProjectChronicle(project.id);
  }, [project.id]);

  useEffect(() => {
    return scheduleChronicleIdle(() => {
      prefetchMoments();
      setChronicleMounted(true);
    }, 400);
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
        pull_requests?: Array<{ id?: string; title?: string; status?: string }>;
      };
      if (pRes.ok && Array.isArray(pJson.pull_requests)) {
        const open = pJson.pull_requests.filter((r) => {
          const st = String(r.status || "open");
          return st !== "merged" && st !== "folded" && st !== "closed";
        });
        setOpenPinups(open.length);
        setOhSideItems(
          open
            .filter((r) => r && typeof r.id === "string")
            .slice(0, 6)
            .map((r) => ({
              id: String(r.id),
              title: String(r.title || "Office Hours").trim() || "Office Hours",
              number: ohSideNumber(String(r.id)),
            })),
        );
      } else {
        setOhSideItems([]);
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
      hash.startsWith("state-") ||
      q.get("view") === "moments" ||
      q.get("view") === "seals";
    setPinupFromUrl(pinup || null);
    setFocusVaultLine(line === "vault");
    const viewRaw = String(q.get("view") || "").toLowerCase();
    setChronicleView(viewRaw === "seals" ? "seals" : "moments");
    if (pinup || line === "thread") setTab("office_hours");
    else if (line === "vault" && hubTabs.includes("line")) setTab("line");
    else if (wantChronicle && hubTabs.includes("chronicle")) {
      setChronicleMounted(true);
      setTab("chronicle");
    } else if (hubTabs.includes(nextTab) && nextTab !== "settings") {
      if (nextTab === "chronicle") setChronicleMounted(true);
      setTab(nextTab);
    } else setTab("chronicle");
  }, [hubTabs]);

  function go(next: VaultHubTab) {
    if (!hubTabs.includes(next)) {
      setTab("chronicle");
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
    if (next === "chronicle" && !url.searchParams.get("view")) {
      url.searchParams.set("view", "moments");
    }
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  }

  function goChronicleView(view: "moments" | "seals") {
    setChronicleMounted(true);
    setChronicleView(view);
    prefetchMoments();
    setTab("chronicle");
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "chronicle");
    url.searchParams.set("view", view);
    // Clear sheet leftover so Moments is not filtered empty after Seals-on-sheet.
    url.searchParams.delete("sheet");
    url.searchParams.delete("depth");
    url.searchParams.delete("seal");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }

  function openOhDetail(id: string) {
    const next = String(id || "").trim();
    if (!next) {
      go("office_hours");
      return;
    }
    setPinupFromUrl(next);
    setTab("office_hours");
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "office_hours");
    url.searchParams.set("pinup", next);
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    document.querySelector(".esi-workspace__content")?.scrollTo({ top: 0 });
  }

  const active = sheets.find((s) => s.sheet_key === activeSheet) || sheets[0] || null;
  const filteredSheets = useMemo(() => {
    const q = sheetFilter.trim().toLowerCase();
    if (!q) return sheets;
    return sheets.filter((s) => s.sheet_key.toLowerCase().includes(q) || s.kind_label.toLowerCase().includes(q));
  }, [sheets, sheetFilter]);

  const vis = String(project.visibility || "private") as Visibility;
  const vaultHref = publicVaultDetailsHref({
    handle: project.owner_slug,
    vaultId: project.id,
    slug: project.slug,
    visibility: project.visibility,
  });

  const searchTabs: VaultHubTab[] = ["office_hours", "checks", "crit", "pinups"];
  const showVaultSearch = searchTabs.includes(tab);
  const [vaultHomeHref, setVaultHomeHref] = useState("/projects");
  useEffect(() => {
    if (isVaultProductHost(window.location.hostname)) {
      setVaultHomeHref("/projects?tab=verse");
    }
  }, []);

  const toolTabs = TOOL_TABS.filter((t) => hubTabs.includes(t));

  const copyPublicLink = useCallback(async () => {
    const absolute = vaultHref.startsWith("http")
      ? vaultHref
      : `${origin || (typeof window !== "undefined" ? window.location.origin : "")}${vaultHref}`;
    try {
      await navigator.clipboard.writeText(absolute);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }, [vaultHref, origin]);

  const overflowItems: VaultOverflowItem[] = useMemo(() => {
    const items: VaultOverflowItem[] = [
      {
        kind: "link",
        id: "studio",
        label: "Open in Studio",
        href: `/studio?vault=${encodeURIComponent(project.id)}`,
      },
      { kind: "link", id: "desk", label: "Bind in Desktop", href: ESI_DESK_DOWNLOAD_HREF },
      {
        kind: "button",
        id: "copy",
        label: linkCopied ? "Link copied" : "Copy vault link",
        onClick: () => void copyPublicLink(),
      },
      {
        kind: "link",
        id: "public",
        label: "Open public page",
        href: vaultHref,
      },
      {
        kind: "button",
        id: "fork",
        label: FORK_COPY,
        onClick: () => setForkOpen(true),
      },
      {
        kind: "button",
        id: "sheets",
        label: "Sheets",
        onClick: () => go("sheets"),
      },
    ];
    if (hubTabs.includes("people")) {
      items.push({
        kind: "button",
        id: "invite",
        label: isOwner || role === "maintainer" ? "Invite people" : "People",
        onClick: () => go("people"),
      });
    }
    for (const t of toolTabs.filter((x) => x !== "people")) {
      const badge =
        t === "office_hours" && openPinups > 0
          ? ` (${openPinups})`
          : "";
      items.push({
        kind: "button",
        id: `tab-${t}`,
        label: `${vaultHubTabLabel(t)}${badge}`,
        onClick: () => go(t),
      });
    }
    if (isOwner) {
      items.push({ kind: "sep", id: "sep-danger" });
      items.push({
        kind: "button",
        id: "delete",
        label: deleting ? "Deleting…" : "Delete vault",
        danger: true,
        disabled: deleting,
        onClick: onDelete,
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- go closes over latest helpers
  }, [
    project.id,
    toolTabs,
    hubTabs,
    openPinups,
    isOwner,
    role,
    deleting,
    onDelete,
    linkCopied,
    copyPublicLink,
    vaultHref,
  ]);

  function onVisibilityUpdated(next: Visibility) {
    onProjectUpdated({ ...project, visibility: next });
  }

  const openTabs: VaultOpenTab[] = useMemo(() => {
    const tabs: VaultOpenTab[] = [
      { id: "moments", label: "Moments", kind: "chronicle", chronicleView: "moments" },
      { id: "seals", label: "Seals", kind: "chronicle", chronicleView: "seals" },
    ];
    if (tab === "office_hours" || openPinups > 0) {
      tabs.push({
        id: "oh",
        label: openPinups > 0 ? `OH · ${openPinups}` : "Office Hours",
        kind: "office_hours",
      });
    }
    if (tab === "crit") tabs.push({ id: "crit", label: "Crits", kind: "crit" });
    if (tab === "pinups") tabs.push({ id: "pinups", label: "PinUps", kind: "pinups" });
    if (tab === "sheets") tabs.push({ id: "sheets", label: "Files", kind: "sheets" });
    if (tab === "line") tabs.push({ id: "line", label: "Terminal", kind: "line" });
    if (tab === "checks") tabs.push({ id: "checks", label: "Checks", kind: "checks" });
    if (tab === "people") tabs.push({ id: "people", label: "People", kind: "people" });
    return tabs;
  }, [tab, openPinups]);

  function selectOpenTab(t: VaultOpenTab) {
    if (t.kind === "chronicle") {
      goChronicleView(t.chronicleView || "moments");
      return;
    }
    go(t.kind);
  }

  return (
    <div className="esi-vault-details esi-vault-details--cursor">
      <VaultDetailsRail
        currentVaultId={project.id}
        currentVaultTitle={project.title}
        vaultHomeHref={vaultHomeHref}
        planLabel={plan}
      />

      <div className="esi-vault-details__main">
        <header className="esi-vault-details__top">
          <div className="esi-vault-details__identity">
            <div className="esi-vault-details__titles">
              <p className="esi-vault-details__owner">
                {project.owner_slug || "you"}
                {isShared ? <span className="esi-vault-details__shared"> · Shared</span> : null}
                <span className="esi-vault-details__role"> · {productRoleLabel(role)}</span>
              </p>
              <h1 className="esi-vault-details__name">{project.title}</h1>
            </div>
          </div>

          <div className="esi-vault-details__actions">
            {isOwner ? (
              <VaultVisibilityControl
                projectId={project.id}
                visibility={vis}
                onUpdated={onVisibilityUpdated}
              />
            ) : (
              <span className={`esi-vault-details__badge esi-vault-details__badge--${vis}`}>
                {vis.charAt(0).toUpperCase() + vis.slice(1)}
              </span>
            )}
            <button
              type="button"
              className="esi-vault-details__share"
              onClick={() => void copyPublicLink()}
              title="Copy vault link"
            >
              {linkCopied ? "Copied" : "Share"}
            </button>
            <Link
              href={`/studio?vault=${encodeURIComponent(project.id)}`}
              className="esi-vault-details__studio"
            >
              Studio
            </Link>
            <VaultOverflowMenu items={overflowItems} />
          </div>
        </header>

        <nav className="esi-vault-details__nav" aria-label="Moments and Seals">
          <div className="esi-vault-details__seg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "chronicle" && chronicleView !== "seals"}
              className={`esi-vault-details__seg-btn${
                tab === "chronicle" && chronicleView !== "seals" ? " is-active" : ""
              }`}
              onClick={() => goChronicleView("moments")}
              onMouseEnter={prefetchMoments}
              onFocus={prefetchMoments}
            >
              Moments
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "chronicle" && chronicleView === "seals"}
              className={`esi-vault-details__seg-btn${
                tab === "chronicle" && chronicleView === "seals" ? " is-active" : ""
              }`}
              onClick={() => goChronicleView("seals")}
              onMouseEnter={prefetchMoments}
              onFocus={prefetchMoments}
            >
              Seals
            </button>
          </div>
          {tab !== "chronicle" ? (
            <div className="esi-vault-details__stage-tab" aria-live="polite">
              <VaultHubIcon name={tab} />
              <span>{tab === "office_hours" ? "Office Hours" : vaultHubTabLabel(tab)}</span>
            </div>
          ) : null}
        </nav>

        {showVaultSearch ? (
          <label className="esi-vault-details__search-wrap">
            <span className="sr-only">Search Office Hours, Checks, Crit, and Pinup</span>
            <input
              type="search"
              className="esi-vault-hub__input esi-vault-details__search"
              value={vaultSearch}
              onChange={(e) => setVaultSearch(e.target.value)}
              placeholder="Search OH #, Checks, Crit, Pinup"
              aria-label="Search vault workflow"
            />
          </label>
        ) : null}

        {loadError ? <p className="esi-vault-hub__warn">{loadError}</p> : null}

        <div className="esi-vault-details__body esi-vault-details__body--feed">
        {chronicleMounted || tab === "chronicle" ? (
          <section
            className={`esi-vault-details__panel esi-vault-desk__keepalive-panel${
              tab === "chronicle" ? " is-active" : " is-hidden"
            }`}
            aria-hidden={tab !== "chronicle"}
            inert={tab !== "chronicle" || undefined}
            data-vault-tab="chronicle"
          >
            {childrenChronicle}
          </section>
        ) : null}

        {tab === "sheets" ? (
          <>
            <section className="esi-vault-details__panel">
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
                  <h2 className="esi-vault-desk__empty-title">{active.sheet_key}</h2>
                  <div className="esi-vault-desk__empty-actions">
                    <button
                      type="button"
                      className="esi-vault-desk__btn esi-vault-desk__btn--primary"
                      onClick={() => {
                        const url = new URL(window.location.href);
                        url.searchParams.set("tab", "chronicle");
                        url.searchParams.set("view", "seals");
                        url.searchParams.set("sheet", active.sheet_key);
                        url.searchParams.delete("depth");
                        url.searchParams.delete("seal");
                        setChronicleView("seals");
                        setTab("chronicle");
                        router.replace(`${url.pathname}${url.search}`, { scroll: false });
                      }}
                    >
                      Seals
                    </button>
                    {active.open_pinups > 0 ? (
                      <button
                        type="button"
                        className="esi-vault-desk__btn"
                        onClick={() => go("office_hours")}
                      >
                        Hours
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </section>

            {project.readme ? (
              <section className="esi-vault-details__panel">
                <p className="esi-vault-desk__kicker">README</p>
                <pre className="esi-vault-desk__readme">{project.readme}</pre>
              </section>
            ) : null}

            {isOwner || role === "maintainer" ? (
              <section className="esi-vault-details__panel">
                <p className="esi-vault-desk__kicker">Fork Zip</p>
                <ZipInboxPanel projectId={project.id} />
              </section>
            ) : null}
          </>
        ) : null}

        {tab === "office_hours" ? (
          <VaultReviewsPanel
            projectId={project.id}
            role={role}
            initialPinupId={pinupFromUrl}
            searchQuery={vaultSearch}
          />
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

        {tab === "line" && hubTabs.includes("line") ? (
          <VaultLinePanel projectId={project.id} autofocus={focusVaultLine} />
        ) : null}

        {tab === "people" && hubTabs.includes("people") ? (
          <section className="esi-vault-details__panel">
            <VaultCollaboratorsPanel
              projectId={project.id}
              plan={plan}
              currentUserId={currentUserId}
            />
          </section>
        ) : null}
      </div>

      <ForkVaultModal
        open={forkOpen}
        onClose={() => setForkOpen(false)}
        parentProjectId={project.id}
        parentTitle={project.title}
      />
      </div>

      <VaultDetailsSidePanel
        ownerSlug={project.owner_slug}
        vaultTitle={project.title}
        activeTab={tab}
        chronicleView={chronicleView}
        openTabs={openTabs}
        toolTabs={toolTabs}
        ohItems={ohSideItems}
        activeOhId={pinupFromUrl}
        openPinups={openPinups}
        peopleCount={peopleCount}
        onSelectTab={selectOpenTab}
        onGoTab={go}
        onGoChronicle={goChronicleView}
        onOpenOh={openOhDetail}
      />
    </div>
  );
}


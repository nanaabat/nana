"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { VaultDeskProvider } from "@/components/projects/VaultDeskContext";
import { useRouter, useSearchParams } from "next/navigation";
import { VaultCollaboratorsPanel } from "@/components/projects/VaultCollaboratorsPanel";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta, Visibility } from "@/types/project";
import {
  sheetCountCopy,
  vaultHubTabLabel,
  vaultHubTabsForRole,
  type OpenHost,
  type VaultHubTab,
} from "@/lib/projects/vault-hub";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import { downloadVaultPackage } from "@/lib/ooo/chronicle-exact-download";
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
import { VaultVisibilityControl } from "@/components/projects/VaultVisibilityControl";
import {
  VaultOverflowMenu,
  type VaultOverflowItem,
} from "@/components/projects/VaultOverflowMenu";
import {
  VaultDetailsSidePanel,
  type VaultOpenTab,
  type VaultSideOhItem,
} from "@/components/projects/VaultDetailsSidePanel";
import {
  prefetchProjectChronicle,
  scheduleChronicleIdle,
} from "@/lib/media/prefetch-project-chronicle";

const TOOL_TABS: VaultHubTab[] = [
  "office_hours",
  "checks",
  "pinups",
  "line",
  "people",
  "crit",
];

const MOMENTS_TAB: VaultOpenTab = {
  id: "moments",
  label: "Moments",
  kind: "chronicle",
  chronicleView: "moments",
};

const SEALS_TAB: VaultOpenTab = {
  id: "seals",
  label: "Seals",
  kind: "chronicle",
  chronicleView: "seals",
};

function ohSideNumber(id: string): string {
  const compact = String(id || "").replace(/-/g, "");
  return compact.slice(0, 6).toUpperCase() || "------";
}

/** Side pages open as tabs in the wide right column (Cursor image 3). */
const SIDE_TABS_STORAGE_PREFIX = "esi.vault.sideTabs.";

function readStoredSideTabs(projectId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(`${SIDE_TABS_STORAGE_PREFIX}${projectId}`);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeStoredSideTabs(projectId: string, tabs: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${SIDE_TABS_STORAGE_PREFIX}${projectId}`,
      JSON.stringify(tabs),
    );
  } catch {
    /* ignore */
  }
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
 * Vault details: Cursor IDE chrome. Three columns only.
 * 1. Folder rail (explorer). 2. Centered Moments/Seals file.
 * 3. Open Tabs list, or a side page (Office Hours / Checks / Browser) in the same column.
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
  const searchParams = useSearchParams();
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
  /** Side pages currently open as tabs in the wide right column. */
  const [sideTabs, setSideTabs] = useState<string[]>([]);
  const [sideTabsHydrated, setSideTabsHydrated] = useState(false);
  /** "+" in the side tab bar: show the Open Tabs list inside the wide column. */
  const [sidePickerOpen, setSidePickerOpen] = useState(false);
  const [chronicleView, setChronicleView] = useState<"moments" | "seals">("moments");
  /** Keep Moments (chronicle) mounted after first visit so tab switches stay warm. */
  const [chronicleMounted, setChronicleMounted] = useState(true);
  const [openTabs, setOpenTabs] = useState<VaultOpenTab[]>([MOMENTS_TAB, SEALS_TAB]);
  const [activeTabId, setActiveTabId] = useState("moments");
  const [sideOpen, setSideOpen] = useState(true);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [screenEl, setScreenEl] = useState<HTMLElement | null>(null);
  const [visitedScreens, setVisitedScreens] = useState<{
    office_hours?: boolean;
    checks?: boolean;
    pinups?: boolean;
  }>({});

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
    const q = new URLSearchParams(searchParams?.toString() || "");
    const pinup = String(q.get("pinup") || q.get("review") || "").trim();
    const line = normalizeLineQuery(q.get("line"));
    setPinupFromUrl(pinup || null);
    setFocusVaultLine(line === "vault" || q.get("screen") === "line");
    const viewRaw = String(q.get("view") || "").toLowerCase();
    const chronicleLane: "moments" | "seals" = viewRaw === "seals" ? "seals" : "moments";
    setChronicleView(chronicleLane);
    setChronicleMounted(true);
    setTab("chronicle");
    setActiveTabId(chronicleLane === "seals" ? SEALS_TAB.id : MOMENTS_TAB.id);
    const screen = q.get("screen") || (q.get("preview") === "experience" ? "experience" : "");
    const kind = screen.startsWith("oh:") ? "office_hours" : screen;
    if (kind === "office_hours" || kind === "checks" || kind === "pinups") {
      setVisitedScreens((prev) => ({ ...prev, [kind]: true }));
    }
    if (screen) {
      setSideTabs((prev) => (prev.includes(screen) ? prev : [...prev, screen]));
      setSidePickerOpen(false);
    }
  }, [searchParams]);

  useEffect(() => {
    setSideTabs((prev) => {
      const stored = readStoredSideTabs(project.id);
      const merged = [...stored, ...prev.filter((t) => !stored.includes(t))];
      return merged;
    });
    setSideTabsHydrated(true);
  }, [project.id]);

  useEffect(() => {
    if (!sideTabsHydrated) return;
    writeStoredSideTabs(project.id, sideTabs);
  }, [project.id, sideTabs, sideTabsHydrated]);

  function writeEditorUrl(next: { tab: VaultHubTab; view?: "moments" | "seals"; pinup?: string }) {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next.tab);
    if (next.tab === "chronicle") {
      url.searchParams.set("view", next.view || "moments");
      url.searchParams.delete("sheet");
      url.searchParams.delete("depth");
      url.searchParams.delete("seal");
      url.searchParams.delete("pinup");
    } else {
      url.searchParams.delete("view");
    }
    if (next.pinup) url.searchParams.set("pinup", next.pinup);
    else if (next.tab !== "office_hours") url.searchParams.delete("pinup");
    url.searchParams.delete("mode");
    if (next.tab !== "chronicle") url.searchParams.delete("preview");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }

  function openScreen(id: string | null) {
    setSideOpen(true);
    setAddMenuOpen(false);
    setSidePickerOpen(false);
    if (id === "line") setFocusVaultLine(true);
    if (id?.startsWith("oh:")) setPinupFromUrl(id.slice(3));
    const kind = id?.startsWith("oh:") ? "office_hours" : id;
    if (kind === "office_hours" || kind === "checks" || kind === "pinups") {
      setVisitedScreens((prev) => ({ ...prev, [kind]: true }));
    }
    if (id) setSideTabs((prev) => (prev.includes(id) ? prev : [...prev, id]));
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "chronicle");
    if (!url.searchParams.get("view")) url.searchParams.set("view", chronicleView);
    url.searchParams.delete("preview");
    if (id) url.searchParams.set("screen", id);
    else url.searchParams.delete("screen");
    if (id?.startsWith("oh:")) url.searchParams.set("pinup", id.slice(3));
    else if (id !== "office_hours") url.searchParams.delete("pinup");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }

  function go(next: VaultHubTab) {
    if (next === "chronicle") {
      goChronicleView("moments");
      return;
    }
    openScreen(next);
  }

  function goChronicleView(view: "moments" | "seals") {
    setChronicleMounted(true);
    setChronicleView(view);
    prefetchMoments();
    setTab("chronicle");
    setActiveTabId(view === "seals" ? SEALS_TAB.id : MOMENTS_TAB.id);
    rememberFileTab(view === "seals" ? SEALS_TAB : MOMENTS_TAB);
    writeEditorUrl({ tab: "chronicle", view });
  }

  function rememberFileTab(t: VaultOpenTab) {
    setOpenTabs((prev) => (prev.some((p) => p.id === t.id) ? prev : [...prev, t]));
  }

  function openOhDetail(id: string) {
    const next = String(id || "").trim();
    openScreen(next ? `oh:${next}` : "office_hours");
  }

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
        kind: "button",
        id: "download-bind",
        label: "Download sheet + bind",
        onClick: () => {
          void downloadVaultPackage(project.id).catch(() => {});
        },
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

  function processFromTool(next: VaultHubTab): VaultOpenTab {
    const label =
      next === "office_hours"
        ? "Office Hours"
        : next === "crit"
          ? "Crits"
          : next === "pinups"
            ? "PinUps"
            : next === "sheets"
              ? "Files"
              : next === "line"
                ? "Terminal"
                : vaultHubTabLabel(next);
    return { id: next, label, kind: next };
  }

  /** File tabs fill the editor. Panels open the right column. */
  function activateProcess(t: VaultOpenTab) {
    setAddMenuOpen(false);
    if (t.kind === "chronicle") {
      goChronicleView(t.chronicleView || "moments");
      return;
    }
    openScreen(t.id.startsWith("oh:") ? t.id : t.kind);
  }

  function closeProcess(id: string) {
    const closing = openTabs.find((p) => p.id === id);
    const next = openTabs.filter((p) => p.id !== id);
    const list = next.length ? next : [MOMENTS_TAB];
    setOpenTabs(list);
    if (closing && closing.id === activeTabId) {
      const fallback = list[list.length - 1];
      setActiveTabId(fallback.id);
      activateProcess(fallback);
    }
  }

  /**
   * Close one side tab. Closing the active tab moves to its neighbour;
   * closing the last tab collapses the column back to the Open Tabs list.
   */
  function closeSideTab(id: string, activeId: string | null) {
    const idx = sideTabs.indexOf(id);
    const next = sideTabs.filter((t) => t !== id);
    setSideTabs(next);
    if (id !== activeId) return;
    if (next.length === 0) {
      openScreen(null);
      return;
    }
    const fallback = next[Math.min(Math.max(0, idx - 1), next.length - 1)] ?? next[0];
    openScreen(fallback);
  }

  /** Collapse the wide column to the narrow Open Tabs list. Tabs stay in state. */
  function collapseSidePanel() {
    setSidePickerOpen(false);
    openScreen(null);
  }

  const addableProcesses: VaultOpenTab[] = [
    MOMENTS_TAB,
    SEALS_TAB,
    ...toolTabs.map(processFromTool),
    ...(hubTabs.includes("sheets")
      ? [{ id: "sheets", label: "Files", kind: "sheets" as const }]
      : []),
  ];

  function tabIsActive(t: VaultOpenTab) {
    return t.id === activeTabId;
  }

  const fileTabs = openTabs.filter((t) => t.kind === "chronicle");
  const screenId = (() => {
    const explicit = searchParams.get("screen");
    if (explicit) return explicit;
    if (searchParams.get("preview") === "experience") return "experience";
    const fromTab = searchParams.get("tab");
    if (fromTab && fromTab !== "chronicle" && fromTab !== "settings") return fromTab;
    return null;
  })();
  const experienceOpen = screenId === "experience";
  const pageOpen = sideOpen && Boolean(screenId);
  const panelKind = (screenId?.startsWith("oh:") ? "office_hours" : screenId) as
    | VaultHubTab
    | "experience"
    | null;

  function screenTitle(id: string) {
    if (id === "experience") return "Browser";
    if (id.startsWith("oh:") || id === "office_hours") return "Office Hours";
    if (id === "checks") return "Checks";
    if (id === "crit") return "Crits";
    if (id === "pinups") return "PinUps";
    if (id === "line") return "Terminal";
    if (id === "sheets") return "Files";
    if (id === "people") return "People";
    return vaultHubTabLabel(id as VaultHubTab);
  }

  const screenKind = panelKind;

  /** Short tab label for the wide side column (OH rows show their number). */
  function sideTabLabel(id: string) {
    if (id.startsWith("oh:")) return `OH #${ohSideNumber(id.slice(3))}`;
    return screenTitle(id);
  }

  const sideTabList = screenId && !sideTabs.includes(screenId) ? [...sideTabs, screenId] : sideTabs;
  const sideSearchable =
    screenKind === "office_hours" ||
    screenKind === "checks" ||
    screenKind === "pinups" ||
    screenKind === "crit";

  return (
    <VaultDeskProvider experienceOpen={experienceOpen} screenEl={screenEl}>
      <div
        className={`esi-vault-details esi-vault-details--cursor${
          pageOpen ? " is-screen-open is-wide-open" : sideOpen ? "" : " is-side-hidden"
        }${isShared ? " is-shared" : ""}`}
      >
        <div className="esi-vault-details__main">
          <div className="esi-vault-editor-tabs">
            <div className="esi-vault-process__tabs" role="tablist" aria-label="Open tabs">
              {fileTabs.map((t) => (
                <div
                  key={t.id}
                  className={`esi-vault-process__tab${tabIsActive(t) ? " is-active" : ""}`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tabIsActive(t)}
                    onClick={() => activateProcess(t)}
                  >
                    {t.label}
                  </button>
                  <button
                    type="button"
                    className="esi-vault-process__x"
                    aria-label={`Close ${t.label}`}
                    onClick={() => closeProcess(t.id)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="esi-vault-process__add-wrap">
              <button
                type="button"
                className="esi-vault-process__add-btn"
                aria-expanded={addMenuOpen}
                title="Open another tab"
                onClick={() => setAddMenuOpen((v) => !v)}
              >
                +
              </button>
              {addMenuOpen ? (
                <ul className="esi-vault-process__add">
                  {addableProcesses.map((t) => (
                    <li key={t.id}>
                      <button type="button" onClick={() => activateProcess(t)}>
                        {t.label}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <p className="esi-vault-process__meta" title={project.title}>
              {project.title}
            </p>
            <div className="esi-vault-details__actions">
              <VaultOverflowMenu
                items={overflowItems}
                footer={
                  isOwner ? (
                    <VaultVisibilityControl
                      projectId={project.id}
                      visibility={vis}
                      onUpdated={onVisibilityUpdated}
                    />
                  ) : (
                    <span className={`esi-vault-details__badge esi-vault-details__badge--${vis}`}>
                      {vis.charAt(0).toUpperCase() + vis.slice(1)}
                    </span>
                  )
                }
              />
            </div>
          </div>

          {loadError ? <p className="esi-vault-hub__warn">{loadError}</p> : null}

          <div className="esi-vault-details__body esi-vault-details__body--editor">
            <section
              className="esi-vault-details__panel esi-vault-desk__keepalive-panel is-active"
              data-vault-tab="chronicle"
            >
              <div className="esi-vault-editor__chrome" aria-label="Moments and Seals">
                <div className="esi-vault-editor__flip" role="group" aria-label="Flip Moments or Seals">
                  <button
                    type="button"
                    className={`esi-vault-editor__flip-btn${chronicleView === "moments" ? " is-active" : ""}`}
                    aria-pressed={chronicleView === "moments"}
                    onClick={() => goChronicleView("moments")}
                  >
                    Moments
                  </button>
                  <button
                    type="button"
                    className={`esi-vault-editor__flip-btn${chronicleView === "seals" ? " is-active" : ""}`}
                    aria-pressed={chronicleView === "seals"}
                    onClick={() => goChronicleView("seals")}
                  >
                    Seals
                  </button>
                </div>
                <div className="esi-vault-editor__chrome-actions">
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
                    className="esi-vault-editor__chrome-btn"
                    onClick={() => void copyPublicLink()}
                  >
                    {linkCopied ? "Copied" : "Share"}
                  </button>
                </div>
              </div>
              {childrenChronicle}
            </section>
          </div>

          <ForkVaultModal
            open={forkOpen}
            onClose={() => setForkOpen(false)}
            parentProjectId={project.id}
            parentTitle={project.title}
          />
        </div>

        {pageOpen && screenId ? (
          <aside className="esi-vault-details__screen" aria-label={screenTitle(screenId)}>
            <div className="esi-vault-details__screen-tabs" role="tablist" aria-label="Side pages">
              <div className="esi-vault-details__screen-tablist">
                {sideTabList.map((id) => {
                  const active = id === screenId && !sidePickerOpen;
                  return (
                    <div
                      key={id}
                      className={`esi-vault-details__screen-tab${active ? " is-active" : ""}`}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        title={screenTitle(id)}
                        onClick={() => openScreen(id)}
                      >
                        {sideTabLabel(id)}
                      </button>
                      <button
                        type="button"
                        className="esi-vault-details__screen-tab-x"
                        aria-label={`Close ${sideTabLabel(id)}`}
                        onClick={() => closeSideTab(id, screenId)}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  className={`esi-vault-details__screen-add${sidePickerOpen ? " is-active" : ""}`}
                  aria-pressed={sidePickerOpen}
                  title="Open another tab"
                  onClick={() => setSidePickerOpen((v) => !v)}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                className="esi-vault-details__screen-collapse"
                onClick={collapseSidePanel}
                aria-label="Close panel"
                title="Close panel"
              >
                <span className="esi-vault-details__screen-collapse-glyph" aria-hidden />
              </button>
            </div>
            {sidePickerOpen ? (
              <div className="esi-vault-details__screen-page esi-vault-details__screen-page--picker">
                <VaultDetailsSidePanel
                  ownerSlug={project.owner_slug}
                  vaultTitle={project.title}
                  chronicleView={chronicleView}
                  openTabs={openTabs}
                  toolTabs={toolTabs}
                  ohItems={ohSideItems}
                  openPinups={openPinups}
                  screen={screenId}
                  onSelectFile={(t) => {
                    setSidePickerOpen(false);
                    activateProcess(t);
                  }}
                  onOpenScreen={(id) => openScreen(id)}
                />
              </div>
            ) : null}
            <div
              className={`esi-vault-details__screen-page${sidePickerOpen ? " is-hidden" : ""}`}
              aria-hidden={sidePickerOpen || undefined}
            >
              {sideSearchable ? (
                <label className="esi-vault-details__screen-search">
                  <span className="sr-only">Search {screenTitle(screenId)}</span>
                  <input
                    type="search"
                    value={vaultSearch}
                    placeholder={`Search ${screenTitle(screenId)}`}
                    onChange={(e) => setVaultSearch(e.target.value)}
                  />
                </label>
              ) : null}
              <div
                className="esi-vault-details__screen-body"
                ref={experienceOpen ? setScreenEl : undefined}
              >
                {experienceOpen ? null : (
                  <>
                    {visitedScreens.office_hours ||
                    screenKind === "office_hours" ||
                    screenId.startsWith("oh:") ? (
                      <div
                        className={`esi-vault-details__screen-panel${
                          screenKind === "office_hours" || screenId.startsWith("oh:")
                            ? " is-active"
                            : " is-hidden"
                        }`}
                        aria-hidden={
                          !(screenKind === "office_hours" || screenId.startsWith("oh:"))
                        }
                      >
                        <VaultReviewsPanel
                          projectId={project.id}
                          role={role}
                          initialPinupId={pinupFromUrl}
                          searchQuery={vaultSearch}
                        />
                      </div>
                    ) : null}

                    {visitedScreens.checks || screenKind === "checks" ? (
                      <div
                        className={`esi-vault-details__screen-panel${
                          screenKind === "checks" ? " is-active" : " is-hidden"
                        }`}
                        aria-hidden={screenKind !== "checks"}
                      >
                        <VaultChecksPanel
                          projectId={project.id}
                          searchQuery={vaultSearch}
                          onOpenCrit={() => openScreen("crit")}
                          onOpenOfficeHours={() => openScreen("office_hours")}
                          onOpenPinup={() => openScreen("pinups")}
                        />
                      </div>
                    ) : null}

                    {visitedScreens.pinups || screenKind === "pinups" ? (
                      <div
                        className={`esi-vault-details__screen-panel${
                          screenKind === "pinups" ? " is-active" : " is-hidden"
                        }`}
                        aria-hidden={screenKind !== "pinups"}
                      >
                        <VaultPinupProgressPanel
                          projectId={project.id}
                          searchQuery={vaultSearch}
                          role={role}
                          onOpenOfficeHours={() => openScreen("office_hours")}
                          onOpenChecks={() => openScreen("checks")}
                        />
                      </div>
                    ) : null}

                    {screenKind === "crit" ? (
                      <CritPanel
                        projectId={project.id}
                        searchQuery={vaultSearch}
                        initialPinupId={pinupFromUrl}
                        onOpenChronicle={() => openScreen(null)}
                        onOpenOfficeHours={() => openScreen("office_hours")}
                        onOpenChecks={() => openScreen("checks")}
                      />
                    ) : null}

                    {screenKind === "line" && hubTabs.includes("line") ? (
                      <VaultLinePanel projectId={project.id} autofocus={focusVaultLine} />
                    ) : null}

                    {screenKind === "people" && hubTabs.includes("people") ? (
                      <VaultCollaboratorsPanel
                        projectId={project.id}
                        plan={plan}
                        currentUserId={currentUserId}
                      />
                    ) : null}

                    {screenKind === "sheets" ? (
                      <section className="esi-vault-details__panel">
                        <div className="esi-vault-desk__lanebar">
                          <span className="esi-vault-desk__lane">main</span>
                          <span className="esi-vault-desk__muted">
                            {sheetCountCopy(sheets.length)}
                          </span>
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
                              </tr>
                            </thead>
                            <tbody>
                              {filteredSheets.map((s) => (
                                <tr key={s.sheet_key}>
                                  <td>{s.sheet_key}</td>
                                  <td>{s.ext || s.kind_label}</td>
                                  <td>{s.tool || s.open_host}</td>
                                  <td>{s.main_tip_label || "none yet"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </section>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </aside>
        ) : sideOpen ? (
          <VaultDetailsSidePanel
            ownerSlug={project.owner_slug}
            vaultTitle={project.title}
            chronicleView={chronicleView}
            openTabs={openTabs}
            toolTabs={toolTabs}
            ohItems={ohSideItems}
            openPinups={openPinups}
            screen={screenId}
            onSelectFile={(t) => activateProcess(t)}
            onOpenScreen={(id) => openScreen(id)}
          />
        ) : null}
      </div>
    </VaultDeskProvider>
  );
}

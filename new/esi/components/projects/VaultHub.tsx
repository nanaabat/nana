"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { VaultCollaboratorsPanel } from "@/components/projects/VaultCollaboratorsPanel";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta, Visibility } from "@/types/project";
import {
  normalizeVaultHubTab,
  openHostLabel,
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
import {
  prefetchProjectChronicle,
  scheduleChronicleIdle,
} from "@/lib/media/prefetch-project-chronicle";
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
 * Vault details: Cursor IDE chrome.
 * Left explorer is the folder rail. Center is the editor (tabs + file).
 * Experience is the third screen (Cursor Simple Browser): splits beside the file, closes to leave the editor.
 * Open tabs / Main / Panels on the right switch the editor.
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
  const [chronicleView, setChronicleView] = useState<"moments" | "seals">("moments");
  /** Keep Moments (chronicle) mounted after first visit so tab switches stay warm. */
  const [chronicleMounted, setChronicleMounted] = useState(true);
  const [openTabs, setOpenTabs] = useState<VaultOpenTab[]>([MOMENTS_TAB, SEALS_TAB]);
  const [activeTabId, setActiveTabId] = useState("moments");
  const [sideOpen, setSideOpen] = useState(true);
  const [addMenuOpen, setAddMenuOpen] = useState(false);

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
    const nextTab = normalizeVaultHubTab(q.get("tab"));
    const pinup = String(q.get("pinup") || q.get("review") || "").trim();
    const line = normalizeLineQuery(q.get("line"));
    const hash = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
    const wantChronicle =
      q.get("chronicle") === "1" ||
      q.get("from") === "desktop" ||
      hash === "chronicle" ||
      hash.startsWith("state-") ||
      q.get("view") === "moments" ||
      q.get("view") === "seals" ||
      nextTab === "chronicle";
    setPinupFromUrl(pinup || null);
    setFocusVaultLine(line === "vault");
    const viewRaw = String(q.get("view") || "").toLowerCase();
    const chronicleLane: "moments" | "seals" = viewRaw === "seals" ? "seals" : "moments";
    setChronicleView(chronicleLane);

    function ensureTab(t: VaultOpenTab) {
      setOpenTabs((prev) => (prev.some((p) => p.id === t.id) ? prev : [...prev, t]));
      setActiveTabId(t.id);
    }

    if (pinup || line === "thread") {
      setTab("office_hours");
      const ohTab: VaultOpenTab = {
        id: pinup ? `oh:${pinup}` : "office_hours",
        label: "Office Hours",
        kind: "office_hours",
      };
      ensureTab(ohTab);
    } else if (line === "vault" && hubTabs.includes("line")) {
      setTab("line");
      ensureTab({ id: "line", label: "Terminal", kind: "line" });
    } else if (wantChronicle && hubTabs.includes("chronicle")) {
      setChronicleMounted(true);
      setTab("chronicle");
      setActiveTabId(chronicleLane === "seals" ? SEALS_TAB.id : MOMENTS_TAB.id);
    } else if (hubTabs.includes(nextTab) && nextTab !== "settings") {
      if (nextTab === "chronicle") {
        setChronicleMounted(true);
        setTab("chronicle");
        setActiveTabId(chronicleLane === "seals" ? SEALS_TAB.id : MOMENTS_TAB.id);
      } else {
        setTab(nextTab);
        const label =
          nextTab === "office_hours"
            ? "Office Hours"
            : nextTab === "crit"
              ? "Crits"
              : nextTab === "pinups"
                ? "PinUps"
                : nextTab === "sheets"
                  ? "Files"
                  : nextTab === "line"
                    ? "Terminal"
                    : vaultHubTabLabel(nextTab);
        ensureTab({ id: nextTab, label, kind: nextTab });
      }
    } else {
      setTab("chronicle");
      setActiveTabId(MOMENTS_TAB.id);
    }
  }, [hubTabs, searchParams]);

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

  function setExperienceOpen(open: boolean) {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "chronicle");
    if (open) url.searchParams.set("preview", "experience");
    else url.searchParams.delete("preview");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }

  function go(next: VaultHubTab) {
    activateProcess(
      next === "chronicle" ? MOMENTS_TAB : processFromTool(next),
    );
  }

  function goChronicleView(view: "moments" | "seals") {
    setChronicleMounted(true);
    setChronicleView(view);
    prefetchMoments();
    setTab("chronicle");
    setActiveTabId(view === "seals" ? SEALS_TAB.id : MOMENTS_TAB.id);
    writeEditorUrl({ tab: "chronicle", view });
  }

  function openOhDetail(id: string) {
    const next = String(id || "").trim();
    if (!next) {
      activateProcess({ id: "office_hours", label: "Office Hours", kind: "office_hours" });
      return;
    }
    const t: VaultOpenTab = {
      id: `oh:${next}`,
      label: "Office Hours",
      kind: "office_hours",
    };
    rememberOpen(t);
    setActiveTabId(t.id);
    setPinupFromUrl(next);
    setTab("office_hours");
    writeEditorUrl({ tab: "office_hours", pinup: next });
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

  function rememberOpen(t: VaultOpenTab) {
    setOpenTabs((prev) => (prev.some((p) => p.id === t.id) ? prev : [...prev, t]));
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

  /** Open tabs, explorer, or +: that file fills the editor. */
  function activateProcess(t: VaultOpenTab) {
    rememberOpen(t);
    setAddMenuOpen(false);
    setActiveTabId(t.id);
    if (t.id.startsWith("oh:")) {
      openOhDetail(t.id.slice(3));
      return;
    }
    if (t.kind === "chronicle") {
      goChronicleView(t.chronicleView || "moments");
      return;
    }
    setTab(t.kind);
    setFocusVaultLine(t.kind === "line");
    writeEditorUrl({ tab: t.kind });
    document.querySelector(".esi-workspace__content")?.scrollTo({ top: 0 });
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

  function toggleSide() {
    setSideOpen((v) => !v);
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

  const activeOpen = openTabs.find((t) => t.id === activeTabId) || MOMENTS_TAB;
  const editorKind = (
    activeOpen.id.startsWith("oh:") ? "office_hours" : activeOpen.kind
  ) as VaultHubTab | "chronicle";
  const chronicleActive = activeOpen.kind === "chronicle";
  const experienceOpen = searchParams.get("preview") === "experience";
  const searchTabs: VaultHubTab[] = ["office_hours", "checks", "crit", "pinups"];
  const showVaultSearch = Boolean(
    !chronicleActive && searchTabs.includes(editorKind as VaultHubTab),
  );

  return (
    <div
      className={`esi-vault-details esi-vault-details--cursor${
        sideOpen ? "" : " is-side-hidden"
      }${isShared ? " is-shared" : ""}`}
    >
      <div className="esi-vault-details__main">
        <div className="esi-vault-editor-tabs">
          <div className="esi-vault-process__tabs" role="tablist" aria-label="Open tabs">
            {openTabs.map((t) => (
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
            {chronicleActive && experienceOpen ? (
              <div className="esi-vault-process__tab is-active is-preview">
                <button type="button" role="tab" aria-selected>
                  Experience
                </button>
                <button
                  type="button"
                  className="esi-vault-process__x"
                  aria-label="Close experience"
                  onClick={() => setExperienceOpen(false)}
                >
                  ×
                </button>
              </div>
            ) : null}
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
                {chronicleActive ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setAddMenuOpen(false);
                        setExperienceOpen(true);
                      }}
                    >
                      Experience
                    </button>
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>
          <p className="esi-vault-process__meta">{project.title}</p>
          <div className="esi-vault-details__actions">
            {chronicleActive && !experienceOpen ? (
              <button
                type="button"
                className="esi-vault-editor__open-preview esi-vault-editor__open-preview--tab"
                onClick={() => setExperienceOpen(true)}
              >
                Open experience
              </button>
            ) : null}
            <button
              type="button"
              className={`esi-vault-layout-toggle${sideOpen ? " is-on" : ""}`}
              aria-pressed={sideOpen}
              title={sideOpen ? "Hide Open tabs" : "Show Open tabs"}
              onClick={toggleSide}
            >
              <span className="esi-vault-layout-toggle__glyph" aria-hidden />
            </button>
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

        <div className="esi-vault-details__body esi-vault-details__body--editor">
          {chronicleMounted || chronicleActive ? (
            <section
              className={`esi-vault-details__panel esi-vault-desk__keepalive-panel${
                chronicleActive ? " is-active" : " is-hidden"
              }`}
              aria-hidden={!chronicleActive}
              inert={!chronicleActive ? true : undefined}
              data-vault-tab="chronicle"
            >
              {childrenChronicle}
            </section>
          ) : null}

          {!chronicleActive ? (
            <div className="esi-vault-editor-panel" data-dock={editorKind}>
                {editorKind === "sheets" ? (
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
                                    <span className="esi-vault-sheets__kind">
                                      {s.ext || s.kind_label}
                                    </span>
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
                              onClick={() => activateProcess(SEALS_TAB)}
                            >
                              Seals
                            </button>
                            {active.open_pinups > 0 ? (
                              <button
                                type="button"
                                className="esi-vault-desk__btn"
                                onClick={() =>
                                  activateProcess({
                                    id: "office_hours",
                                    label: "Office Hours",
                                    kind: "office_hours",
                                  })
                                }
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

                {editorKind === "office_hours" ? (
                  <VaultReviewsPanel
                    projectId={project.id}
                    role={role}
                    initialPinupId={pinupFromUrl}
                    searchQuery={vaultSearch}
                  />
                ) : null}

                {editorKind === "checks" ? (
                  <VaultChecksPanel
                    projectId={project.id}
                    searchQuery={vaultSearch}
                    onOpenCrit={() =>
                      activateProcess({ id: "crit", label: "Crits", kind: "crit" })
                    }
                    onOpenOfficeHours={() =>
                      activateProcess({
                        id: "office_hours",
                        label: "Office Hours",
                        kind: "office_hours",
                      })
                    }
                    onOpenPinup={() =>
                      activateProcess({ id: "pinups", label: "PinUps", kind: "pinups" })
                    }
                  />
                ) : null}

                {editorKind === "crit" ? (
                  <CritPanel
                    projectId={project.id}
                    searchQuery={vaultSearch}
                    initialPinupId={pinupFromUrl}
                    onOpenChronicle={() => activateProcess(MOMENTS_TAB)}
                    onOpenOfficeHours={() =>
                      activateProcess({
                        id: "office_hours",
                        label: "Office Hours",
                        kind: "office_hours",
                      })
                    }
                    onOpenChecks={() =>
                      activateProcess({ id: "checks", label: "Checks", kind: "checks" })
                    }
                  />
                ) : null}

                {editorKind === "pinups" ? (
                  <VaultPinupProgressPanel
                    projectId={project.id}
                    searchQuery={vaultSearch}
                    onOpenOfficeHours={() =>
                      activateProcess({
                        id: "office_hours",
                        label: "Office Hours",
                        kind: "office_hours",
                      })
                    }
                    onOpenChecks={() =>
                      activateProcess({ id: "checks", label: "Checks", kind: "checks" })
                    }
                  />
                ) : null}

                {editorKind === "line" && hubTabs.includes("line") ? (
                  <VaultLinePanel projectId={project.id} autofocus={focusVaultLine} />
                ) : null}

                {editorKind === "people" && hubTabs.includes("people") ? (
                  <section className="esi-vault-details__panel">
                    <VaultCollaboratorsPanel
                      projectId={project.id}
                      plan={plan}
                      currentUserId={currentUserId}
                    />
                  </section>
                ) : null}
            </div>
          ) : null}
        </div>

        <ForkVaultModal
          open={forkOpen}
          onClose={() => setForkOpen(false)}
          parentProjectId={project.id}
          parentTitle={project.title}
        />
      </div>

      {sideOpen ? (
        <VaultDetailsSidePanel
          ownerSlug={project.owner_slug}
          vaultTitle={project.title}
          activeTab={tab}
          chronicleView={chronicleView}
          dockId={chronicleActive ? null : activeTabId}
          openTabs={openTabs}
          toolTabs={toolTabs}
          ohItems={ohSideItems}
          activeOhId={pinupFromUrl}
          openPinups={openPinups}
          peopleCount={peopleCount}
          onSelectTab={activateProcess}
          onGoTab={(next) => activateProcess(processFromTool(next))}
          onGoChronicle={(view) =>
            activateProcess(view === "seals" ? SEALS_TAB : MOMENTS_TAB)
          }
          onOpenOh={(id) => {
            const item = ohSideItems.find((o) => o.id === id);
            activateProcess({
              id: `oh:${id}`,
              label: item ? `OH #${item.number}` : "Office Hours",
              kind: "office_hours",
            });
          }}
        />
      ) : null}
    </div>
  );
}

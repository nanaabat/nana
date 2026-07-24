/**
 * Esi Desktop command registry (2D/3D versioning + UI surfaces)
 *
 * Single source of truth for: menu actions, Explorer sidebar commands, composer slash commands.
 * - live: wired in desktop and/or backed by current API
 * - stub: partial UX or web redirect; no full desktop backend
 * - blocked: no API / not implemented shown “blacked out” in Explorer, still explained in status
 */
(function () {
  const STATUS = {
    LIVE: "live",
    STUB: "stub",
    BLOCKED: "blocked",
  };

  /** Explorer outline/timeline quick commands (`data-explorer-cmd`) */
  const EXPLORER = {
    lane: {
      status: STATUS.LIVE,
      dimension: "both",
      label: "Set lane",
      message:
        "Lane: choose Model / Drawings / Presentation / Other in the commit composer sent as lane_key.",
    },
    "2d": {
      status: STATUS.STUB,
      dimension: "2d",
      label: "2D sheets & layouts",
      message:
        "2D (stub): linking commits to sheet sets / layouts / revision clouds is not implemented in the desktop yet. Use the web timeline for project history; roadmap for CAD/BIM sheet linking.",
    },
    "3d": {
      status: STATUS.BLOCKED,
      dimension: "3d",
      label: "3D model checkpoints",
      message:
        "3D (blocked): model checkpoints, layer snapshots, and clash sets per state need a backend not available from desktop yet.",
    },
    compare: {
      status: STATUS.LIVE,
      dimension: "both",
      label: "OOO compare",
      message:
        "Compare: Vault map → Inspector has OOO Chronicle past vs present (raster diff) when signed in; full Chronicle UI stays on the web.",
    },
    refresh: {
      status: STATUS.LIVE,
      dimension: "neutral",
      label: "Refresh projects",
      message: "Refreshed projects from web.",
    },
    commit: {
      status: STATUS.LIVE,
      dimension: "both",
      label: "Design commit",
      message: "Commit describe 2D/3D changes in the side panel, attach files, then push ↑.",
    },
    history: {
      status: STATUS.BLOCKED,
      dimension: "both",
      label: "History by lane",
      message:
        "Lane filter / history scrub (blocked): no desktop timeline filter API yet use the web app.",
    },
  };

  /** App menu `data-action` only items that need a status badge for docs/sync */
  const MENU = {
    "commit-submit": { status: STATUS.LIVE, backend: "POST /api/projects/:id/states" },
    "gos-seal": {
      status: STATUS.LIVE,
      backend: "POST /api/gos/pieces/* + /api/gos/seal",
      label: "GOS Seal",
      message: "Seal the composer primary CAD sheet into GOS (pieces + moment). Monthly sub; no beta code.",
    },
    "gos-pull": {
      status: STATUS.LIVE,
      backend: "POST /api/gos/materialize",
      label: "GOS Pull",
      message: "Materialize the exact sealed sheet into the cloned vault folder.",
    },
    "gos-pull-vault": {
      status: STATUS.LIVE,
      backend: "GET vault-package + materialize",
      label: "Pull vault",
      message:
        "Refresh tip sheets into the cloned folder. Same sha skipped; conflicts keep local then optional Take cloud tip.",
    },
    "gos-seal-vault": {
      status: STATUS.LIVE,
      backend: "POST /api/gos/seal (batch dirty)",
      label: "Seal dirty",
      message:
        "Seal only new or changed local sheets vs last Pull snapshot. Never Lands CAD geometry.",
    },
    "gos-zip": {
      status: STATUS.LIVE,
      backend: "POST /api/gos/zip",
      label: "GOS Zip",
      message:
        "Same-sheet human rejoin: apply merge in CAD, attach merged primary, Zip onto main (theirs moment id). Docs: ooo/docs/gos-zip.md.",
    },
    "tl-refresh": { status: STATUS.LIVE, backend: "GET /api/projects" },
    "tl-open-web": { status: STATUS.LIVE, backend: "web" },
    "go-web-project": { status: STATUS.LIVE, backend: "web" },
    // Timeline menu items marked menu-item-soon in HTML documented only
    "go-state-timeline": { status: STATUS.BLOCKED, note: "Go to state no desktop handler" },
  };

  /** Composer slash commands (after / on a line, Enter) */
  const SLASH = {
    help: { status: STATUS.LIVE, message: null }, // built in handleSlashCommand
    ooo: { status: STATUS.STUB, message: null },
    lane: { status: STATUS.LIVE, message: null },
    "2d": { status: STATUS.STUB, ref: "2d" },
    "3d": { status: STATUS.BLOCKED, ref: "3d" },
  };

  function getExplorer(cmd) {
    return EXPLORER[cmd] || null;
  }

  function explorerMessage(cmd) {
    const row = getExplorer(cmd);
    return row ? row.message : "Unknown command.";
  }

  function explorerStatus(cmd) {
    return getExplorer(cmd)?.status || STATUS.STUB;
  }

  /**
   * Apply CSS classes to `#layoutSidebarPanelExplorer [data-explorer-cmd]` and timeline list.
   */
  function applyExplorerStyles() {
    document.querySelectorAll("[data-explorer-cmd]").forEach((el) => {
      const cmd = el.dataset.explorerCmd;
      const row = getExplorer(cmd);
      el.classList.remove("cmd-surface-live", "cmd-surface-stub", "cmd-surface-blocked");
      if (!row) {
        el.classList.add("cmd-surface-stub");
        return;
      }
      if (row.status === STATUS.LIVE) el.classList.add("cmd-surface-live");
      else if (row.status === STATUS.STUB) el.classList.add("cmd-surface-stub");
      else el.classList.add("cmd-surface-blocked");
      const title = `${row.label} ${row.status.toUpperCase()}${row.dimension ? ` · ${row.dimension}` : ""}`;
      el.setAttribute("title", title);
    });
  }

  window.ESI_COMMANDS = {
    STATUS,
    EXPLORER,
    MENU,
    SLASH,
    getExplorer,
    explorerMessage,
    explorerStatus,
    applyExplorerStyles,
  };
})();

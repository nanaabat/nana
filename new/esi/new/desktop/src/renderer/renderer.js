const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const LS_TOKEN = "esi_desktop_token";
const LS_PROJECT = "esi_desktop_project_id";
const LS_TABS = "esi_desktop_commit_tabs";
const LS_ACTIVE_TAB = "esi_desktop_active_tab";
const LS_COMMIT_PANEL = "esi_desktop_commit_panel_open";
const LS_COMMIT_DOCK = "esi_desktop_commit_dock_side";
const LS_BOTTOM_TERMINAL = "esi_desktop_bottom_terminal_open";
const LS_COMMIT_PANEL_WIDTH_PX = "esi_desktop_commit_panel_width_px";
const LS_BOTTOM_TERMINAL_HEIGHT_PX = "esi_desktop_bottom_terminal_height_px";
const LS_PUSH_HISTORY = "esi_desktop_push_history";
const LS_PROFILE = "esi_desktop_me";
/** Per-vault last linked local folder path (this machine only; not synced to the server). */
const LS_VAULT_FOLDER_PATHS = "esi_desktop_vault_folder_paths";
/** Open vault tab order (project ids) — restored after vault list loads. */
const LS_CENTER_VAULT_TABS = "esi_desktop_center_vault_tabs";
const COMMIT_PANEL_W_MIN = 280;
const COMMIT_PANEL_W_MAX = 560;
const BOTTOM_TERM_H_MIN = 120;
const BOTTOM_TERM_H_MAX = 720;
const PUSH_HISTORY_CAP = 80;

/** Revoked when preview/primary image attachment changes. */
let composerThumbObjectUrl = null;
let terminalBooted = false;
let terminalRunning = false;
let terminalOutputEl = null;
let terminalInputEl = null;
let terminalActiveTab = "terminal";
const terminalShellLines = [];
const terminalEvents = [];
let terminalWebBase = "";

function $(id) {
  return document.getElementById(id);
}

function hexFromArrayBuffer(buf) {
  const bytes = new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256HexString(input) {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return hexFromArrayBuffer(digest);
}

/**
 * Desktop auth exchange. Current main returns { ok, status, … } without throwing on 409.
 * Older packaged builds used `return postJson(...)` and threw on 409; the renderer then saw
 * "Error invoking remote method …" and stopped polling. Map those messages back to status 409.
 */
async function invokeDesktopExchangeAuth(payload) {
  try {
    const res = await window.esiDesktopApi.exchangeAuth(payload);
    if (res && typeof res.ok === "boolean") return res;
    if (res?.token) return { ok: true, token: res.token, user_id: res.user_id, token_type: res.token_type };
    return { ok: false, status: 0, error: "Unexpected exchange response", details: null };
  } catch (e) {
    const msg = String(e?.message ?? e);
    if (/handoff not complete yet|not complete yet/i.test(msg)) {
      return { ok: false, status: 409, error: msg, details: null };
    }
    if (/Invalid or expired exchange key/i.test(msg)) {
      return { ok: false, status: 401, error: msg, details: null };
    }
    if (/Request failed:\s*500|status code 500|Failed to exchange desktop auth|Failed to finalize desktop auth/i.test(msg)) {
      return { ok: false, status: 500, error: msg, details: null };
    }
    if (/Request failed:\s*400|status code 400|exchange_key is required/i.test(msg)) {
      return { ok: false, status: 400, error: msg, details: null };
    }
    throw e;
  }
}

async function sha256HexBytes(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return hexFromArrayBuffer(digest);
}

function getOrCreateDeviceId() {
  const key = "esi_device_id";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const created =
    (crypto.randomUUID && crypto.randomUUID()) ||
    `device-${Math.random().toString(16).slice(2)}-${Date.now()}`;
  localStorage.setItem(key, created);
  return created;
}

function newTabId() {
  return `t-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

/** Tab label for a new draft commit (avoids duplicate titles when multiple drafts exist). */
function nextNewCommitTitle() {
  const base = "New commit";
  const titles = new Set(state.tabs.map((t) => t.title));
  if (!titles.has(base)) return base;
  let n = 2;
  while (titles.has(`${base} (${n})`)) n += 1;
  return `${base} (${n})`;
}

/** After a successful push: use linked folder name, or top folder from a relative file path. */
function folderNameForCommittedTab(primaryFile) {
  if (state.folderLabel) return state.folderLabel;
  const rel = primaryFile?.webkitRelativePath || "";
  if (rel) {
    const seg = String(rel).split("/")[0];
    if (seg) return seg;
  }
  return null;
}

/** Status bar copy for `lane_key` (avoids “model” reading like an AI model name). */
const LANE_DISPLAY_LABEL = {
  model: "3D / CAD",
  drawings: "Drawings",
  presentation: "Presentation",
  other: "Other",
};

const state = {
  deviceId: getOrCreateDeviceId(),
  exchangeKey: null,
  /** Last desktop handoff URL from POST /api/desktop/auth/start — reopen if the user is already signed in on the web. */
  pendingDesktopAuthUrl: null,
  token: null,
  userId: null,
  projectId: null,
  folderLabel: null,
  /** Set when using native folder dialog (main process); optional. */
  folderPath: null,
  projects: [],
  tabs: [],
  activeTabId: null,
  pushHistory: [],
  webAppVersion: null,
  webAppReleaseDate: null,
  userDisplayName: null,
  userEmail: null,
  /** TIME MACHINE / GET /api/projects */
  projectsLoading: false,
  projectsError: null,
  /** True while waiting for web ↔ desktop token exchange after opening the browser */
  pendingWebSignIn: false,
  /** From GET /api/me — drives Import folder and other OOO-gated UI. */
  oooEntitlements: null,
  importWizard: {
    folderPath: null,
    folderName: null,
    scannedFiles: [],
    mappedFiles: [],
    warnings: [],
    deterministicPreview: [],
    commitIntentId: null,
  },
};

/** Last vault shown in Quick setup (copy / CLI); not persisted. */
let quickSetupVaultUrl = "";
let quickSetupVaultId = "";
let vaultQuickAddrMode = "web";

/** Min app SemVer for collaboration titlebar (invite / team chat). */
const COLLAB_MIN_VERSION = "0.7.12";
let desktopAppVersion = null;
let authRecoveryInFlight = false;
let forceCreateVaultSceneUntil = 0;

function semverGte(version, minimum) {
  const parse = (s) =>
    String(s)
      .replace(/^v/i, "")
      .split(/[.\-+]/)
      .slice(0, 3)
      .map((x) => parseInt(x, 10) || 0);
  const a = parse(version);
  const b = parse(minimum);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return true;
}

function persistState() {
  if (state.token) localStorage.setItem(LS_TOKEN, state.token);
  else localStorage.removeItem(LS_TOKEN);
  if (state.projectId) localStorage.setItem(LS_PROJECT, state.projectId);
  else localStorage.removeItem(LS_PROJECT);
  try {
    localStorage.setItem(
      LS_TABS,
      JSON.stringify(
        state.tabs.map((t) => ({
          id: t.id,
          title: t.title,
          snapshot: t.snapshot || "",
          message: t.message || "",
          laneKey: t.laneKey,
          oooVersion: t.oooVersion || "moment",
        }))
      )
    );
    if (state.activeTabId) localStorage.setItem(LS_ACTIVE_TAB, state.activeTabId);
  } catch {
    /* ignore */
  }
}

function loadPersistedAuth() {
  state.token = localStorage.getItem(LS_TOKEN);
  state.projectId = localStorage.getItem(LS_PROJECT);
}

function loadPersistedProfile() {
  try {
    const raw = localStorage.getItem(LS_PROFILE);
    if (raw) {
      const j = JSON.parse(raw);
      state.userDisplayName =
        typeof j.displayName === "string" && j.displayName.trim() ? j.displayName.trim() : null;
      state.userEmail = typeof j.email === "string" && j.email.trim() ? j.email.trim() : null;
    }
  } catch {
    state.userDisplayName = null;
    state.userEmail = null;
  }
}

function persistProfile() {
  if (!state.token) {
    localStorage.removeItem(LS_PROFILE);
    return;
  }
  try {
    localStorage.setItem(
      LS_PROFILE,
      JSON.stringify({
        displayName: state.userDisplayName || "",
        email: state.userEmail || "",
      })
    );
  } catch {
    /* ignore */
  }
}

/** True if OOO module is allowed for this deployment (from /api/me). Missing payload = legacy server, treat as all on. */
function desktopOooModuleEnabled(moduleId) {
  const e = state.oooEntitlements;
  if (!e || !Array.isArray(e.modules)) return true;
  return e.modules.includes(moduleId);
}

function syncOooEntitlementChrome() {
  const mapOk = Boolean(state.token) && desktopOooModuleEnabled("OOO-MAP-1");
  for (const id of ["welcomeImportFolder", "btnExplorerImportFolder"]) {
    const el = $(id);
    if (!el) continue;
    el.disabled = !mapOk;
    el.classList.toggle("is-ooo-gated", !mapOk);
    el.title = mapOk
      ? ""
      : "Import folder needs OOO-MAP-1. This site’s API entitlements do not include it (org admin: ESI_OOO_ENABLED_MODULES).";
  }
  const rescan = $("btnImportRescan");
  if (rescan) {
    rescan.disabled = !mapOk;
    rescan.classList.toggle("is-ooo-gated", !mapOk);
  }
}

async function refreshWebProfile() {
  if (!state.token) {
    state.userDisplayName = null;
    state.userEmail = null;
    state.oooEntitlements = null;
    persistProfile();
    syncOooEntitlementChrome();
    return;
  }
  try {
    const res = await window.esiDesktopApi.fetchWebProfile?.({ token: state.token });
    if (res?.ok) {
      state.userDisplayName = res.displayName?.trim() || null;
      state.userEmail = res.email?.trim() || null;
      if (res.ooo_entitlements && Array.isArray(res.ooo_entitlements.modules)) {
        state.oooEntitlements = res.ooo_entitlements;
      } else {
        state.oooEntitlements = null;
      }
      persistProfile();
    } else {
      state.oooEntitlements = null;
    }
  } catch {
    /* keep cached labels */
  }
  syncOooEntitlementChrome();
}

function accountStatusLabel() {
  if (state.pendingWebSignIn) return "Connecting to Esi web…";
  if (!state.token) return "Not signed in";
  if (state.userDisplayName) return state.userDisplayName;
  if (state.userEmail) return state.userEmail;
  return "Signed in";
}

function accountInitials() {
  if (state.userDisplayName) {
    const parts = state.userDisplayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase().slice(0, 2) || "ES";
    }
    return state.userDisplayName.slice(0, 2).toUpperCase();
  }
  if (state.userEmail?.includes("@")) {
    return state.userEmail.slice(0, 2).toUpperCase();
  }
  if (state.userId) return String(state.userId).slice(0, 2).toUpperCase() || "ES";
  return "ES";
}

async function refreshOpenWebTooltips() {
  const base = await getWebBase();
  const hint = base ? `Open in browser (${base.replace(/^https?:\/\//, "")})` : "Open web app";
  const btn = $("btnOpenWeb");
  if (btn) btn.title = hint;
  const w = $("welcomeOpenWeb");
  if (w) w.title = hint;
}

function loadPersistedTabs() {
  try {
    const raw = localStorage.getItem(LS_TABS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) {
        state.tabs = parsed.map((t) => ({
          id: t.id || newTabId(),
          title: t.title || "New commit",
          snapshot: t.snapshot || "",
          message: t.message || "",
          laneKey: t.laneKey || "model",
          oooVersion: t.oooVersion || "moment",
        }));
        state.activeTabId = localStorage.getItem(LS_ACTIVE_TAB) || state.tabs[0].id;
        return;
      }
    }
  } catch {
    /* ignore */
  }
  state.tabs = [
    {
      id: newTabId(),
      title: "New commit",
      snapshot: "",
      message: "",
      laneKey: "model",
      oooVersion: "moment",
    },
  ];
  state.activeTabId = state.tabs[0].id;
}

const elAccountSidebar = $("accountSidebar");
const elContentZone = $("contentZone");
const elCommitSidePanel = $("commitSidePanel");
const elCommitChrome = $("commitChrome");
const elProjectList = $("projectTimelineList");
const elBlockPairing = $("blockPairingSidebar");
const elModalSignIn = $("modalSignIn");
const signInStatus = $("signInStatus");
const pairingStatus = $("pairingStatus");
const commitStatus = $("commitStatus");
const desktopVersion = $("desktopVersion");
const desktopOooPulse = $("desktopOooPulse");
const statusLane = $("statusLane");
const statusMoments = $("statusMoments");
const statusFolderHint = $("statusFolderHint");
const statusDraftLabel = $("statusDraftLabel");
const recentEmpty = $("recentEmpty");
const commitsList = $("commitsList");
const accountStatus = $("accountStatus");
const elAccountAvatar = $("accountAvatar");
const commitTabsEl = $("commitTabs");
const elLayoutSidebar = $("layoutSidebar");
const elLayoutSidebarOverlay = $("layoutSidebarOverlay");
const elTbLayout = $("tbLayout");
const elLayoutSidebarSearchProjects = $("layoutSidebarSearchProjects");
const elLayoutSidebarProjectsList = $("layoutSidebarProjectsList");
const elBtnLayoutNewCommit = $("btnLayoutNewCommit");
const elCenterStageChrome = $("centerStageChrome");
const elCenterStageTabs = $("centerStageTabs");
const elCenterStageSplitToggle = $("centerStageSplitToggle");
const elCenterStageSplitState = $("centerStageSplitState");
const elCenterStageEditorSplit = $("centerStageEditorSplit");
const elCenterStageEditorTabsLeft = $("centerStageEditorTabsLeft");
const elCenterStageEditorTabsRight = $("centerStageEditorTabsRight");
const elCenterStageEditorViewLeft = $("centerStageEditorViewLeft");
const elCenterStageEditorViewRight = $("centerStageEditorViewRight");
const elViewProject = $("viewProject");

/** Frameless title bar: sync maximize / restore icon (Cursor-style). */
function setTitlebarMaximized(max) {
  const btn = $("winMax");
  if (!btn) return;
  const maxSvg = btn.querySelector(".win-ico-max");
  const restSvg = btn.querySelector(".win-ico-restore");
  const t = max ? "Restore" : "Maximize";
  btn.title = t;
  btn.setAttribute("aria-label", t);
  maxSvg?.classList.toggle("hidden", Boolean(max));
  restSvg?.classList.toggle("hidden", !max);
}

async function refreshTitlebarMaximizeState() {
  try {
    const max = await window.esiDesktopApi.windowIsMaximized?.();
    setTitlebarMaximized(Boolean(max));
  } catch {
    setTitlebarMaximized(false);
  }
}

async function getWebBase() {
  try {
    const u = await window.esiDesktopApi.getWebBaseUrl();
    if (u == null || u === "") return "";
    return String(u).trim().replace(/\/+$/, "");
  } catch {
    return "";
  }
}

async function apiFetch(path, init = {}) {
  const base = await getWebBase();
  if (!base) {
    return new Response(JSON.stringify({ error: "web_base_not_configured" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
  const url = `${base.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = { ...(init.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  return fetch(url, { ...init, headers });
}

async function apiJson(path, init = {}) {
  const res = await apiFetch(path, init);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof json?.error === "string" && json.error.trim()
        ? json.error.trim()
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json;
}

function normalizeApiErrorMessage(rawMessage, status, fallback) {
  const msg = typeof rawMessage === "string" ? rawMessage.trim() : "";
  if (!msg) return fallback;
  // Some edge proxies return full HTML error pages in `error`.
  if (/<!doctype|<html|<head|<body/i.test(msg)) {
    if (Number(status) === 502) return "Service temporarily unavailable (502). Please retry.";
    return fallback;
  }
  return msg.length > 300 ? `${msg.slice(0, 300)}…` : msg;
}

async function refreshProjectList() {
  if (!state.token) {
    state.projects = [];
    state.projectsLoading = false;
    state.projectsError = null;
    ensureCreateTabVisible(false);
    showCreateVaultWizardStep("form");
    quickSetupVaultUrl = "";
    quickSetupVaultId = "";
    renderProjectList();
    renderWelcomeRecent();
    renderLayoutSidebarProjects();
    syncProjectsToolbar();
    return;
  }
  state.projectsLoading = true;
  state.projectsError = null;
  renderProjectList();
  syncProjectsToolbar();
  try {
    const res = await apiFetch("/api/projects", { method: "GET" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = normalizeApiErrorMessage(
        data?.error,
        res.status,
        `Could not load vaults (${res.status})`
      );
      if (res.status === 401 && state.token) {
        state.projectsError = "Reconnecting session…";
        renderProjectList();
        void signInAgainFromApiAuthFailure({ auto: true });
      }
      throw new Error(msg);
    }
    state.projects = Array.isArray(data) ? data : [];
    state.projectsError = null;
    // Keep center-stage tabs aligned with current project list so deleted vaults
    // never linger as stale tabs.
    {
      const validIds = new Set(state.projects.map((p) => p.id));
      centerStage.projectTabIds = centerStage.projectTabIds.filter((id) => validIds.has(id));
      if (centerStage.activeProjectId && !validIds.has(centerStage.activeProjectId)) {
        centerStage.activeProjectId = null;
        if (centerStage.active === "project") centerStage.active = "home";
      }
      persistCenterVaultTabs();
    }
    restoreCenterVaultTabs();
  } catch (e) {
    const msg = e?.message ?? String(e);
    // Keep existing projects on transient failures so vault UI (incl. star) does not vanish.
    if (/unauthorized|401/i.test(msg)) {
      state.projects = [];
    }
    state.projectsError = msg;
  } finally {
    state.projectsLoading = false;
  }
  renderProjectList();
  renderWelcomeRecent();
  renderLayoutSidebarProjects();
  syncProjectsToolbar();
}

let projectsSyncIntervalId = null;
let projectsSyncLastMs = 0;

function startProjectsSyncLoop() {
  if (projectsSyncIntervalId) return;

  // Keep TIME MACHINE's project list in sync with the web app while signed in.
  // This is intentionally lightweight: no polling while signed out, and we avoid
  // overlapping refreshes.
  projectsSyncIntervalId = setInterval(() => {
    if (!state.token) return;
    if (state.projectsLoading) return;

    const now = Date.now();
    // Avoid hammering the API if the UI triggers refresh concurrently.
    if (now - projectsSyncLastMs < 8000) return;
    projectsSyncLastMs = now;
    void refreshProjectList();
  }, 15000);
}

function syncProjectsToolbar() {
  const btn = $("btnRefreshProjects");
  const search = $("accountSearchProjects");
  const signedIn = Boolean(state.token);
  if (btn) {
    btn.hidden = !signedIn;
    btn.disabled = state.projectsLoading;
    btn.classList.toggle("is-loading", state.projectsLoading);
  }
  if (search) {
    search.disabled = !signedIn;
    search.placeholder = signedIn ? "Search vaults" : "Sign in to search";
    search.title = signedIn ? "Filter loaded vaults" : "Sign in first — vaults load from the web API";
  }
}

/** Compact API base + optional reachability (public /api/desktop/info). */
async function updateAccountBackendIndicator() {
  const line = $("accountConnectionLine");
  const textEl = $("accountConnectionText");
  const dot = $("accountConnectionDot");
  if (!line || !textEl) return;
  const base = await getWebBase();
  if (!base) {
    line.hidden = false;
    textEl.textContent = "Set web API URL (ESI_WEB_BASE_URL or esi-web-config.json)";
    line.classList.remove("account-connection--ok", "account-connection--warn");
    line.classList.add("account-connection--bad");
    if (dot) dot.className = "account-dot account-dot--bad";
    return;
  }
  const host = base.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  line.hidden = false;
  textEl.textContent = `API ${host}`;
  line.classList.remove("account-connection--bad", "account-connection--ok", "account-connection--warn");
  if (dot) dot.className = "account-dot";
  try {
    const res = await apiFetch("/api/desktop/info", { method: "GET" });
    if (res.ok) {
      line.classList.add("account-connection--ok");
      if (dot) dot.className = "account-dot account-dot--ok";
      void refreshWebOooManifest();
    } else {
      line.classList.add("account-connection--warn");
      textEl.textContent = `API ${host} · HTTP ${res.status}`;
      if (dot) dot.className = "account-dot account-dot--warn";
    }
  } catch {
    line.classList.add("account-connection--warn");
    textEl.textContent = `API ${host} · unreachable`;
    if (dot) dot.className = "account-dot account-dot--warn";
  }
}

function renderWelcomeRecent() {
  const list = $("welcomeRecentList");
  if (!list) return;
  list.innerHTML = "";
  if (!state.token) {
    const div = document.createElement("div");
    div.className = "welcome-recent-empty";
    div.textContent =
      "Sign in to list your web vaults here. Open the account rail (left), then Start sign-in.";
    list.appendChild(div);
    return;
  }
  if (state.projects.length === 0) {
    const div = document.createElement("div");
    div.className = "welcome-recent-empty";
    div.textContent =
      "No vaults yet. Create one in the Esi web app — it should sync automatically.";
    list.appendChild(div);
    return;
  }
  for (const p of state.projects) {
    const row = document.createElement("div");
    row.className = `welcome-recent-row${p.id === state.projectId ? " active" : ""}`;
    row.setAttribute("role", "listitem");
    row.dataset.projectId = p.id;
    const title = p.title || "Untitled";
    const meta = `/projects/${p.id}`;
    row.dataset.filterName = title;
    row.dataset.filterMeta = meta;
    row.innerHTML = `<span class="wrp-name">${escapeHtml(title)}</span><span class="wrp-meta">${escapeHtml(meta)}</span><button type="button" class="wrp-delete" title="Delete vault" aria-label="Delete vault">×</button>`;
    row.addEventListener("click", (e) => {
      if (e.target.closest(".wrp-delete")) return;
      selectWebProject(p.id);
    });
    row.querySelector(".wrp-delete")?.addEventListener("click", (e) => {
      e.stopPropagation();
      void deleteWebProject(p.id);
    });
    list.appendChild(row);
  }
}

function renderProjectList() {
  elProjectList.innerHTML = "";
  if (!state.token) {
    const wrap = document.createElement("div");
    wrap.className = "tm-empty tm-empty-signin";
    const p = document.createElement("p");
    p.textContent =
      "Vaults load from the same Esi web API you sign into. Connect your account to sync TIME MACHINE.";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-primary";
    btn.textContent = "Sign in to Esi";
    btn.addEventListener("click", () => void sidebarStartSignInFlow());
    wrap.appendChild(p);
    wrap.appendChild(btn);
    elProjectList.appendChild(wrap);
    syncMenuDisabledStates();
    syncProjectsToolbar();
    return;
  }
  if (state.projectsLoading) {
    const wrap = document.createElement("div");
    wrap.className = "tm-state-loading";
    const sp = document.createElement("span");
    sp.className = "tm-spinner";
    sp.setAttribute("aria-hidden", "true");
    const tx = document.createElement("span");
    tx.textContent = "Loading vaults…";
    wrap.appendChild(sp);
    wrap.appendChild(tx);
    elProjectList.appendChild(wrap);
    syncMenuDisabledStates();
    syncProjectsToolbar();
    return;
  }
  if (state.projectsError) {
    const wrap = document.createElement("div");
    wrap.className = "tm-state-error";
    const p = document.createElement("p");
    p.className = "tm-error-msg";
    const unauth = /unauthorized/i.test(state.projectsError);
    p.textContent = unauth
      ? "Session expired or not accepted by the server. Use the same web URL as in the header, then sign in again."
      : state.projectsError;
    const row = document.createElement("div");
    row.className = "tm-error-actions";
    if (unauth) {
      const again = document.createElement("button");
      again.type = "button";
      again.className = "btn-primary";
      again.textContent = "Sign in again";
      again.addEventListener("click", () => void signInAgainFromApiAuthFailure());
      row.appendChild(again);
    }
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = unauth ? "btn-ghost" : "btn-primary";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => void refreshProjectList());
    const openWeb = document.createElement("button");
    openWeb.type = "button";
    openWeb.className = "btn-ghost";
    openWeb.textContent = "Open web";
    openWeb.addEventListener("click", () => void openWebAppEntry());
    row.appendChild(retry);
    row.appendChild(openWeb);
    wrap.appendChild(p);
    if (state.folderLabel) {
      const folderLine = document.createElement("p");
      folderLine.className = "tm-folder-context";
      folderLine.textContent = `Linked folder on this device: “${state.folderLabel}” — pick a vault again after you’re signed in.`;
      wrap.appendChild(folderLine);
    }
    wrap.appendChild(row);
    elProjectList.appendChild(wrap);
    syncMenuDisabledStates();
    syncProjectsToolbar();
    return;
  }
  if (state.projects.length === 0) {
    const wrap = document.createElement("div");
    wrap.className = "tm-empty tm-empty-signedin";
    const p = document.createElement("p");
    p.textContent = "No vaults yet. Create one in the web app, then refresh (↻) or open the site below.";
    const row = document.createElement("div");
    row.className = "tm-empty-actions";
    const ow = document.createElement("button");
    ow.type = "button";
    ow.className = "btn-ghost";
    ow.textContent = "Open web app";
    ow.addEventListener("click", () => void openWebAppEntry());
    row.appendChild(ow);
    wrap.appendChild(p);
    wrap.appendChild(row);
    elProjectList.appendChild(wrap);
    syncMenuDisabledStates();
    syncProjectsToolbar();
    return;
  }
  for (const p of state.projects) {
    const div = document.createElement("div");
    div.className = `tm-item tm-item--with-actions${p.id === state.projectId ? " active" : ""}`;
    div.dataset.projectId = p.id;
    const title = p.title || "Untitled";
    const updated = p.updated_at ? new Date(p.updated_at).toLocaleDateString() : "";
    div.dataset.filterName = title.toLowerCase();
    div.dataset.filterMeta = `${p.id} ${updated}`.toLowerCase();
    const main = document.createElement("div");
    main.className = "tm-item-main";
    main.innerHTML = `<span class="tm-item-title">${escapeHtml(title)}</span><span class="tm-item-meta">${escapeHtml(updated)} · ${p.state_count ?? 0} states</span>`;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "tm-item-delete";
    del.title = "Delete vault";
    del.setAttribute("aria-label", "Delete vault");
    del.textContent = "×";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      void deleteWebProject(p.id);
    });
    div.appendChild(main);
    div.appendChild(del);
    div.addEventListener("click", () => selectWebProject(p.id));
    elProjectList.appendChild(div);
  }
  syncMenuDisabledStates();
  syncProjectsToolbar();
}

function selectWebProject(projectId) {
  state.projectId = projectId;
  persistState();
  updatePairingVisibility();
  updateCommitChromeEnabled();
  renderProjectList();
  renderWelcomeRecent();
  setStatusDraftFromFolder();
  renderLayoutSidebarProjects();
  // Center stage: keep Home available, open a vault tab when clicked (Cursor-like).
  ensureProjectTab(projectId);
  setActiveProject(projectId);
}

/** Same DELETE /api/projects/:id as the web app. */
async function deleteWebProject(projectId) {
  const proj = state.projects.find((p) => p.id === projectId);
  const title = proj?.title || "this vault";
  if (
    !confirm(
      `Delete vault “${title}”? This cannot be undone. You can create a new vault afterward.`
    )
  ) {
    return;
  }
  const deletingLastProject = state.projects.filter((p) => p.id !== projectId).length === 0;
  if (deletingLastProject) {
    // Transition immediately so Create Vault is usable right away, regardless of network latency.
    pinCreateVaultScene(3000);
  }
  try {
    const res = await apiFetch(`/api/projects/${projectId}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = normalizeApiErrorMessage(
        data?.error,
        res.status,
        `Could not delete vault (${res.status})`
      );
      throw new Error(msg);
    }
    state.projects = state.projects.filter((p) => p.id !== projectId);
    closeProjectTab(projectId);
    removeVaultFolderLink(projectId);
    if (projectFolderPreviewById[projectId]) delete projectFolderPreviewById[projectId];
    if (state.projectId === projectId) {
      state.projectId = null;
      persistState();
      updatePairingVisibility();
      updateCommitChromeEnabled();
    }
    const wasQuickForDeleted = quickSetupVaultId === projectId;
    if (quickSetupVaultId === projectId) {
      quickSetupVaultUrl = "";
      quickSetupVaultId = "";
    }
    if (state.projects.length === 0) {
      // Keep creation flow immediately interactive after deleting the last vault.
      if (Date.now() < forceCreateVaultSceneUntil) {
        ensureCreateTabVisible(true);
        showCreateVaultWizardStep("form");
      } else {
        openCreateProjectModal();
      }
    } else if (wasQuickForDeleted) {
      showCreateVaultWizardStep("form");
      setCenterStageView("home");
    }
    renderProjectList();
    renderWelcomeRecent();
    renderLayoutSidebarProjects();
    populateMenuProjectList($("menuFileRecent"));
    populateMenuProjectList($("menuTimelineProjects"));
    syncMenuDisabledStates();
    renderCenterStage();
    if (commitStatus) {
      commitStatus.textContent = `Vault “${title}” deleted.`;
    }
  } catch (e) {
    const msg = e?.message ?? String(e);
    if (commitStatus) commitStatus.textContent = msg;
    window.alert(msg);
  }
}

async function refreshDesktopInfo() {
  try {
    const info = await window.esiDesktopApi.getInfo();
    if (info?.ok === false && info?.error === "web_base_not_configured") {
      appVersionLabel.innerHTML = `Echo … <span class="chev">▼</span>`;
      desktopVersion.textContent = "Web: set API base (CI installer or esi-web-config.json)";
      if (desktopOooPulse) {
        desktopOooPulse.textContent = "OOO: —";
        desktopOooPulse.title = "Configure web API URL to load engine manifest";
      }
      return;
    }
    const version = info?.app?.version ?? null;
    const releaseDate = info?.app?.releaseDate ?? null;
    if (version) {
      appVersionLabel.innerHTML = `Echo ${escapeHtml(String(version))} <span class="chev">▼</span>`;
      desktopVersion.textContent = `Web app ${version}${releaseDate ? ` · ${releaseDate}` : ""}`;
    } else {
      appVersionLabel.innerHTML = `Echo … <span class="chev">▼</span>`;
      desktopVersion.textContent = "Web: version not published";
    }
  } catch {
    appVersionLabel.innerHTML = `Echo … <span class="chev">▼</span>`;
    desktopVersion.textContent = "Web: unavailable";
  }
  void refreshWebOooManifest();
}

/** Public `GET /api/ooo/engine-manifest` — designer pulse + bundle id (no auth). */
async function refreshWebOooManifest() {
  if (!desktopOooPulse) return;
  const base = await getWebBase();
  if (!base) {
    desktopOooPulse.textContent = "OOO: —";
    desktopOooPulse.title = "Set web API URL to load pulse";
    return;
  }
  try {
    const res = await apiFetch("/api/ooo/engine-manifest", { method: "GET" });
    if (!res.ok) {
      desktopOooPulse.textContent = `OOO: HTTP ${res.status}`;
      desktopOooPulse.title = "Engine manifest request failed";
      return;
    }
    const data = await res.json().catch(() => ({}));
    const pulse = data?.release_pulse;
    const bundleId = data?.named_bundles?.[0]?.id ?? data?.echo_models?.[0]?.id ?? "—";
    const code = pulse?.codename ?? "—";
    desktopOooPulse.textContent = `Pulse ${code} · ${bundleId}`;
    const line = pulse?.tagline ? String(pulse.tagline) : "";
    const bumped = Array.isArray(data?.bumped_pillars) ? data.bumped_pillars.join(", ") : "";
    desktopOooPulse.title = [line, bumped && `Bumped: ${bumped}`].filter(Boolean).join(" — ");
  } catch {
    desktopOooPulse.textContent = "OOO: offline";
    desktopOooPulse.title = "Could not reach engine manifest";
  }
}

function getActiveTab() {
  return state.tabs.find((t) => t.id === state.activeTabId) || state.tabs[0];
}

function saveDomToActiveTab() {
  const tab = getActiveTab();
  if (!tab) return;
  const body = $("composerBody");
  const text = body ? body.value : "";
  tab.message = text;
  tab.snapshot = "";
  tab.laneKey = $("laneKey").value;
  const oooEl = $("oooVersion");
  if (oooEl) tab.oooVersion = oooEl.value;
  persistState();
}

/** Cursor-style composer: grow/shrink with content (min/max px). */
const COMPOSER_TEXT_MIN_PX = 112;
const COMPOSER_TEXT_MAX_PX = 320;

function syncComposerTextareaHeight() {
  const ta = $("composerBody");
  const chrome = $("commitChrome");
  if (!ta || !chrome?.classList.contains("composer-ref")) return;
  ta.style.height = "auto";
  const sh = ta.scrollHeight;
  const h = Math.min(COMPOSER_TEXT_MAX_PX, Math.max(COMPOSER_TEXT_MIN_PX, sh));
  ta.style.height = `${h}px`;
  ta.style.overflowY = sh > COMPOSER_TEXT_MAX_PX ? "auto" : "hidden";
}

function loadActiveTabToDom() {
  const tab = getActiveTab();
  if (!tab) return;
  const body = $("composerBody");
  if (body) {
    const merged = tab.message || tab.snapshot || "";
    body.value = merged;
    if (tab.snapshot && !tab.message) {
      tab.message = merged;
      tab.snapshot = "";
      persistState();
    }
  }
  $("laneKey").value = tab.laneKey;
  const oooEl = $("oooVersion");
  if (oooEl) {
    const v = tab.oooVersion || "moment";
    oooEl.value = [...oooEl.options].some((o) => o.value === v) ? v : "moment";
  }
  requestAnimationFrame(() => syncComposerTextareaHeight());
}

function syncCommitPanelTitle() {
  const tab = getActiveTab();
  const el = $("commitPanelTitle");
  if (el && tab) el.textContent = tab.title || "New commit";
}

function setCommitPanelOpen(open) {
  const on = Boolean(open);
  elCommitSidePanel.classList.toggle("open", on);
  localStorage.setItem(LS_COMMIT_PANEL, on ? "1" : "0");
  syncBookChrome();
}

function toggleCommitPanel() {
  setCommitPanelOpen(!elCommitSidePanel.classList.contains("open"));
}

function loadCommitPanelPreference() {
  const v = localStorage.getItem(LS_COMMIT_PANEL);
  if (v === null) setCommitPanelOpen(false);
  else setCommitPanelOpen(v === "1");
}

function applyCommitDockSide() {
  const side = localStorage.getItem(LS_COMMIT_DOCK) || "left";
  const main = $("workspaceMain");
  if (main) main.classList.toggle("commit-dock-right", side === "right");
  const btn = $("btnDockCommitSide");
  if (btn) {
    btn.title = side === "right" ? "Dock commit panel on the left" : "Dock commit panel on the right";
    btn.setAttribute("aria-label", btn.title);
  }
}

function toggleCommitDockSide() {
  const cur = localStorage.getItem(LS_COMMIT_DOCK) || "left";
  const next = cur === "right" ? "left" : "right";
  localStorage.setItem(LS_COMMIT_DOCK, next);
  applyCommitDockSide();
}

function renderCommitTabs() {
  commitTabsEl.innerHTML = "";
  for (const tab of state.tabs) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `commit-tab${tab.id === state.activeTabId ? " active" : ""}`;
    btn.setAttribute("role", "tab");
    btn.dataset.tabId = tab.id;
    const label = document.createElement("span");
    label.textContent = tab.title || "New commit";
    label.style.overflow = "hidden";
    label.style.textOverflow = "ellipsis";
    btn.appendChild(label);
    if (state.tabs.length > 1) {
      const close = document.createElement("button");
      close.type = "button";
      close.className = "commit-tab-close no-drag";
      close.textContent = "×";
      close.title = "Close tab";
      close.addEventListener("click", (e) => {
        e.stopPropagation();
        closeTab(tab.id);
      });
      btn.appendChild(close);
    }
    btn.addEventListener("click", () => selectTab(tab.id));
    commitTabsEl.appendChild(btn);
  }
  syncCommitPanelTitle();
  syncMenuDisabledStates();
}

function selectTab(id) {
  saveDomToActiveTab();
  state.activeTabId = id;
  persistState();
  loadActiveTabToDom();
  renderCommitTabs();
}

function addCommitTab() {
  saveDomToActiveTab();
  const tab = {
    id: newTabId(),
    title: nextNewCommitTitle(),
    snapshot: "",
    message: "",
    laneKey: $("laneKey").value || "model",
    oooVersion: $("oooVersion")?.value || "moment",
  };
  state.tabs.push(tab);
  state.activeTabId = tab.id;
  persistState();
  loadActiveTabToDom();
  renderCommitTabs();
  $("composerBody")?.focus();
}

function closeTab(id) {
  if (state.tabs.length <= 1) return;
  const idx = state.tabs.findIndex((t) => t.id === id);
  if (idx < 0) return;
  state.tabs.splice(idx, 1);
  if (state.activeTabId === id) {
    state.activeTabId = state.tabs[Math.max(0, idx - 1)].id;
  }
  persistState();
  loadActiveTabToDom();
  renderCommitTabs();
}

function openCommitPanel(newTabToo) {
  if (newTabToo) addCommitTab();
  else {
    if (state.tabs.length === 0) {
      loadPersistedTabs();
    }
    loadActiveTabToDom();
    renderCommitTabs();
  }
  setCommitPanelOpen(true);
  setTimeout(() => {
    $("composerBody")?.focus();
    syncComposerTextareaHeight();
  }, 50);
}

function updateComposerContextThumb() {
  const thumb = $("composerContextThumb");
  if (!thumb) return;
  if (composerThumbObjectUrl) {
    URL.revokeObjectURL(composerThumbObjectUrl);
    composerThumbObjectUrl = null;
  }
  const primaryFile = $("primaryFile")?.files?.[0];
  const previewFile = $("previewFile")?.files?.[0];
  const pick =
    previewFile && previewFile.type.startsWith("image/")
      ? previewFile
      : primaryFile && primaryFile.type.startsWith("image/")
        ? primaryFile
        : null;
  thumb.innerHTML = "";
  if (!pick) {
    thumb.hidden = true;
    return;
  }
  composerThumbObjectUrl = URL.createObjectURL(pick);
  const img = document.createElement("img");
  img.src = composerThumbObjectUrl;
  img.alt = "";
  img.style.width = "100%";
  img.style.height = "100%";
  img.style.objectFit = "cover";
  thumb.appendChild(img);
  thumb.hidden = false;
}

function updateFilesCountLabel() {
  const primaryFile = $("primaryFile").files?.[0];
  const previewFile = $("previewFile").files?.[0];
  const n = (primaryFile ? 1 : 0) + (previewFile ? 1 : 0);
  const el = $("filesCountLabelText");
  if (el) {
    el.textContent = n === 0 ? "> 0 Files" : n === 1 ? "> 1 File" : `> ${n} Files`;
  }
  updateComposerContextThumb();
}

function updateLaneStatus() {
  const lane = $("laneKey")?.value || "model";
  const label = LANE_DISPLAY_LABEL[lane] || lane;
  statusLane.textContent = label;
  const tab = getActiveTab();
  if (tab) tab.laneKey = lane;
}

function updateMomentsCount() {
  const n = commitsList.querySelectorAll("li").length;
  statusMoments.textContent = `${n} moment${n === 1 ? "" : "s"} on Chronicle`;
}

function setStatusDraftFromFolder() {
  const draft = state.folderLabel || "—";
  statusDraftLabel.textContent = draft;
}

function updatePairingVisibility() {
  const needPair = Boolean(state.token && !state.projectId);
  elBlockPairing.classList.toggle("hidden", !needPair);
}

function updateCommitChromeEnabled() {
  const ok = Boolean(state.token && state.projectId);
  elCommitChrome.classList.toggle("chrome-disabled", !ok);
  $("btnCreateCommit").disabled = !ok;
  if (!ok) {
    commitStatus.textContent = state.token
      ? "Select a vault in TIME MACHINE or claim a pairing code."
      : "";
  }
}

function updateAccountChrome() {
  accountStatus.textContent = accountStatusLabel();
  if (elAccountAvatar) {
    if (state.token) {
      elAccountAvatar.textContent = accountInitials();
      elAccountAvatar.classList.remove("hidden");
    } else {
      elAccountAvatar.classList.add("hidden");
    }
  }
  updatePairingVisibility();
  updateCommitChromeEnabled();
  syncMenuDisabledStates();
  updateCollabTitlebarChrome();
  syncProjectsToolbar();
  void updateAccountBackendIndicator();
}

function updateCollabTitlebarChrome() {
  const btnInvite = $("btnTitlebarInvite");
  const btnChat = $("btnTitlebarTeamChat");
  if (!btnInvite || !btnChat) return;
  const signedIn = Boolean(state.token);
  const ver = desktopAppVersion;
  const versionOk = ver && semverGte(ver, COLLAB_MIN_VERSION);
  const ready = signedIn && versionOk;
  for (const btn of [btnInvite, btnChat]) {
    btn.classList.toggle("tb-collab-muted", !ready);
    btn.classList.toggle("tb-collab-ready", ready);
  }
  if (!signedIn) {
    btnInvite.title = `Invite collaborators — sign in and use Esi Desktop ${COLLAB_MIN_VERSION}+`;
    btnChat.title = `Team chat — sign in and use Esi Desktop ${COLLAB_MIN_VERSION}+`;
  } else if (!versionOk) {
    const v = ver || "unknown";
    btnInvite.title = `Invite requires Esi Desktop ${COLLAB_MIN_VERSION}+ (you have ${v}).`;
    btnChat.title = `Team chat requires Esi Desktop ${COLLAB_MIN_VERSION}+ (you have ${v}).`;
  } else {
    btnInvite.title =
      "Invite collaborators — not available on your current plan (manage billing on the web)";
    btnChat.title =
      "Team chat — not available on your current plan (manage billing on the web)";
  }
}

function handleTitlebarInvite() {
  const signedIn = Boolean(state.token);
  const ver = desktopAppVersion;
  const versionOk = ver && semverGte(ver, COLLAB_MIN_VERSION);
  if (!signedIn) {
    window.alert(
      `Sign in to invite collaborators.\n\nUse Esi Desktop ${COLLAB_MIN_VERSION} or newer.`
    );
    return;
  }
  if (!versionOk) {
    window.alert(
      `This build is ${ver || "unknown"}. Update to Esi Desktop ${COLLAB_MIN_VERSION} or newer to use collaboration invites.`
    );
    return;
  }
  window.alert(
    [
      "Collaboration invites aren’t available on your current plan.",
      "",
      "When your team is on a plan that includes shared vaults, you’ll invite collaborators from here.",
      "",
      "Plan details aren’t shown in the desktop app yet — manage billing on the web.",
    ].join("\n")
  );
}

function handleTitlebarTeamChat() {
  const signedIn = Boolean(state.token);
  const ver = desktopAppVersion;
  const versionOk = ver && semverGte(ver, COLLAB_MIN_VERSION);
  if (!signedIn) {
    window.alert(
      `Sign in to use team chat.\n\nUse Esi Desktop ${COLLAB_MIN_VERSION} or newer.`
    );
    return;
  }
  if (!versionOk) {
    window.alert(
      `This build is ${ver || "unknown"}. Update to Esi Desktop ${COLLAB_MIN_VERSION} or newer for team chat.`
    );
    return;
  }
  window.alert(
    [
      "Team chat isn’t available on your current plan.",
      "",
      "When your plan includes it, conversation will open from here.",
      "",
      "Plan details aren’t shown in the desktop app yet — manage billing on the web.",
    ].join("\n")
  );
}

function setAccountSidebar(open) {
  elAccountSidebar.classList.toggle("open", open);
  elContentZone?.classList.toggle("account-open", open);
  syncBookChrome();
}

async function pollForExchangeToken({
  exchangeKey,
  intervalMs = 2000,
  timeoutMs = 300000,
  onTick,
} = {}) {
  const start = Date.now();
  let attempt = 0;
  while (Date.now() - start < timeoutMs) {
    const res = await invokeDesktopExchangeAuth({ exchange_key: exchangeKey });
    if (res?.ok && res.token) {
      return { token: res.token, user_id: res.user_id };
    }
    if (res?.ok === false) {
      /* 409 must come before >= 400 (409 is also >= 400) */
      if (res.status === 409) {
        /* Handoff not finished yet — keep polling */
      } else if (res.status === 401) {
        throw new Error(
          "Server could not find this sign-in session (wrong or expired key). Use the same Web base URL in this app as in the browser (Settings / ESI_WEB_BASE_URL). Try Start sign-in again."
        );
      } else if (res.status >= 400) {
        const detail =
          res.details && typeof res.details === "object" && res.details.details
            ? String(res.details.details)
            : "";
        throw new Error(
          [res.error || `Exchange failed (${res.status})`, detail].filter(Boolean).join(" ")
        );
      }
    }
    attempt += 1;
    if (typeof onTick === "function") {
      const sec = Math.round((Date.now() - start) / 1000);
      const handoffPending =
        res?.ok === false && res.status === 409 && res.details && typeof res.details === "object"
          ? res.details.status
          : null;
      onTick(sec, handoffPending);
    }
    await sleep(intervalMs);
  }
  throw new Error(
    "Timed out waiting for desktop auth exchange. Finish sign-in in the browser on the same site as this app, then use Finish connecting. Ensure Supabase Auth → Redirect URLs includes …/auth/callback for that host."
  );
}

function openSignInModal() {
  elModalSignIn.classList.remove("hidden");
  signInStatus.textContent = "";
}

function closeSignInModal() {
  elModalSignIn.classList.add("hidden");
}

/** Aligned with web `CreateProjectForm` / POST /api/projects. */
const CREATE_PROJECT_DESC_MAX_WORDS = 200;

function countWordsRaw(s) {
  return String(s || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/** Create vault tab: step 1 = form (#createVaultFormPanel), step 2 = OOO quick setup (#createVaultQuickPanel). */
function showCreateVaultWizardStep(step) {
  const form = $("createVaultFormPanel");
  const quick = $("createVaultQuickPanel");
  const isForm = step === "form";
  if (form) form.classList.toggle("hidden", !isForm);
  if (quick) quick.classList.toggle("hidden", isForm);
}

function setCenterStageChromeVisible(on) {
  if (!elCenterStageChrome) return;
  elCenterStageChrome.hidden = !Boolean(on);
}

// Center stage tabs (Cursor-like): Home + Create vault + multiple Vault tabs.
const centerStage = {
  active: "home", // "home" | "createVault" | "project"
  createVisible: false,
  projectTabIds: /** @type {string[]} */ ([]),
  activeProjectId: null,
};
const projectFolderPreviewById = Object.create(null);
/** Parsed `.ooo/config.json` by absolute vault root path (invalidated on branch / config writes). */
const oooConfigCacheByVaultRoot = new Map();

/** Removed from config on load/bind; were auto-seeded in a prior desktop build. */
const LEGACY_OOO_BRANCH_KEYS = ["feat/ai-integration", "production", "staging"];

function defaultOooBranchRoots() {
  return { main: "" };
}

function sanitizeBranchRootsFromCfg(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {};
  for (const k of LEGACY_OOO_BRANCH_KEYS) delete src[k];
  if (!Object.prototype.hasOwnProperty.call(src, "main")) src.main = "";
  return src;
}

function ensureCfgBranchRoots(cfg) {
  const o = cfg && typeof cfg === "object" && !Array.isArray(cfg) ? cfg : {};
  o.branch_roots = sanitizeBranchRootsFromCfg(o.branch_roots);
  if (!o.branch_default || typeof o.branch_default !== "string") o.branch_default = "main";
  if (!Array.isArray(o.tags)) o.tags = [];
  o.vault = o.vault && typeof o.vault === "object" ? o.vault : {};
  if (!o.vault.working_branch || typeof o.vault.working_branch !== "string") o.vault.working_branch = "main";
  o.merge =
    o.merge && typeof o.merge === "object"
      ? {
          schema_version: 0,
          pending_into: null,
          notes:
            "Reserved for OOO branch merge (e.g. feature branch → main). Filled when the merge command and review flow ship.",
          ...o.merge,
        }
      : {
          schema_version: 0,
          pending_into: null,
          notes:
            "Reserved for OOO branch merge (e.g. feature branch → main). Filled when the merge command and review flow ship.",
        };
  if (!o.collaboration || typeof o.collaboration !== "object") {
    o.collaboration = {
      schema_version: 0,
      owner_user_id: null,
      last_viewer_user_id: null,
      desktop_role_hint: null,
    };
  }
  return o;
}

/**
 * Who is viewing the vault in desktop vs vault owner (from GET /api/projects).
 * Used for future branch / merge ACLs when collaborators are on the vault.
 */
function getVaultCollaborationDesktop(projectId) {
  const proj = state.projects.find((p) => p.id === projectId) || null;
  const ownerId = proj?.owner_id != null ? String(proj.owner_id).trim() : null;
  const viewerId = state.userId != null ? String(state.userId).trim() : null;
  if (!viewerId || !ownerId) {
    return { role: "unknown", ownerId, viewerId, isCollaborator: false, isOwner: false };
  }
  const isOwner = viewerId === ownerId;
  return {
    role: isOwner ? "owner" : "collaborator",
    ownerId,
    viewerId,
    isCollaborator: !isOwner,
    isOwner,
  };
}

/**
 * Snapshot for a future OOO merge command (desktop): disk config + web identity + branch state.
 * Callers should read `.ooo/config.json` merge.pending_into when implementing merge.
 */
function getOooMergeContextForVault(projectId) {
  const collab = getVaultCollaborationDesktop(projectId);
  return {
    projectId,
    vaultRootPath: getVaultLinkedPath(projectId),
    activeBranch: getProjectArtifactUi(projectId).workingBranch || "main",
    collaboration: collab,
    configRelativePath: ".ooo/config.json",
  };
}

function invalidateOooConfigCache(vaultRoot) {
  const k = String(vaultRoot || "").trim();
  if (k) oooConfigCacheByVaultRoot.delete(k);
}

function normalizeBranchScanRel(raw) {
  const t = String(raw ?? "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!t || t.includes("..")) return "";
  return t;
}

function vaultJoinPaths(absRoot, relSeg) {
  const base = String(absRoot || "").replace(/[/\\]+$/, "");
  const sub = normalizeBranchScanRel(relSeg);
  if (!base) return "";
  if (!sub) return base;
  const sep = base.includes("\\") ? "\\" : "/";
  return base + sep + sub.split("/").join(sep);
}

function branchScanRelFromCfg(cfg, branchName) {
  const roots = cfg?.branch_roots && typeof cfg.branch_roots === "object" ? cfg.branch_roots : {};
  let raw = roots[branchName];
  if (raw && typeof raw === "object" && typeof raw.scan_root === "string") raw = raw.scan_root;
  if (typeof raw !== "string") raw = "";
  return normalizeBranchScanRel(raw);
}

async function loadOooConfigParsed(vaultRoot) {
  const key = String(vaultRoot || "").trim();
  if (!key) return ensureCfgBranchRoots({});
  if (oooConfigCacheByVaultRoot.has(key)) return oooConfigCacheByVaultRoot.get(key);
  const api = window.esiDesktopApi;
  if (!api?.readTextFileInFolder) {
    const fb = ensureCfgBranchRoots({});
    oooConfigCacheByVaultRoot.set(key, fb);
    return fb;
  }
  const res = await api.readTextFileInFolder({ folderPath: key, relativePath: ".ooo/config.json" });
  if (!res?.ok || typeof res.content !== "string") {
    const fb = ensureCfgBranchRoots({});
    oooConfigCacheByVaultRoot.set(key, fb);
    return fb;
  }
  try {
    const parsed = JSON.parse(res.content);
    const cfg = ensureCfgBranchRoots(parsed);
    oooConfigCacheByVaultRoot.set(key, cfg);
    return cfg;
  } catch {
    const fb = ensureCfgBranchRoots({});
    oooConfigCacheByVaultRoot.set(key, fb);
    return fb;
  }
}

function readVaultFolderMap() {
  try {
    const raw = localStorage.getItem(LS_VAULT_FOLDER_PATHS);
    if (!raw) return {};
    const j = JSON.parse(raw);
    return typeof j === "object" && j !== null && !Array.isArray(j) ? j : {};
  } catch {
    return {};
  }
}

function persistVaultFolderLink(projectId, folderPath, folderLabel) {
  if (!projectId || !folderPath) return;
  const map = readVaultFolderMap();
  map[projectId] = {
    path: folderPath,
    label: folderLabel || null,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(LS_VAULT_FOLDER_PATHS, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

function removeVaultFolderLink(projectId) {
  if (!projectId) return;
  const map = readVaultFolderMap();
  if (!map[projectId]) return;
  delete map[projectId];
  try {
    localStorage.setItem(LS_VAULT_FOLDER_PATHS, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

function clearVaultFolderLinks() {
  try {
    localStorage.removeItem(LS_VAULT_FOLDER_PATHS);
  } catch {
    /* ignore */
  }
}

async function hydrateVaultFolderFromStorage(projectId) {
  if (!projectId || !window.esiDesktopApi?.scanProjectFolder) return;
  const prevHydr = projectFolderPreviewById[projectId];
  if (prevHydr?.vaultRootPath || prevHydr?.folderPath) {
    applyLinkedFolderForVault(projectId);
    return;
  }
  const map = readVaultFolderMap();
  const entry = map[projectId];
  if (!entry?.path) return;
  await refreshProjectFolderPreview(projectId, entry.path).catch(() => null);
  applyLinkedFolderForVault(projectId);
}

function persistCenterVaultTabs() {
  try {
    localStorage.setItem(LS_CENTER_VAULT_TABS, JSON.stringify(centerStage.projectTabIds));
  } catch {
    /* ignore */
  }
}

function restoreCenterVaultTabs() {
  if (!state.token || !Array.isArray(state.projects) || state.projects.length === 0) return;
  try {
    const raw = localStorage.getItem(LS_CENTER_VAULT_TABS);
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return;
    const valid = new Set(state.projects.map((p) => p.id));
    let any = false;
    for (const id of arr) {
      if (typeof id === "string" && valid.has(id)) {
        if (!centerStage.projectTabIds.includes(id)) centerStage.projectTabIds.push(id);
        any = true;
      }
    }
    if (any) {
      persistCenterVaultTabs();
      renderCenterStage();
    }
  } catch {
    /* ignore */
  }
}

function clearCenterVaultTabs() {
  try {
    localStorage.removeItem(LS_CENTER_VAULT_TABS);
  } catch {
    /* ignore */
  }
}

/**
 * Commit panel + status bar folder line follow the active vault’s saved link (not a single global folder).
 */
function applyLinkedFolderForVault(projectId) {
  if (!projectId || state.projectId !== projectId) return;
  const preview = projectFolderPreviewById[projectId];
  const mapEntry = readVaultFolderMap()[projectId];
  const path = preview?.vaultRootPath || mapEntry?.path || preview?.folderPath || null;
  let label = null;
  if (path) {
    if (preview?.vaultRootPath) label = pathBasenameOnly(preview.vaultRootPath);
    else if (preview?.folderPath) label = pathBasenameOnly(preview.folderPath);
    if (!label && mapEntry?.label) label = mapEntry.label;
    if (!label) label = pathBasenameOnly(path);
    state.folderPath = path;
    state.folderLabel = label || pathBasenameOnly(path);
    if (statusFolderHint) {
      statusFolderHint.textContent = state.folderLabel ? `Folder: ${state.folderLabel}` : "Link a folder to commit files";
    }
    setStatusDraftFromFolder();
    return;
  }
  state.folderPath = null;
  state.folderLabel = null;
  if (statusFolderHint) {
    statusFolderHint.textContent = "Link a folder to commit files";
  }
  setStatusDraftFromFolder();
}

const VAULT_LANE_ORDER = ["model", "drawings", "boards", "renders", "references", "admin", "other"];
const VAULT_LANE_LABEL = {
  model: "3D / Model",
  drawings: "Drawings",
  boards: "Boards / Sheets",
  renders: "Renders / Export",
  references: "References",
  admin: "Admin",
  other: "Other",
};

/** Must match `.vault-lane-branch--* .vault-lane-dot` in index.html (bar + legend use same hex). */
const VAULT_LANE_COLOR = {
  model: "#5b9fd4",
  drawings: "#c9a032",
  boards: "#b87fd4",
  renders: "#70bb8e",
  references: "#54a2ce",
  admin: "#acacac",
  other: "#8c8c8c",
};

/** Distinct color per usage row (bar + legend); avoids repeating a short palette when n > 6. */
function colorUsageAtIndex(i) {
  const h = (i * 137.508) % 360;
  const s = 50 + (i % 4) * 2.5;
  const l = 53 + (i % 3) * 2;
  return `hsl(${h.toFixed(1)} ${s}% ${l}%)`;
}

const vaultMapViewByProjectId = Object.create(null);
const vaultSelectionByProjectId = Object.create(null);
const projectArtifactUiByProjectId = Object.create(null);

function getProjectArtifactUi(projectId) {
  if (!projectArtifactUiByProjectId[projectId]) {
    projectArtifactUiByProjectId[projectId] = {
      tab: "map", // "map" | "drawings" | "content"
      shellPage: "setup", // "setup" | "contents" — setup vs vault folder UI
      preferSetup: false, // when linked: user explicitly opened Folder setup
      mapContentSplit: false,
      split: false,
      contentSplit: false,
      selectedDrawing: null,
      readmeEditorOpen: false,
      readmeEditorRelPath: "README.md",
      readmeEditorBaseline: "",
      /** OOO working branch; persisted in .ooo/config.json as vault.working_branch when bound. */
      workingBranch: "main",
    };
  }
  const u = projectArtifactUiByProjectId[projectId];
  if (u.shellPage !== "contents" && u.shellPage !== "setup") u.shellPage = "setup";
  if (u.preferSetup === undefined) u.preferSetup = false;
  if (u.readmeEditorOpen === undefined) u.readmeEditorOpen = false;
  if (u.readmeEditorRelPath === undefined) u.readmeEditorRelPath = "README.md";
  if (u.readmeEditorBaseline === undefined) u.readmeEditorBaseline = "";
  if (u.workingBranch === undefined) u.workingBranch = "main";
  return u;
}

/** Absolute path to the bound vault folder (never a branch subfolder). */
function getVaultLinkedPath(projectId) {
  const preview = projectFolderPreviewById[projectId] || null;
  const mapEntry = readVaultFolderMap()[projectId];
  return String(preview?.vaultRootPath || mapEntry?.path || preview?.folderPath || "").trim();
}

/** Folder currently scanned for the vault map / README (branch subfolder when configured). */
function getActiveScanFolderPath(projectId) {
  const preview = projectFolderPreviewById[projectId] || null;
  if (preview?.folderPath) return String(preview.folderPath).trim();
  return getVaultLinkedPath(projectId);
}

/** Single source of truth for setup vs vault contents (linked folder + optional setup override). */
function resolveVaultShellPage(projectId) {
  const ui = getProjectArtifactUi(projectId);
  const hasLinkedFolder = Boolean(getVaultLinkedPath(projectId));
  if (ui.mapContentSplit) {
    ui.preferSetup = false;
    return "contents";
  }
  if (!hasLinkedFolder) {
    ui.preferSetup = false;
    return "setup";
  }
  if (ui.preferSetup) return "setup";
  return "contents";
}

function buildPathTreeFromPaths(paths) {
  const root = { children: new Map(), files: [] };
  for (const rel of paths) {
    const parts = String(rel || "").split("/").filter(Boolean);
    if (!parts.length) continue;
    let node = root;
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      const last = i === parts.length - 1;
      if (last) {
        node.files.push({ name: seg, fullPath: rel });
      } else {
        if (!node.children.has(seg)) {
          node.children.set(seg, { children: new Map(), files: [] });
        }
        node = node.children.get(seg);
      }
    }
  }
  return root;
}

function renderVaultPathTreeHtml(node, laneKey, parentPath = "") {
  const chunks = [];
  const dirs = [...node.children.keys()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  for (const d of dirs) {
    const dirPath = parentPath ? `${parentPath}/${d}` : d;
    const sub = renderVaultPathTreeHtml(node.children.get(d), laneKey, dirPath);
    chunks.push(
      `<li class="tm-tree-item tm-tree-item--dir"><div class="tm-tree-row" data-node-type="dir" data-lane="${escapeHtml(
        laneKey
      )}" data-node-path="${escapeHtml(dirPath)}"><span class="tm-tree-rail" aria-hidden="true"></span><span class="tm-tree-folder">${escapeHtml(
        d
      )}</span></div>${sub}</li>`
    );
  }
  const files = [...node.files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
  for (const f of files) {
    chunks.push(
      `<li class="tm-tree-item tm-tree-item--file"><div class="tm-tree-row" data-node-type="file" data-lane="${escapeHtml(
        laneKey
      )}" data-node-path="${escapeHtml(f.fullPath)}"><span class="tm-tree-node" aria-hidden="true"></span><span class="tm-tree-file" title="${escapeHtml(
        f.fullPath
      )}">${escapeHtml(f.name)}</span></div></li>`
    );
  }
  if (!chunks.length) return "";
  return `<ul class="tm-tree-list">${chunks.join("")}</ul>`;
}

function getVaultMapView(projectId) {
  if (!vaultMapViewByProjectId[projectId]) {
    vaultMapViewByProjectId[projectId] = { zoom: 1, laneFilter: "all", searchQuery: "", openLanes: [] };
  }
  if (vaultMapViewByProjectId[projectId].searchQuery === undefined) {
    vaultMapViewByProjectId[projectId].searchQuery = "";
  }
  if (!Array.isArray(vaultMapViewByProjectId[projectId].openLanes)) {
    vaultMapViewByProjectId[projectId].openLanes = [];
  }
  return vaultMapViewByProjectId[projectId];
}

function closeVaultRepoDropdowns() {
  ["vaultRepoBranchMenu", "vaultRepoAddFileMenu", "vaultRepoCodeMenu"].forEach((id) => {
    $(id)?.classList.add("hidden");
  });
  ["vaultRepoBranchBtn", "vaultRepoAddFileBtn", "vaultRepoCodeBtn"].forEach((id) => {
    $(id)?.setAttribute("aria-expanded", "false");
  });
}

function vaultRepoToggleDropdown(menuId, btnId) {
  const menu = $(menuId);
  const btn = $(btnId);
  if (!menu || !btn) return;
  const wasHidden = menu.classList.contains("hidden");
  closeVaultRepoDropdowns();
  if (wasHidden) {
    menu.classList.remove("hidden");
    btn.setAttribute("aria-expanded", "true");
  }
}

function setVaultBranchPanelTab(which) {
  const branches = which === "branches";
  $("vaultRepoBranchTabBranches")?.classList.toggle("is-active", branches);
  $("vaultRepoBranchTabTags")?.classList.toggle("is-active", !branches);
  $("vaultBranchListPane")?.classList.toggle("hidden", !branches);
  $("vaultTagListPane")?.classList.toggle("hidden", branches);
  if (branches) void populateVaultBranchPanel(centerStage.activeProjectId);
}

async function populateVaultBranchPanel(projectId) {
  const mount = $("vaultBranchListMount");
  const searchEl = $("vaultBranchSearchInput");
  const nameEl = $("vaultRepoBranchName");
  if (!mount) return;
  const vaultRoot = getVaultLinkedPath(projectId);
  const ui = getProjectArtifactUi(projectId);
  if (nameEl) nameEl.textContent = ui.workingBranch || "main";
  if (!vaultRoot) {
    mount.innerHTML = `<div class="vault-branch-empty">Link a folder to use branches.</div>`;
    return;
  }
  const cfg = await loadOooConfigParsed(vaultRoot);
  const active =
    (typeof ui.workingBranch === "string" && ui.workingBranch.trim() ? ui.workingBranch.trim() : "") ||
    (typeof cfg?.vault?.working_branch === "string" && cfg.vault.working_branch.trim()
      ? cfg.vault.working_branch.trim()
      : "") ||
    "main";
  ui.workingBranch = active;
  if (nameEl) nameEl.textContent = active;
  const defaultBr = cfg.branch_default || "main";
  const roots = cfg.branch_roots || {};
  const names = Object.keys(roots).sort((a, b) => {
    if (a === "main") return -1;
    if (b === "main") return 1;
    if (a === defaultBr) return -1;
    if (b === defaultBr) return 1;
    return a.localeCompare(b, undefined, { sensitivity: "base" });
  });
  const q = (searchEl?.value || "").trim().toLowerCase();
  const rows = names
    .filter((n) => !q || n.toLowerCase().includes(q))
    .map((name) => {
      const isActive = name === active;
      const isDef = name === defaultBr;
      let relRaw = roots[name];
      if (relRaw && typeof relRaw === "object" && typeof relRaw.scan_root === "string") relRaw = relRaw.scan_root;
      const relDisp = normalizeBranchScanRel(typeof relRaw === "string" ? relRaw : "");
      const pathHint = relDisp ? `<span class="vault-branch-path-hint">${escapeHtml(relDisp)}</span>` : "";
      return `<button type="button" class="vault-branch-row${isActive ? " is-active" : ""}" data-branch-pick="${escapeHtml(
        name
      )}" role="menuitem">
      <span class="vault-branch-check" aria-hidden="true">${isActive ? "✓" : ""}</span>
      <span class="vault-branch-name">${escapeHtml(name)}</span>
      ${isDef ? `<span class="vault-branch-badge">default</span>` : ""}
      ${pathHint}
    </button>`;
    });
  mount.innerHTML = rows.length ? rows.join("") : `<div class="vault-branch-empty">No matching branches.</div>`;
  const bc = $("vaultRepoBranchesCountLabel");
  if (bc) bc.textContent = `${names.length} branch${names.length === 1 ? "" : "es"}`;
  const tc = $("vaultRepoTagsCountLabel");
  if (tc) {
    const tlen = Array.isArray(cfg.tags) ? cfg.tags.length : 0;
    tc.textContent = `${tlen} tag${tlen === 1 ? "" : "s"}`;
  }
  const pol = $("vaultBranchPolicyHint");
  if (pol) {
    const collab = getVaultCollaborationDesktop(projectId);
    const base =
      "Add branches with New branch… or edit branch_roots in .ooo/config.json. Only main exists until you do.";
    const merge =
      " Merging will use branch → target (e.g. main) via OOO merge.pending_into when that command exists.";
    const collabLine = collab.isCollaborator
      ? " You’re a collaborator — merge and branch rules will coordinate with the vault owner."
      : "";
    pol.textContent = `${base}${merge}${collabLine}`;
  }
}

async function switchVaultWorkingBranch(projectId, branchName) {
  const vaultRoot = getVaultLinkedPath(projectId);
  const bn = String(branchName || "").trim();
  if (!vaultRoot || !bn) return;
  const api = window.esiDesktopApi;
  if (!api?.readTextFileInFolder || !api?.writeReadmeInFolder) {
    if (commitStatus) commitStatus.textContent = "Desktop API unavailable for branch switch.";
    return;
  }
  invalidateOooConfigCache(vaultRoot);
  const res = await api.readTextFileInFolder({ folderPath: vaultRoot, relativePath: ".ooo/config.json" });
  let cfg;
  if (res?.ok && typeof res.content === "string") {
    try {
      cfg = ensureCfgBranchRoots(JSON.parse(res.content));
    } catch {
      cfg = ensureCfgBranchRoots({});
    }
  } else {
    cfg = ensureCfgBranchRoots({});
  }
  cfg.branch_roots = sanitizeBranchRootsFromCfg(cfg.branch_roots);
  if (!Object.prototype.hasOwnProperty.call(cfg.branch_roots, bn)) {
    cfg.branch_roots[bn] = "";
  }
  cfg.vault.working_branch = bn;
  getProjectArtifactUi(projectId).workingBranch = bn;
  const writeRes = await api.writeReadmeInFolder({
    folderPath: vaultRoot,
    relativePath: ".ooo/config.json",
    content: JSON.stringify(cfg, null, 2),
    overwrite: true,
  });
  if (!writeRes?.ok) {
    if (commitStatus) commitStatus.textContent = "Could not save branch switch to .ooo/config.json.";
    return;
  }
  invalidateOooConfigCache(vaultRoot);
  await loadOooConfigParsed(vaultRoot);
  await refreshProjectFolderPreview(projectId);
  renderProjectTab(projectId);
  if (commitStatus) commitStatus.textContent = `Switched to branch “${bn}”.`;
}

async function vaultRepoPromptCreateBranch() {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const vaultRoot = getVaultLinkedPath(pid);
  if (!vaultRoot) {
    if (commitStatus) commitStatus.textContent = "Link a folder first.";
    return;
  }
  const name = window.prompt("New branch name (e.g. design-v2):");
  if (name == null || !String(name).trim()) return;
  const rawName = String(name).trim().replace(/\s+/g, "-");
  if (!rawName || rawName.includes("..") || /[/\\]/.test(rawName)) {
    if (commitStatus) commitStatus.textContent = "Invalid branch name.";
    return;
  }
  const subIn = window.prompt(
    "Optional subfolder under the vault for this branch (empty = vault root; same tree until you use different folders per branch):",
    ""
  );
  if (subIn == null) return;
  let scanRel = "";
  if (String(subIn).trim()) {
    scanRel = normalizeBranchScanRel(String(subIn).trim());
    if (!scanRel) {
      if (commitStatus) commitStatus.textContent = "Invalid subfolder path.";
      return;
    }
  }
  const api = window.esiDesktopApi;
  if (!api?.readTextFileInFolder || !api?.writeReadmeInFolder) return;
  invalidateOooConfigCache(vaultRoot);
  const res = await api.readTextFileInFolder({ folderPath: vaultRoot, relativePath: ".ooo/config.json" });
  let cfg;
  if (res?.ok && typeof res.content === "string") {
    try {
      cfg = ensureCfgBranchRoots(JSON.parse(res.content));
    } catch {
      cfg = ensureCfgBranchRoots({});
    }
  } else {
    cfg = ensureCfgBranchRoots({});
  }
  cfg.branch_roots = sanitizeBranchRootsFromCfg(cfg.branch_roots);
  cfg.branch_roots[rawName] = scanRel;
  cfg.vault.working_branch = rawName;
  getProjectArtifactUi(pid).workingBranch = rawName;
  const writeRes = await api.writeReadmeInFolder({
    folderPath: vaultRoot,
    relativePath: ".ooo/config.json",
    content: JSON.stringify(cfg, null, 2),
    overwrite: true,
  });
  if (!writeRes?.ok) {
    if (commitStatus) commitStatus.textContent = "Could not save new branch.";
    return;
  }
  invalidateOooConfigCache(vaultRoot);
  await loadOooConfigParsed(vaultRoot);
  await refreshProjectFolderPreview(pid);
  renderProjectTab(pid);
  void populateVaultBranchPanel(pid);
  const collab = getVaultCollaborationDesktop(pid);
  if (commitStatus) {
    commitStatus.textContent = collab.isCollaborator
      ? `Created branch “${rawName}”. (Collaborator — future merge flows will align with the vault owner.)`
      : `Created branch “${rawName}”.`;
  }
}

function syncVaultRepoChromePanel(projectId) {
  if (!$("vaultRepoChrome")) return;
  const mapView = getVaultMapView(projectId);
  const gtf = $("vaultRepoGoToFile");
  if (gtf && document.activeElement !== gtf) {
    gtf.value = mapView.searchQuery || "";
  }
  void populateVaultBranchPanel(projectId);
  void (async () => {
    const inp = $("vaultRepoVaultUrl");
    if (!inp) return;
    const base = await getWebBase().catch(() => "");
    const clean = String(base || "").replace(/\/+$/, "");
    inp.value = clean ? `${clean}/projects/${projectId}` : projectId;
  })();
}

async function vaultRepoCreateNewFileForActiveVault() {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const root = getActiveScanFolderPath(pid);
  if (!root) {
    if (commitStatus) commitStatus.textContent = "Link a folder first.";
    return;
  }
  const rel = window.prompt("New file path under the vault folder (e.g. notes.txt):");
  if (rel == null || !String(rel).trim()) return;
  const clean = String(rel).replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!clean || clean.includes("..")) {
    if (commitStatus) commitStatus.textContent = "Invalid path.";
    return;
  }
  const api = window.esiDesktopApi;
  if (!api?.writeReadmeInFolder) {
    if (commitStatus) commitStatus.textContent = "Desktop API unavailable.";
    return;
  }
  const res = await api.writeReadmeInFolder({
    folderPath: root,
    relativePath: clean,
    content: "",
    overwrite: false,
  });
  if (!res?.ok) {
    if (commitStatus) {
      commitStatus.textContent =
        res?.error === "exists" ? "That path already exists." : `Could not create file: ${res?.error || "error"}`;
    }
    return;
  }
  if (commitStatus) commitStatus.textContent = `Created ${clean}`;
  await refreshProjectFolderPreview(pid).catch(() => null);
  renderProjectTab(pid);
}

async function vaultRepoUploadFilesForActiveVault() {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const root = getActiveScanFolderPath(pid);
  if (!root) {
    if (commitStatus) commitStatus.textContent = "Link a folder first.";
    return;
  }
  const api = window.esiDesktopApi;
  if (!api?.pickAndCopyFilesIntoFolder) {
    if (commitStatus) commitStatus.textContent = "Restart the app to enable file upload.";
    return;
  }
  const res = await api.pickAndCopyFilesIntoFolder({ folderPath: root });
  if (res?.canceled) return;
  if (!res?.ok && !(res?.copied?.length)) {
    if (commitStatus) {
      commitStatus.textContent =
        res?.failed?.length ? "Some files could not be copied." : "No files copied.";
    }
    return;
  }
  if (commitStatus) {
    commitStatus.textContent = `Copied into vault folder: ${(res.copied || []).join(", ") || "ok"}`;
  }
  await refreshProjectFolderPreview(pid).catch(() => null);
  renderProjectTab(pid);
}

let vaultRepoChromeUiBound = false;
function bindVaultRepoChromeUi() {
  if (vaultRepoChromeUiBound) return;
  vaultRepoChromeUiBound = true;

  document.addEventListener("click", (e) => {
    if (e.target.closest("#vaultRepoChrome")) return;
    closeVaultRepoDropdowns();
  });

  $("vaultRepoBranchBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    setVaultBranchPanelTab("branches");
    vaultRepoToggleDropdown("vaultRepoBranchMenu", "vaultRepoBranchBtn");
    void populateVaultBranchPanel(centerStage.activeProjectId);
  });
  $("vaultRepoBranchesSummary")?.addEventListener("click", (e) => {
    e.stopPropagation();
    setVaultBranchPanelTab("branches");
    vaultRepoToggleDropdown("vaultRepoBranchMenu", "vaultRepoBranchBtn");
    void populateVaultBranchPanel(centerStage.activeProjectId);
  });
  $("vaultRepoTagsSummary")?.addEventListener("click", (e) => {
    e.stopPropagation();
    setVaultBranchPanelTab("tags");
    vaultRepoToggleDropdown("vaultRepoBranchMenu", "vaultRepoBranchBtn");
  });
  $("vaultRepoBranchCloseBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    closeVaultRepoDropdowns();
  });
  $("vaultRepoBranchTabBranches")?.addEventListener("click", (e) => {
    e.stopPropagation();
    setVaultBranchPanelTab("branches");
  });
  $("vaultRepoBranchTabTags")?.addEventListener("click", (e) => {
    e.stopPropagation();
    setVaultBranchPanelTab("tags");
  });
  $("vaultBranchSearchInput")?.addEventListener("input", () => {
    void populateVaultBranchPanel(centerStage.activeProjectId);
  });
  $("vaultBranchListMount")?.addEventListener("click", (e) => {
    const row = e.target.closest("[data-branch-pick]");
    if (!row) return;
    const name = row.getAttribute("data-branch-pick") || "";
    const pid = centerStage.activeProjectId;
    if (!pid || !name) return;
    closeVaultRepoDropdowns();
    void switchVaultWorkingBranch(pid, name);
  });
  $("vaultRepoBranchCreateBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    void vaultRepoPromptCreateBranch();
  });
  $("vaultRepoBranchViewAll")?.addEventListener("click", (e) => {
    e.stopPropagation();
    void populateVaultBranchPanel(centerStage.activeProjectId);
  });
  $("vaultRepoAddFileBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    vaultRepoToggleDropdown("vaultRepoAddFileMenu", "vaultRepoAddFileBtn");
  });
  $("vaultRepoCodeBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    vaultRepoToggleDropdown("vaultRepoCodeMenu", "vaultRepoCodeBtn");
  });

  $("vaultRepoCreateFileBtn")?.addEventListener("click", () => {
    closeVaultRepoDropdowns();
    void vaultRepoCreateNewFileForActiveVault();
  });
  $("vaultRepoAddReadmeMenuBtn")?.addEventListener("click", () => {
    closeVaultRepoDropdowns();
    const pid = centerStage.activeProjectId;
    if (pid) void openReadmeEditorForProject(pid);
  });
  $("vaultRepoUploadFilesBtn")?.addEventListener("click", () => {
    closeVaultRepoDropdowns();
    void vaultRepoUploadFilesForActiveVault();
  });

  $("vaultRepoCopyVaultUrl")?.addEventListener("click", () => {
    const v = $("vaultRepoVaultUrl")?.value || "";
    if (!v) return;
    void navigator.clipboard.writeText(v).then(() => {
      if (commitStatus) commitStatus.textContent = "Vault URL copied.";
    });
  });
  $("vaultRepoOpenFolderBtn")?.addEventListener("click", () => {
    closeVaultRepoDropdowns();
    const pid = centerStage.activeProjectId;
    if (!pid) return;
    const root = getVaultLinkedPath(pid);
    if (!root) {
      if (commitStatus) commitStatus.textContent = "No linked folder.";
      return;
    }
    void window.esiDesktopApi?.openPathInShell?.({ targetPath: root }).then((r) => {
      if (!r?.ok && commitStatus) {
        commitStatus.textContent = r?.message ? String(r.message) : "Could not open folder.";
      }
    });
  });
  $("vaultRepoOpenWebBtn")?.addEventListener("click", () => {
    closeVaultRepoDropdowns();
    const pid = centerStage.activeProjectId;
    if (pid) void openProjectOnWeb(`/projects/${pid}`);
  });

  $("vaultRepoGoToFile")?.addEventListener("input", (e) => {
    const pid = centerStage.activeProjectId;
    if (!pid) return;
    const v = e?.target?.value ?? "";
    getVaultMapView(pid).searchQuery = v;
    const se = $("projectMapSearch");
    if (se && document.activeElement !== se) se.value = v;
    rerenderActiveProjectMap();
  });

  window.addEventListener(
    "keydown",
    (e) => {
      if (e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== "t" && e.key !== "T") return;
      const ae = document.activeElement;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) return;
      if (!centerStage.activeProjectId) return;
      const ui = getProjectArtifactUi(centerStage.activeProjectId);
      if (ui.tab !== "map" || ui.shellPage !== "contents") return;
      const pane = $("projectTabMapPane");
      if (!pane || pane.classList.contains("hidden")) return;
      e.preventDefault();
      $("vaultRepoGoToFile")?.focus();
    },
    true
  );
}

function normalizeMapZoom(v) {
  return Math.max(0.7, Math.min(1.9, Number(v) || 1));
}

function buildRelatedPaths(allPaths, targetPath, laneKey) {
  const target = String(targetPath || "").toLowerCase();
  if (!target) return [];
  const targetBase = target.split("/").pop() || target;
  const stem = targetBase.replace(/\.[^.]+$/, "");
  const stemTokens = stem.split(/[_\-\s.]+/).filter((t) => t.length >= 3);
  const targetFolder = target.split("/").slice(0, -1).join("/");
  const out = [];
  for (const rel of allPaths) {
    const cur = String(rel || "");
    const low = cur.toLowerCase();
    if (low === target) continue;
    let score = 0;
    if (low.includes(stem) && stem.length >= 4) score += 3;
    for (const tok of stemTokens) {
      if (low.includes(tok)) score += 1;
    }
    if (targetFolder && low.startsWith(targetFolder)) score += 1;
    if (laneForPreviewPath(low) === laneKey) score += 1;
    if (score > 1) out.push({ rel: cur, score });
  }
  return out.sort((a, b) => b.score - a.score || a.rel.localeCompare(b.rel)).slice(0, 6).map((x) => x.rel);
}

function renderVaultInspectorHtml(projectId, grouped, selectedPath) {
  const selection = selectedPath || null;
  if (!selection) {
    return `<div class="vault-inspector-empty">Click any node to inspect it, preview related artifacts, and reconnect faster.</div>`;
  }
  const lane = laneForPreviewPath(selection);
  const type = /\.[a-z0-9]+$/i.test(selection) ? "file" : "folder";
  const extIdx = selection.lastIndexOf(".");
  const ext = extIdx >= 0 ? selection.slice(extIdx).toLowerCase() : "";
  const allPaths = Object.values(grouped).flat();
  const related = buildRelatedPaths(allPaths, selection, lane);
  const relHtml = related.length
    ? `<ul class="vault-related-list">${related
        .map((p) => `<li><button type="button" class="vault-related-btn" data-related-path="${escapeHtml(p)}">${escapeHtml(p)}</button></li>`)
        .join("")}</ul>`
    : `<div class="vault-related-empty">No strong related artifacts yet.</div>`;

  return [
    `<div class="vault-inspector-card">`,
    `<div class="vault-inspector-kicker">${type === "file" ? "Artifact" : "Folder"} · ${escapeHtml(VAULT_LANE_LABEL[lane] || "Other")}</div>`,
    `<div class="vault-inspector-title">${escapeHtml(selection.split("/").pop() || selection)}</div>`,
    `<div class="vault-inspector-path">${escapeHtml(selection)}</div>`,
    `<div class="vault-inspector-meta"><span>${escapeHtml(type === "file" ? `Type: ${ext || "unknown"}` : "Type: folder")}</span><span>Vault: ${escapeHtml(
      projectId
    )}</span></div>`,
    `<div class="vault-inspector-section"><div class="vault-inspector-section-title">Reconnect</div>${relHtml}</div>`,
    `<div class="vault-inspector-foot">Tip: keep related items similarly named (model/plan/sheet) for stronger auto-linking.</div>`,
    `</div>`,
  ].join("");
}

function renderVaultLaneMapHtml(grouped, projectId) {
  const view = getVaultMapView(projectId);
  const zoom = normalizeMapZoom(view.zoom);
  const filter = view.laneFilter || "all";
  const q = String(view.searchQuery || "")
    .trim()
    .toLowerCase();
  const parts = [];
  for (const laneKey of VAULT_LANE_ORDER) {
    const arr = grouped[laneKey] || [];
    if (!arr.length) continue;
    if (filter !== "all" && filter !== laneKey) continue;
    const filtered = q ? arr.filter((p) => String(p).toLowerCase().includes(q)) : arr;
    if (!filtered.length) continue;
    const treeHtml = renderVaultPathTreeHtml(buildPathTreeFromPaths(filtered), laneKey);
    if (!treeHtml) continue;
    const isOpen = view.openLanes.includes(laneKey);
    const label = VAULT_LANE_LABEL[laneKey] || laneKey;
    const countLabel = q && filtered.length !== arr.length ? `${filtered.length} / ${arr.length}` : String(arr.length);
    parts.push(
      `<details class="vault-lane-details vault-lane-branch--${laneKey}" data-lane-key="${escapeHtml(laneKey)}"${isOpen ? " open" : ""}><summary class="vault-lane-summary"><span class="vault-lane-dot" aria-hidden="true"></span><span class="vault-lane-title">${escapeHtml(
        label
      )}</span><span class="vault-lane-count">${escapeHtml(countLabel)}</span></summary><div class="vault-lane-branch-body">${treeHtml}</div></details>`
    );
  }
  return parts.length
    ? `<div class="vault-folder-map-stage" style="--vault-map-scale:${zoom}"><div class="vault-folder-map" role="tree">${parts.join(
        ""
      )}</div></div>`
    : "";
}

/** VS Code–style tab strip icons (14×16 viewBox, currentColor). */
const CENTER_STAGE_TAB_ICONS = {
  home: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M2 7.5L8 2l6 5.5V14a1 1 0 01-1 1h-4v-4H7v4H3a1 1 0 01-1-1V7.5z"/></svg>`,
  vault: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 4h4l1 1h7v9h-12V4z"/></svg>`,
  create: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M8 3v10M3 8h10"/></svg>`,
};

const PROJECT_LANE_EXTS = {
  model: new Set([".3dm", ".obj", ".fbx"]),
  drawings: new Set([".dwg", ".dxf", ".pdf"]),
  presentation: new Set([".psd", ".ai", ".indd", ".png", ".jpg", ".jpeg"]),
};

function laneForPreviewPath(relativePath) {
  const p = String(relativePath || "").toLowerCase();
  const i = p.lastIndexOf(".");
  const ext = i >= 0 ? p.slice(i) : "";
  if (PROJECT_LANE_EXTS.model.has(ext)) return "model";
  if (PROJECT_LANE_EXTS.drawings.has(ext)) return "drawings";
  if (PROJECT_LANE_EXTS.presentation.has(ext)) return "boards";
  if (p.includes("render") || p.includes("export") || p.includes("anim")) return "renders";
  if (p.includes("board") || p.includes("sheet") || p.includes("layout") || p.includes("presentation")) return "boards";
  if (p.includes("brief") || p.includes("reference") || p.includes("site-photo") || p.includes("precedent")) return "references";
  if (p.includes("invoice") || p.includes("contract") || p.includes("meeting") || p.includes("admin")) return "admin";
  if (p.includes("model") || p.includes("site3d")) return "model";
  if (p.includes("plan") || p.includes("section") || p.includes("elevation")) return "drawings";
  return "other";
}

function setProjectFolderPreview(projectId, scanFolderPath, files, vaultRootPathOverride) {
  if (!projectId) return;
  const prev = projectFolderPreviewById[projectId] || {};
  const scan = String(scanFolderPath || "").trim() || null;
  const vaultRoot =
    String(vaultRootPathOverride || prev.vaultRootPath || scan || "").trim() || null;
  projectFolderPreviewById[projectId] = {
    vaultRootPath: vaultRoot,
    folderPath: scan || vaultRoot,
    files: Array.isArray(files) ? files : [],
    updatedAt: Date.now(),
  };
  if (vaultRoot) {
    persistVaultFolderLink(projectId, vaultRoot, pathBasenameOnly(vaultRoot));
  }
}

async function refreshProjectFolderPreview(projectId, folderPathMaybe) {
  if (!projectId || !window.esiDesktopApi?.scanProjectFolder) return null;
  const mapEntry = readVaultFolderMap()[projectId];
  const prev = projectFolderPreviewById[projectId] || {};
  let vaultRoot = "";
  if (folderPathMaybe && String(folderPathMaybe).trim()) {
    vaultRoot = String(folderPathMaybe).trim();
  } else {
    vaultRoot = String(prev.vaultRootPath || mapEntry?.path || prev.folderPath || state.folderPath || "").trim();
  }
  if (!vaultRoot) return null;

  const cfg = await loadOooConfigParsed(vaultRoot).catch(() => ensureCfgBranchRoots({}));
  const ui = getProjectArtifactUi(projectId);
  const fromCfg =
    typeof cfg?.vault?.working_branch === "string" && cfg.vault.working_branch.trim()
      ? cfg.vault.working_branch.trim()
      : null;
  if (fromCfg) ui.workingBranch = fromCfg;
  const branchName =
    typeof ui.workingBranch === "string" && ui.workingBranch.trim() ? ui.workingBranch.trim() : "main";
  const branchRel = branchScanRelFromCfg(cfg, branchName);
  const scanPath = vaultJoinPaths(vaultRoot, branchRel);

  let scan;
  try {
    scan = await window.esiDesktopApi.scanProjectFolder({
      folderPath: scanPath,
      maxFiles: 2500,
    });
  } catch {
    removeVaultFolderLink(projectId);
    projectFolderPreviewById[projectId] = {
      vaultRootPath: null,
      folderPath: null,
      files: [],
      updatedAt: Date.now(),
    };
    applyLinkedFolderForVault(projectId);
    if (centerStage.active === "project" && centerStage.activeProjectId === projectId) {
      renderProjectTab(projectId);
    }
    renderCenterStageTabs();
    return null;
  }
  const files = Array.isArray(scan?.files) ? scan.files : [];
  setProjectFolderPreview(projectId, scanPath, files, vaultRoot);
  applyLinkedFolderForVault(projectId);
  if (centerStage.active === "project" && centerStage.activeProjectId === projectId) {
    renderProjectTab(projectId);
  }
  renderCenterStageTabs();
  return { folderPath: scanPath, files, vaultRootPath: vaultRoot };
}

function syncReadmeEditorShell(projectId) {
  const col = $("contentsMainColumn");
  const shell = $("projectReadmeEditorShell");
  const layout = $("contentsPageLayout");
  const activeId = centerStage.activeProjectId;
  const ui = projectId ? getProjectArtifactUi(projectId) : null;
  const open = Boolean(activeId === projectId && ui?.readmeEditorOpen);
  if (col) col.classList.toggle("is-readme-editor", open);
  if (layout) layout.classList.toggle("is-readme-editor", open);
  if (shell) {
    shell.classList.toggle("hidden", !open);
    shell.hidden = !open;
  }
}

function updateReadmePreviewFromTextarea() {
  const ta = $("readmeEditorTextarea");
  const prev = $("readmeEditorPreview");
  if (!prev) return;
  prev.innerHTML = readmeMarkdownToDocHtml(ta?.value || "");
}

function setReadmeEditorTab(mode) {
  const editTab = $("readmeEditorTabEdit");
  const prevTab = $("readmeEditorTabPreview");
  const paneEdit = $("readmeEditorPaneEdit");
  const panePrev = $("readmeEditorPanePreview");
  const isPrev = mode === "preview";
  editTab?.classList.toggle("is-active", !isPrev);
  prevTab?.classList.toggle("is-active", isPrev);
  editTab?.setAttribute("aria-selected", isPrev ? "false" : "true");
  prevTab?.setAttribute("aria-selected", isPrev ? "true" : "false");
  paneEdit?.classList.toggle("hidden", isPrev);
  panePrev?.classList.toggle("hidden", !isPrev);
  panePrev?.setAttribute("aria-hidden", isPrev ? "false" : "true");
  if (isPrev) updateReadmePreviewFromTextarea();
}

async function commitReadmeEditorForActiveProject() {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const ui = getProjectArtifactUi(pid);
  if (!ui.readmeEditorOpen) return;
  const folderRoot = String(getActiveScanFolderPath(pid) || "").trim();
  const ta = $("readmeEditorTextarea");
  const body = ta?.value ?? "";
  const api = window.esiDesktopApi;
  if (!folderRoot || !api?.writeReadmeInFolder) {
    if (commitStatus) commitStatus.textContent = "Link a folder to save README.";
    return;
  }
  const res = await api.writeReadmeInFolder({
    folderPath: folderRoot,
    relativePath: ui.readmeEditorRelPath || "README.md",
    content: body,
    overwrite: true,
  });
  if (!res?.ok) {
    if (commitStatus) commitStatus.textContent = `Could not save README: ${res?.message || res?.error || "error"}`;
    return;
  }
  ui.readmeEditorOpen = false;
  ui.readmeEditorBaseline = body;
  if (commitStatus) commitStatus.textContent = "README saved — back to vault contents.";
  await refreshProjectFolderPreview(pid).catch(() => null);
  syncReadmeEditorShell(pid);
  renderProjectTab(pid);
}

async function openReadmeEditorForProject(projectId) {
  const ui = getProjectArtifactUi(projectId);
  const rel = "README.md";
  ui.readmeEditorRelPath = rel;
  const folderRoot = String(getActiveScanFolderPath(projectId) || "").trim();
  if (!folderRoot || !window.esiDesktopApi?.readTextFileInFolder) {
    if (commitStatus) {
      commitStatus.textContent = !window.esiDesktopApi?.readTextFileInFolder
        ? "Restart the app to enable README on disk."
        : "Link a folder to add or edit README.";
    }
    return;
  }
  let initial = "";
  const readRes = await window.esiDesktopApi.readTextFileInFolder({ folderPath: folderRoot, relativePath: rel });
  if (readRes?.ok && typeof readRes.content === "string") {
    initial = readRes.content;
  } else {
    const proj = state.projects.find((x) => x.id === projectId);
    initial = `# ${proj?.title || "Vault README"}\n\n## Purpose\nWhat this vault is for and who owns it.\n\n## Lanes & conventions\n- **Model** — Rhino / CAD sources\n- **Drawings** — sheets, details, exports\n- **Boards** — pinups and presentation\n\n## Software\nRhino, AutoCAD, etc.\n\n## Handoff\nHow reviewers should comment and seal work.\n`;
  }
  ui.readmeEditorOpen = true;
  ui.readmeEditorBaseline = initial;
  const ta = $("readmeEditorTextarea");
  const fn = $("readmeEditorFilename");
  if (fn) fn.textContent = rel;
  const bh = $("readmeEditorBranchHint");
  if (bh) {
    const b = getProjectArtifactUi(projectId).workingBranch || "main";
    bh.textContent = `· ${b} · linked folder`;
  }
  if (ta) ta.value = initial;
  setReadmeEditorTab("edit");
  updateReadmePreviewFromTextarea();
  syncReadmeEditorShell(projectId);
  renderProjectTab(projectId);
  if (ta) {
    ta.focus();
    const len = ta.value.length;
    ta.setSelectionRange(len, len);
  }
}

function getVaultWatchLevel(projectId) {
  const p = state.projects.find((x) => x.id === projectId);
  const v = p?.watch_level;
  if (v === "all" || v === "ignore" || v === "custom" || v === "participating") return v;
  return "participating";
}

async function saveVaultWatchLevel(projectId, level, customEvents) {
  if (!state.token) {
    if (commitStatus) commitStatus.textContent = "Sign in to save watch settings.";
    return;
  }
  try {
    const body =
      level === "custom" && customEvents !== undefined
        ? { level, custom_events: customEvents }
        : { level };
    const json = await apiJson(`/api/projects/${projectId}/watch`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const i = state.projects.findIndex((x) => x.id === projectId);
    if (i >= 0) {
      state.projects[i] = {
        ...state.projects[i],
        watch_level: json.level,
        watch_custom_events: Array.isArray(json.custom_events) ? json.custom_events : [],
      };
    }
    renderVaultEngagementToolbar(projectId);
    if (centerStage.activeProjectId === projectId) renderProjectTab(projectId);
    if (commitStatus) commitStatus.textContent = "Watch setting saved.";
  } catch (e) {
    if (commitStatus) commitStatus.textContent = e?.message ?? String(e);
  }
}

function openVaultWatchCustomModal(projectId) {
  const modal = $("vaultWatchCustomModal");
  if (!modal) return;
  modal.dataset.projectId = projectId;
  const p = state.projects.find((x) => x.id === projectId) || null;
  const set = new Set(Array.isArray(p?.watch_custom_events) ? p.watch_custom_events.map(String) : []);
  modal.querySelectorAll('input[type="checkbox"][data-watch-event]').forEach((cb) => {
    const id = cb.getAttribute("data-watch-event");
    if (id) cb.checked = set.has(id);
  });
  modal.classList.remove("hidden");
}

function hideVaultWatchCustomModal() {
  $("vaultWatchCustomModal")?.classList.add("hidden");
}

async function submitVaultWatchCustomModal() {
  const modal = $("vaultWatchCustomModal");
  const projectId = modal?.dataset?.projectId;
  if (!projectId) return;
  const picked = [];
  modal?.querySelectorAll('input[type="checkbox"][data-watch-event]:checked').forEach((cb) => {
    const id = cb.getAttribute("data-watch-event");
    if (id) picked.push(id);
  });
  await saveVaultWatchLevel(projectId, "custom", picked);
  hideVaultWatchCustomModal();
}

let vaultEngOutsideCloseBound = false;
function ensureVaultEngOutsideClose() {
  if (vaultEngOutsideCloseBound) return;
  vaultEngOutsideCloseBound = true;
  document.addEventListener("click", () => {
    document.querySelectorAll(".vault-eng-menu").forEach((el) => el.classList.add("hidden"));
  });
}

function closeVaultEngMenus() {
  document.querySelectorAll(".vault-eng-menu").forEach((el) => el.classList.add("hidden"));
}

/** Normalize POST /api/projects/:id/star bodies (proxies may stringify booleans). */
function parseStarToggleResponse(json) {
  if (!json || typeof json !== "object") return null;
  const raw = json.starred;
  let starred = null;
  if (typeof raw === "boolean") starred = raw;
  else if (raw === true || raw === 1 || raw === "1" || raw === "true") starred = true;
  else if (raw === false || raw === 0 || raw === "0" || raw === "false") starred = false;
  if (starred === null) return null;
  let sc = json.star_count;
  if (typeof sc === "string" && sc.trim() !== "") sc = Number(sc);
  const star_count = typeof sc === "number" && !Number.isNaN(sc) ? sc : null;
  return { starred, star_count };
}

async function desktopToggleVaultStar(projectId) {
  if (!projectId) return;
  if (!state.token) {
    if (commitStatus) commitStatus.textContent = "Sign in to star this vault.";
    return;
  }
  const i = state.projects.findIndex((x) => x.id === projectId);
  const prev = i >= 0 ? state.projects[i] : null;
  const wasStarred = Boolean(prev?.starred_by_me);
  const prevCount = prev ? getProjectEngagementStats(prev).starCount : 0;
  try {
    const json = await apiJson(`/api/projects/${projectId}/star`, { method: "POST" });
    const parsed = parseStarToggleResponse(json);
    if (!parsed) {
      if (commitStatus) commitStatus.textContent = "Could not read star response from server.";
      await refreshProjectList();
      renderCenterStage();
      return;
    }
    const nextStarred = parsed.starred;
    const delta =
      nextStarred && !wasStarred ? 1 : !nextStarred && wasStarred ? -1 : 0;
    let nextCount;
    if (parsed.star_count != null && !Number.isNaN(parsed.star_count)) {
      nextCount = Math.max(0, parsed.star_count);
      if (delta !== 0 && nextCount === prevCount) {
        nextCount = Math.max(0, prevCount + delta);
      }
    } else {
      nextCount = Math.max(0, prevCount + delta);
    }
    if (i >= 0) {
      state.projects[i] = {
        ...state.projects[i],
        star_count: nextCount,
        starred_by_me: nextStarred,
      };
    }
    renderVaultEngagementToolbar(projectId);
    await refreshProjectList();
    const j = state.projects.findIndex((x) => x.id === projectId);
    if (j >= 0) {
      state.projects[j] = {
        ...state.projects[j],
        star_count: nextCount,
        starred_by_me: nextStarred,
      };
    }
    renderVaultEngagementToolbar(projectId);
    renderCenterStage();
    if (commitStatus) commitStatus.textContent = nextStarred ? "Starred." : "Unstarred.";
  } catch (e) {
    if (commitStatus) commitStatus.textContent = e?.message ?? String(e);
  }
}

function openVaultForkModal(parentProjectId) {
  const modal = $("vaultForkModal");
  if (!modal) return;
  modal.dataset.parentProjectId = parentProjectId;
  const p = state.projects.find((x) => x.id === parentProjectId) || null;
  const titleIn = $("vaultForkTitleInput");
  const descIn = $("vaultForkDescInput");
  const ownerEl = $("vaultForkOwnerDisplay");
  const visSel = $("vaultForkVisibilitySelect");
  const branchCb = $("vaultForkBranchOnly");
  if (titleIn) titleIn.value = (p?.slug || p?.title || "fork").replace(/\s+/g, "-").slice(0, 80);
  if (descIn) descIn.value = "";
  if (ownerEl) ownerEl.textContent = state.userDisplayName || state.userEmail || "You";
  if (visSel) visSel.value = "private";
  if (branchCb) branchCb.checked = true;
  modal.classList.remove("hidden");
}

function hideVaultForkModal() {
  $("vaultForkModal")?.classList.add("hidden");
}

async function submitVaultForkModal() {
  const modal = $("vaultForkModal");
  const parentId = modal?.dataset?.parentProjectId;
  if (!parentId) return;
  const titleIn = $("vaultForkTitleInput");
  const descIn = $("vaultForkDescInput");
  const visSel = $("vaultForkVisibilitySelect");
  const title = titleIn?.value?.trim() || "";
  if (title.length < 2) {
    if (commitStatus) commitStatus.textContent = "Enter a vault name (at least 2 characters).";
    return;
  }
  try {
    await apiJson(`/api/projects/${parentId}/fork`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description: descIn?.value?.trim() || undefined,
        visibility: visSel?.value || "private",
      }),
    });
    hideVaultForkModal();
    closeVaultEngMenus();
    if (commitStatus) commitStatus.textContent = "Fork created.";
    await refreshProjectList();
    renderCenterStage();
  } catch (e) {
    if (commitStatus) commitStatus.textContent = e?.message ?? String(e);
  }
}

async function loadVaultForkMenuList(projectId) {
  const body = $("vaultForkListBody");
  if (!body) return;
  if (!state.token) {
    body.innerHTML = `<div class="vault-eng-empty">Sign in to list forks.</div>`;
    return;
  }
  body.innerHTML = `<div class="vault-eng-empty">Loading…</div>`;
  try {
    const res = await apiFetch(`/api/projects/${projectId}/forks`, { method: "GET" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
    const forks = Array.isArray(data?.forks) ? data.forks : [];
    if (!forks.length) {
      body.innerHTML = `<div class="vault-eng-empty">You don&apos;t have any forks of this vault.</div>`;
      return;
    }
    body.innerHTML = forks
      .map(
        (f) =>
          `<button type="button" class="vault-eng-fork-row" data-fork-id="${escapeHtml(String(f.id))}">${escapeHtml(
            f.title || f.id
          )}</button>`
      )
      .join("");
    body.querySelectorAll(".vault-eng-fork-row").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const fid = btn.getAttribute("data-fork-id");
        if (!fid) return;
        closeVaultEngMenus();
        ensureProjectTab(fid);
        setActiveProject(fid);
      });
    });
  } catch (e) {
    body.innerHTML = `<div class="vault-eng-empty">${escapeHtml(e?.message ?? String(e))}</div>`;
  }
}

/** Engagement fields from API (see lib/db/projects + migration project_engagement). */
function getProjectEngagementStats(p) {
  const rawStar = p?.star_count ?? p?.stargazers_count;
  const starCount =
    typeof rawStar === "number" && !Number.isNaN(rawStar)
      ? rawStar
      : typeof rawStar === "string" && rawStar.trim() !== ""
        ? Math.max(0, Number(rawStar)) || 0
        : 0;
  const visitCount =
    typeof p?.public_page_visits === "number"
      ? p.public_page_visits
      : typeof p?.public_page_views === "number"
        ? p.public_page_views
        : 0;
  const forkCount = typeof p?.fork_count === "number" ? p.fork_count : 0;
  return { starCount, visitCount, forkCount };
}

function formatStargazerLine(p) {
  if (Array.isArray(p?.starred_by) && p.starred_by.length) {
    const names = p.starred_by
      .map((x) => (typeof x === "string" ? x : x?.display_name || x?.name || x?.email || ""))
      .filter(Boolean)
      .slice(0, 12);
    if (names.length) return `Starring: ${names.join(", ")}`;
  }
  if (typeof p?.stargazers_preview === "string" && p.stargazers_preview.trim()) return p.stargazers_preview.trim();
  return "";
}

function vaultVisibilityLabel(vis) {
  if (vis === "public") return "Public";
  if (vis === "unlisted") return "Unlisted";
  return "Private";
}

function vaultVisibilityBadgeClass(vis) {
  if (vis === "public") return "vault-vis-badge vault-vis--public";
  if (vis === "unlisted") return "vault-vis-badge vault-vis--unlisted";
  return "vault-vis-badge vault-vis--private";
}

function renderVaultEngagementToolbar(projectId) {
  const mount = $("vaultEngagementToolbar");
  if (!mount) return;
  mount.dataset.projectId = projectId;
  ensureVaultEngOutsideClose();
  const p = state.projects.find((x) => x.id === projectId) || null;
  const s = getProjectEngagementStats(p);
  const watchPref = getVaultWatchLevel(projectId);
  const starred = Boolean(p?.starred_by_me);
  const starLabel = starred ? "Unstar" : "Star";
  const mkCheck = (mode) => (watchPref === mode ? "✓" : "");
  const icoEye = `<svg class="vault-gh-ico" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 2.5C4.36 2.5 1.26 4.84.5 8c.76 3.16 3.86 5.5 7.5 5.5s6.74-2.34 7.5-5.5C14.74 4.84 11.64 2.5 8 2.5zm0 9a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>`;
  const icoBell = `<svg class="vault-gh-ico" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.25a4.25 4.25 0 0 0-4.25 4.06v2.9L2.5 11.5h11l-1.25-3.29V5.31A4.25 4.25 0 0 0 8 1.25zm-1.1 12.5h2.2a1.1 1.1 0 0 1-2.2 0z"/></svg>`;
  const icoBellSlash = `<svg class="vault-gh-ico" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M2.28 1.22 1.22 2.28l12.5 12.5 1.06-1.06-1.1-1.1H14.5l-1.25-3.29V5.31A4.27 4.27 0 0 0 8 1.25c-.73 0-1.42.18-2.03.5l1.45 1.45c.18-.06.37-.1.58-.1a2.75 2.75 0 0 1 2.75 2.71v2.9l.35.92zM3.75 5.31v2.9L2.5 11.5h6.59L3.03 5.44A4.2 4.2 0 0 1 3.75 5.31zM6.9 13.75h2.2a1.1 1.1 0 0 1-2.2 0z"/></svg>`;
  let watchMainIcon = icoEye;
  let watchMainLabel = "Watch";
  let watchMainClass = "";
  if (watchPref === "ignore") {
    watchMainIcon = icoBellSlash;
    watchMainLabel = "Stop ignoring";
    watchMainClass = " vault-gh-split-main--watch-ignore";
  } else if (watchPref === "all") {
    watchMainLabel = "Unwatch";
  } else if (watchPref === "custom") {
    watchMainIcon = icoBell;
    watchMainLabel = "Watching";
  }
  const icoFork = `<svg class="vault-gh-ico" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 3.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zm0 9a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zm7.5-6.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zM5.5 4.2v1.1c.85.35 1.45 1.18 1.45 2.15s-.6 1.8-1.45 2.15v1.1a3.5 3.5 0 0 0 2.95-3.25h1.55a1.5 1.5 0 1 0 0-1h-1.55A3.5 3.5 0 0 0 5.5 4.2z"/></svg>`;
  const icoStar = starred
    ? `<svg class="vault-gh-ico vault-gh-ico--starred" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5l1.85 3.76 4.15.6-3 2.92.71 4.13L8 11.9l-3.71 1.95.71-4.13-3-2.92 4.15-.6L8 1.5z"/></svg>`
    : `<svg class="vault-gh-ico" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M8 1.5l1.85 3.76 4.15.6-3 2.92.71 4.13L8 11.9l-3.71 1.95.71-4.13-3-2.92 4.15-.6L8 1.5z"/></svg>`;
  mount.innerHTML = `
    <div class="vault-engagement-inner">
      <div class="vault-eng-anchor">
        <div class="vault-gh-split" role="group" aria-label="Watch">
          <button type="button" class="vault-gh-split-main${watchMainClass}" id="vaultEngWatchBtn">${watchMainIcon}<span id="vaultEngWatchLabel">${escapeHtml(watchMainLabel)}</span><span class="vault-gh-count" id="vaultEngWatchCount">${escapeHtml(String(s.visitCount))}</span></button>
          <button type="button" class="vault-gh-split-caret" id="vaultEngWatchMenuBtn" aria-label="Watch options">▾</button>
        </div>
        <div id="vaultEngWatchMenu" class="vault-eng-menu hidden" role="menu">
          <button type="button" class="vault-eng-menu-item" data-watch-mode="participating" role="menuitem">
            <span class="vault-eng-check">${mkCheck("participating")}</span>
            <span class="vault-eng-menu-text"><span class="vault-eng-menu-title">Participating and @mentions</span><span class="vault-eng-menu-sub">Only receive notifications from this vault when participating or @mentioned.</span></span>
          </button>
          <button type="button" class="vault-eng-menu-item" data-watch-mode="all" role="menuitem">
            <span class="vault-eng-check">${mkCheck("all")}</span>
            <span class="vault-eng-menu-text"><span class="vault-eng-menu-title">All activity</span><span class="vault-eng-menu-sub">Notified of all notifications on this vault (stored on the server for delivery when notifications ship).</span></span>
          </button>
          <button type="button" class="vault-eng-menu-item" data-watch-mode="ignore" role="menuitem">
            <span class="vault-eng-check">${mkCheck("ignore")}</span>
            <span class="vault-eng-menu-text"><span class="vault-eng-menu-title">Ignore</span><span class="vault-eng-menu-sub">Never be notified.</span></span>
          </button>
          <button type="button" class="vault-eng-menu-item vault-eng-menu-item--custom" data-watch-mode="custom" role="menuitem">
            <span class="vault-eng-check">${mkCheck("custom")}</span>
            <span class="vault-eng-menu-text"><span class="vault-eng-menu-title">Custom</span><span class="vault-eng-menu-sub">Select events you want to be notified of in addition to participating and @mentions.</span></span>
            <span class="vault-eng-chevron" aria-hidden="true">›</span>
          </button>
          <div class="vault-eng-menu-divider"></div>
          <button type="button" class="vault-eng-menu-footer-btn" id="vaultEngWatchConfigureBtn" role="menuitem">Select events to notify…</button>
          <p class="vault-eng-menu-foot">The number on the button counts <strong>public</strong> vault page opens (web). Watch level is saved to your account.</p>
        </div>
      </div>
      <div class="vault-eng-anchor">
        <div class="vault-gh-split" role="group" aria-label="Fork">
          <button type="button" class="vault-gh-split-main" id="vaultEngForkBtn">${icoFork}<span>Fork</span><span class="vault-gh-count" id="vaultEngForkCount">${escapeHtml(String(s.forkCount))}</span></button>
          <button type="button" class="vault-gh-split-caret" id="vaultEngForkMenuBtn" aria-label="Fork options">▾</button>
        </div>
        <div id="vaultEngForkMenu" class="vault-eng-menu vault-eng-menu--fork hidden" role="menu">
          <div class="vault-eng-menu-header">
            <span>Existing forks</span>
            <button type="button" class="vault-eng-menu-close" id="vaultEngForkMenuClose" aria-label="Close">×</button>
          </div>
          <div id="vaultForkListBody" class="vault-eng-fork-list"></div>
          <div class="vault-eng-menu-divider"></div>
          <button type="button" class="vault-eng-menu-footer-btn" id="vaultEngForkCreateBtn" role="menuitem"><span class="vault-eng-plus">+</span> Create a new fork</button>
        </div>
      </div>
      <div class="vault-eng-anchor">
        <div class="vault-gh-split" role="group" aria-label="Star">
          <button type="button" class="vault-gh-split-main${starred ? " vault-gh-split-main--starred" : ""}" id="vaultEngStarBtn">${icoStar}<span id="vaultEngStarLabel">${escapeHtml(starLabel)}</span><span class="vault-gh-count" id="vaultEngStarCount">${escapeHtml(String(s.starCount))}</span></button>
          <button type="button" class="vault-gh-split-caret" id="vaultEngStarMenuBtn" aria-label="Star options">▾</button>
        </div>
        <div id="vaultEngStarMenu" class="vault-eng-menu hidden" role="menu">
          <button type="button" class="vault-eng-menu-item" id="vaultEngStarMenuToggle" role="menuitem">${escapeHtml(starred ? "Unstar this vault" : "Star this vault")}</button>
          <p class="vault-eng-menu-foot">Total stars update from the server when you and others star this vault.</p>
        </div>
      </div>
    </div>`;

  const toggleWatchMenu = (ev) => {
    ev.stopPropagation();
    const m = $("vaultEngWatchMenu");
    const wasHidden = m?.classList.contains("hidden");
    closeVaultEngMenus();
    if (m && wasHidden) m.classList.remove("hidden");
  };
  const toggleForkMenu = (ev) => {
    ev.stopPropagation();
    const m = $("vaultEngForkMenu");
    const wasHidden = m?.classList.contains("hidden");
    closeVaultEngMenus();
    if (m && wasHidden) {
      m.classList.remove("hidden");
      void loadVaultForkMenuList(projectId);
    }
  };
  $("vaultEngWatchBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (watchPref === "ignore") {
      void saveVaultWatchLevel(projectId, "participating");
      return;
    }
    toggleWatchMenu(ev);
  });
  $("vaultEngWatchMenuBtn")?.addEventListener("click", toggleWatchMenu);
  $("vaultEngForkBtn")?.addEventListener("click", toggleForkMenu);
  $("vaultEngForkMenuBtn")?.addEventListener("click", toggleForkMenu);
  $("vaultEngForkMenuClose")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    closeVaultEngMenus();
  });
  $("vaultEngForkCreateBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    closeVaultEngMenus();
    openVaultForkModal(projectId);
  });
  $("vaultEngWatchMenu")?.querySelectorAll("[data-watch-mode]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const mode = btn.getAttribute("data-watch-mode");
      if (mode === "participating" || mode === "all" || mode === "ignore" || mode === "custom") {
        closeVaultEngMenus();
        void saveVaultWatchLevel(projectId, mode);
      }
    });
  });
  $("vaultEngWatchConfigureBtn")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    closeVaultEngMenus();
    openVaultWatchCustomModal(projectId);
  });
  mount.querySelectorAll(".vault-eng-menu").forEach((menu) => {
    menu.addEventListener("click", (ev) => ev.stopPropagation());
  });
}

function renderProjectTab(projectId) {
  if (!elViewProject) return;
  const p = state.projects.find((x) => x.id === projectId) || null;
  const title = p?.title || "Vault";
  const meta = p
    ? `${p.id}${p.slug ? ` · ${p.slug}` : ""}${typeof p.state_count === "number" ? ` · ${p.state_count} states` : ""}`
    : projectId;
  const headingText = $("projectTabHeadingText");
  const headingVis = $("projectVaultVisBadge");
  const metaEl = $("projectTabMeta");
  const addr = $("projectTabAddr");
  const folderMeta = $("projectTabFolderMeta");
  const readmeCard = $("projectTabReadmeCard");
  const folderList = $("projectTabFolderList");
  const folderEmpty = $("projectTabFolderEmpty");
  const mapPane = $("projectTabMapPane");
  const drawingsPane = $("projectTabDrawingsPane");
  const contentPane = $("projectTabContentPane");
  const splitStage = $("projectTabSplitStage");
  const metaPanel = $("projectTabMetaPanel");
  const tabMapBtn = $("projectTabNavMap");
  const tabDrawBtn = $("projectTabNavDrawings");
  const tabContentBtn = $("projectTabNavContent");
  const splitBtn = $("projectTabSplitMapContent");
  if (headingText) headingText.textContent = title;
  if (headingVis) {
    headingVis.textContent = vaultVisibilityLabel(p?.visibility);
    headingVis.className = vaultVisibilityBadgeClass(p?.visibility);
    headingVis.hidden = false;
  }
  if (metaEl) metaEl.textContent = meta;
  if (addr) addr.textContent = ""; // filled async
  const artifactUi = getProjectArtifactUi(projectId);
  const shellPage = resolveVaultShellPage(projectId);
  artifactUi.shellPage = shellPage;
  const setupSection = $("projectTabSetupSection");
  const contentsSection = $("projectTabContentsSection");
  const shellEl = $("projectTabShell");
  if (setupSection) setupSection.classList.toggle("hidden", shellPage !== "setup");
  if (contentsSection) contentsSection.classList.toggle("hidden", shellPage !== "contents");
  if (splitStage) splitStage.classList.add("hidden");
  if (mapPane) mapPane.classList.toggle("hidden", artifactUi.tab !== "map");
  if (drawingsPane) drawingsPane.classList.toggle("hidden", artifactUi.tab !== "drawings");
  if (contentPane) contentPane.classList.toggle("hidden", artifactUi.tab !== "content");
  tabMapBtn?.classList.toggle("is-active", artifactUi.tab === "map");
  tabDrawBtn?.classList.toggle("is-active", artifactUi.tab === "drawings");
  tabContentBtn?.classList.toggle("is-active", artifactUi.tab === "content");
  if (splitBtn) {
    splitBtn.classList.remove("is-active");
    splitBtn.setAttribute("aria-pressed", "false");
  }
  const preview = projectFolderPreviewById[projectId] || null;
  const mapEntry = readVaultFolderMap()[projectId];
  const linkedPath = preview?.vaultRootPath || mapEntry?.path || preview?.folderPath || "";
  const renderUsageBlock = (items) => {
    if (!Array.isArray(items) || !items.length) {
      return `<ul class="contents-meta-list"><li>No data yet</li></ul>`;
    }
    const colorForItem = (x, i) => {
      const k = x.laneKey;
      if (k && VAULT_LANE_COLOR[k]) return VAULT_LANE_COLOR[k];
      return colorUsageAtIndex(i);
    };
    const total = items.reduce((n, x) => n + (x.count || 0), 0) || 1;
    const segments = items
      .map((x, i) => {
        const pct = ((x.count || 0) / total) * 100;
        const col = colorForItem(x, i);
        return `<span class="contents-usage-segment" style="width:${pct.toFixed(2)}%;background-color:${col}"></span>`;
      })
      .join("");
    const legend = items
      .map((x, i) => {
        const pct = Math.round(((x.count || 0) / total) * 1000) / 10;
        const col = colorForItem(x, i);
        return `<li><span class="contents-legend-dot" style="background-color:${col}"></span>${escapeHtml(
          x.name
        )} ${escapeHtml(String(pct))}%</li>`;
      })
      .join("");
    return `<div class="contents-usage-bar">${segments}</div><ul class="contents-legend contents-legend--stacked">${legend}</ul>`;
  };
  const computeFileTypeUsage = (paths) => {
    const extCounts = Object.create(null);
    for (const raw of paths || []) {
      const rel = String(raw || "");
      const m = rel.toLowerCase().match(/\.([a-z0-9]+)$/i);
      const ext = m ? m[1].toLowerCase() : "";
      const name = ext ? `.${ext}` : "No extension";
      extCounts[name] = (extCounts[name] || 0) + 1;
    }
    return Object.entries(extCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  };
  const computeLanguageAndSoftwareUsage = (paths) => {
    const extLang = {
      js: "JavaScript", mjs: "JavaScript", cjs: "JavaScript", jsx: "JavaScript",
      ts: "TypeScript", tsx: "TypeScript",
      py: "Python", java: "Java", cs: "C#", go: "Go", rs: "Rust", rb: "Ruby", php: "PHP",
      cpp: "C/C++", c: "C/C++", h: "C/C++", hpp: "C/C++", cc: "C/C++",
      swift: "Swift", kt: "Kotlin", kts: "Kotlin",
      html: "HTML", css: "CSS", scss: "CSS", sass: "CSS",
      json: "JSON", yml: "YAML", yaml: "YAML", xml: "XML", sql: "SQL", md: "Markdown",
    };
    const extSoftware = {
      "3dm": "Rhino", gh: "Grasshopper",
      dwg: "AutoCAD", dxf: "AutoCAD",
      skp: "SketchUp", rvt: "Revit", rfa: "Revit", ifc: "IFC / BIM",
      blend: "Blender", max: "3ds Max",
      ai: "Illustrator", psd: "Photoshop", indd: "InDesign",
      fbx: "CAD Exchange", obj: "CAD Exchange", stl: "CAD Exchange", stp: "CAD Exchange", step: "CAD Exchange",
      sldprt: "SolidWorks", sldasm: "SolidWorks", ipt: "Inventor", iam: "Inventor",
    };
    const langCounts = Object.create(null);
    const softCounts = Object.create(null);
    for (const raw of paths || []) {
      const rel = String(raw || "");
      const m = rel.toLowerCase().match(/\.([a-z0-9]+)$/i);
      const ext = m ? m[1] : "";
      const lang = extLang[ext];
      const soft = extSoftware[ext];
      if (lang) langCounts[lang] = (langCounts[lang] || 0) + 1;
      if (soft) softCounts[soft] = (softCounts[soft] || 0) + 1;
    }
    const toTop = (obj, n = 6) =>
      Object.entries(obj)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, n);
    return {
      languages: toTop(langCounts, 6),
      software: toTop(softCounts, 6),
      fileTypes: computeFileTypeUsage(paths),
    };
  };
  const computeLaneMixFromGrouped = (grouped) => {
    const laneOrder = [
      { key: "model", label: VAULT_LANE_LABEL.model },
      { key: "drawings", label: VAULT_LANE_LABEL.drawings },
      { key: "boards", label: VAULT_LANE_LABEL.boards },
      { key: "renders", label: VAULT_LANE_LABEL.renders },
      { key: "references", label: VAULT_LANE_LABEL.references },
      { key: "admin", label: VAULT_LANE_LABEL.admin },
      { key: "other", label: VAULT_LANE_LABEL.other },
    ];
    const items = laneOrder.map(({ key, label }) => ({
      name: label,
      laneKey: key,
      count: Array.isArray(grouped?.[key]) ? grouped[key].length : 0,
    }));
    const total = items.reduce((n, x) => n + x.count, 0);
    if (!total) return [];
    return items.filter((x) => x.count > 0).sort((a, b) => b.count - a.count);
  };
  const countPresentationAssets = (paths) =>
    (paths || []).filter((p) => /\.(pdf|png|jpe?g|tiff?|webp)$/i.test(String(p || ""))).length;
  const renderReadmeCard = (paths) => {
    if (!readmeCard) return;
    if (artifactUi.readmeEditorOpen) return;
    const readmePath = Array.isArray(paths)
      ? paths.find((x) =>
          /(^|\/)readme(\.[a-z0-9]+)?$/i.test(String(x || "").replace(/\\/g, "/").trim())
        )
      : null;
    const folderRoot = String(getActiveScanFolderPath(projectId) || "").trim();
    const readmeMarkdownTemplate = () =>
      `# ${title || "Vault README"}\n\n## Purpose\nWhat this vault is for and who owns it.\n\n## Lanes & conventions\n- **Model** — Rhino / CAD sources\n- **Drawings** — sheets, details, exports\n- **Boards** — pinups and presentation\n\n## Software\nRhino, AutoCAD, etc. (match what you use in-folder)\n\n## Handoff\nHow reviewers should comment and seal work.\n`;
    const iconDoc = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>`;
    const readmeHeaderBlock = (subLine) => `
          <div class="readme-panel-header readme-panel-header--brand" aria-hidden="false">
            <div class="readme-panel-icon" aria-hidden="true">${iconDoc}</div>
            <div>
              <p class="readme-panel-kicker">Documentation</p>
              <h3 class="readme-panel-title">README</h3>
              <p class="readme-panel-sub">${subLine}</p>
            </div>
          </div>`;
    if (readmePath) {
      const subFound = escapeHtml(
        `README found in your linked folder — documentation preview below.`
      );
      readmeCard.innerHTML = `
        <div class="readme-panel readme-panel--found" role="region" aria-label="README documentation">
          ${readmeHeaderBlock(subFound)}
          <div class="readme-doc-toolbar">
            <span class="readme-doc-path-label" title="${escapeHtml(readmePath)}">${escapeHtml(readmePath)}</span>
            <div class="readme-doc-toolbar-actions">
              <button type="button" class="btn-ghost btn-ghost--compact" id="projectReadmeCopyPath">Copy path</button>
              ${
                folderRoot
                  ? `<button type="button" class="btn-primary" id="projectReadmeEditBtn">Edit README</button>`
                  : ""
              }
            </div>
          </div>
          <div class="readme-doc-body readme-doc-body--vault" id="readmeDocBody">
            <div class="readme-doc-loading" id="readmeDocLoading">Loading README…</div>
          </div>
        </div>`;
      $("projectReadmeCopyPath")?.addEventListener("click", () => {
        void navigator.clipboard.writeText(readmePath).then(() => {
          if (commitStatus) commitStatus.textContent = "README path copied.";
        });
      });
      $("projectReadmeEditBtn")?.addEventListener("click", () => {
        void openReadmeEditorForProject(projectId);
      });
      void (async () => {
        const bodyEl = $("readmeDocBody");
        const loadEl = $("readmeDocLoading");
        if (!bodyEl) return;
        if (!folderRoot || !window.esiDesktopApi?.readTextFileInFolder) {
          if (loadEl) loadEl.remove();
          bodyEl.innerHTML = `<p class="readme-md-p readme-md-muted">${escapeHtml(
            "Link a folder to load README text from disk."
          )}</p>`;
          return;
        }
        const res = await window.esiDesktopApi.readTextFileInFolder({
          folderPath: folderRoot,
          relativePath: readmePath.replace(/\\/g, "/"),
        });
        if (loadEl) loadEl.remove();
        if (res?.ok && typeof res.content === "string") {
          bodyEl.innerHTML = readmeMarkdownToDocHtml(res.content);
        } else {
          bodyEl.innerHTML = `<p class="readme-md-p readme-md-muted">Could not read README from disk. Try Refresh.</p>`;
        }
      })();
      return;
    }
    const subEmpty = escapeHtml("No README file detected in the linked folder yet.");
    readmeCard.innerHTML = `
      <div class="readme-panel" role="region" aria-label="README">
        ${readmeHeaderBlock(subEmpty)}
        <p class="readme-panel-message">Add a short document so collaborators understand lanes, tools, and how to hand off work.</p>
        <ol class="readme-panel-steps">
          <li>${
            folderRoot
              ? `Open <strong>Add README</strong> to write in the editor (like GitHub), then <strong>Commit changes</strong> to save and return here. Or copy the starter to the clipboard.`
              : `Copy the Markdown starter, then save as <kbd>README.md</kbd> next to your files. Link a folder in Setup to use the editor on disk.`
          }</li>
          <li>If you change files outside the app, press <strong>Refresh</strong> in the vault map toolbar.</li>
        </ol>
        <div class="readme-panel-cta">
          <button type="button" class="btn-primary" id="projectReadmeCreateBtn">Copy Markdown starter</button>
          ${
            folderRoot
              ? `<button type="button" class="btn-secondary" id="projectReadmeWriteBtn" title="Open README editor">Add README</button>`
              : ""
          }
        </div>
        <p class="readme-panel-foot">${
          folderRoot
            ? "Keep it brief: purpose, conventions, and who to ask."
            : "Link a folder in Setup to create README.md on disk from here."
        }</p>
      </div>`;
    $("projectReadmeCreateBtn")?.addEventListener("click", () => {
      const tpl = readmeMarkdownTemplate();
      void navigator.clipboard.writeText(tpl).then(() => {
        if (commitStatus) commitStatus.textContent = "Starter copied — paste as README.md or use Add README.";
      });
    });
    $("projectReadmeWriteBtn")?.addEventListener("click", () => {
      void openReadmeEditorForProject(projectId);
    });
  };
  const renderVaultMetaPanel = (grouped, totalFiles, webUrl, allPaths) => {
    if (!metaPanel) return;
    const usage = computeLanguageAndSoftwareUsage(allPaths || []);
    const laneMix = computeLaneMixFromGrouped(grouped || {});
    const presCount = countPresentationAssets(allPaths || []);
    const releases = typeof p?.state_count === "number" ? p.state_count : 0;
    const deployments = Array.isArray(state.pushHistory) ? state.pushHistory.length : 0;
    const contributorLabel = state.userDisplayName || state.userEmail || "Local designer";
    const aboutHref = webUrl || "";
    const aboutText = aboutHref ? aboutHref.replace(/^https?:\/\//, "") : "Not published yet";
    const eng = getProjectEngagementStats(p);
    const starLine = `${eng.starCount} star${eng.starCount === 1 ? "" : "s"}`;
    const watchLine = `${eng.visitCount} public page ${eng.visitCount === 1 ? "visit" : "visits"} (watch count)`;
    const forkLine = `${eng.forkCount} fork${eng.forkCount === 1 ? "" : "s"}`;
    const stargazerHint = formatStargazerLine(p);
    const linkedLabel = linkedPath ? pathBasenameOnly(linkedPath) || linkedPath : "No folder linked";
    const packageLine = desktopOooModuleEnabled("OOO-MAP-1")
      ? "OOO-MAP-1 enabled"
      : "No package module enabled";
    const vis = vaultVisibilityLabel(p?.visibility);
    const visClass = vaultVisibilityBadgeClass(p?.visibility);
    metaPanel.innerHTML = `
      <section class="contents-meta-section">
        <div class="contents-meta-section-head">
          <h4 class="contents-meta-title">About</h4>
          <button type="button" class="contents-meta-gear" id="projectMetaAboutGear" title="Open vault on web">⚙</button>
        </div>
        <p class="contents-meta-lead">Engagement mirrors GitHub: watch = traffic to your public page, fork = copies of this vault, star = saved by you and others.</p>
        <ul class="contents-meta-list">
          <li class="contents-meta-stat"><span class="contents-meta-stat-ico" aria-hidden="true">◎</span><span><strong>Visibility:</strong> <span class="${escapeHtml(visClass)}">${escapeHtml(vis)}</span></span></li>
          <li><strong>Vault:</strong> ${escapeHtml(p?.title || "Vault")}</li>
          <li><strong>ID:</strong> <code>${escapeHtml(projectId)}</code></li>
          <li><strong>Linked folder:</strong> ${escapeHtml(linkedLabel)}</li>
          <li class="contents-meta-stat"><span class="contents-meta-stat-ico" aria-hidden="true">🔗</span><span><strong>Web:</strong> <a class="contents-meta-link" id="projectMetaAboutLink" href="${escapeHtml(
            aboutHref || "#"
          )}" title="${escapeHtml(aboutHref || "Open vault on web")}">${escapeHtml(aboutText)}</a></span></li>
          <li class="contents-meta-stat"><span class="contents-meta-stat-ico" aria-hidden="true">〰</span><span><a class="contents-meta-link" id="projectMetaActivityLink" href="${escapeHtml(aboutHref || "#")}" title="Opens the vault on the web">${aboutHref ? "Activity" : "Activity (sign in on web)"}</a></span></li>
          <li class="contents-meta-stat"><span class="contents-meta-stat-ico" aria-hidden="true">☆</span><span>${escapeHtml(starLine)}${stargazerHint ? ` — ${escapeHtml(stargazerHint)}` : ""}</span></li>
          <li class="contents-meta-stat"><span class="contents-meta-stat-ico" aria-hidden="true">◉</span><span>${escapeHtml(watchLine)}</span></li>
          <li class="contents-meta-stat"><span class="contents-meta-stat-ico" aria-hidden="true">⎇</span><span>${escapeHtml(forkLine)}</span></li>
          <li><strong>Sheets &amp; images:</strong> ${escapeHtml(String(presCount))} files (PDF, PNG, JPEG, WebP, TIFF)</li>
        </ul>
      </section>
      <section class="contents-meta-section">
        <h4 class="contents-meta-title">Releases</h4>
        <ul class="contents-meta-list">
          <li>${escapeHtml(String(releases))} Chronicle states</li>
        </ul>
      </section>
      <section class="contents-meta-section">
        <h4 class="contents-meta-title">Deployments</h4>
        <ul class="contents-meta-list">
          <li>${escapeHtml(String(deployments))} local push events</li>
        </ul>
      </section>
      <section class="contents-meta-section">
        <h4 class="contents-meta-title">Packages</h4>
        <ul class="contents-meta-list">
          <li>${escapeHtml(packageLine)}</li>
        </ul>
      </section>
      <section class="contents-meta-section">
        <h4 class="contents-meta-title">Contributors</h4>
        <ul class="contents-meta-list">
          <li>${escapeHtml(contributorLabel)}</li>
        </ul>
      </section>
      <section class="contents-meta-section">
        <h4 class="contents-meta-title">Vault lane mix</h4>
        <p class="cp-hint" style="margin:0 0 8px;font-size:11px">How files distribute across OOO lanes (scan sample).</p>
        ${renderUsageBlock(laneMix)}
      </section>
      <section class="contents-meta-section">
        <h4 class="contents-meta-title">Languages</h4>
        ${renderUsageBlock(usage.languages)}
      </section>
      <section class="contents-meta-section">
        <h4 class="contents-meta-title">Software</h4>
        ${renderUsageBlock(usage.software)}
      </section>
      <section class="contents-meta-section">
        <h4 class="contents-meta-title">File types</h4>
        <p class="cp-hint" style="margin:0 0 8px;font-size:11px">By extension — useful for exchange packages and build targets.</p>
        ${renderUsageBlock(usage.fileTypes)}
        <ul class="contents-meta-list" style="margin-top:8px">
          <li><strong>Total:</strong> ${escapeHtml(String(totalFiles || 0))} files scanned</li>
        </ul>
      </section>
    `;
    $("projectMetaAboutGear")?.addEventListener("click", () => {
      void openProjectOnWeb(`/projects/${projectId}`);
    });
    $("projectMetaAboutLink")?.addEventListener("click", (ev) => {
      if (!aboutHref) {
        ev.preventDefault();
        void openProjectOnWeb(`/projects/${projectId}`);
      }
    });
    const act = $("projectMetaActivityLink");
    if (act) {
      act.addEventListener("click", (ev) => {
        if (!aboutHref) {
          ev.preventDefault();
          void openProjectOnWeb(`/projects/${projectId}`);
        }
      });
    }
  };
  if (folderMeta) {
    const br = artifactUi.workingBranch || "main";
    folderMeta.textContent = linkedPath
      ? `Linked on this device (saved): ${linkedPath} · Branch: ${br}`
      : "Bind a folder once—this app remembers the path for this vault until you change it.";
  }
  if (folderList && folderEmpty) {
    syncVaultRepoChromePanel(projectId);
    const files = Array.isArray(preview?.files) ? preview.files : [];
    if (!files.length) {
      folderList.style.display = "none";
      folderList.innerHTML = "";
      folderEmpty.style.display = "block";
      const mapStats = $("projectMapStats");
      if (mapStats) mapStats.textContent = "0 files · 100%";
      folderEmpty.textContent = linkedPath
        ? "Linked folder is empty or still scanning—try Refresh."
        : "No vault contents yet. Use Folder setup to bind or import a folder.";
      const inspector = $("projectTabInspector");
      if (inspector) inspector.innerHTML = renderVaultInspectorHtml(projectId, {}, null);
      const drawingsList = $("projectDrawingsList");
      const drawingsMain = $("projectDrawingsPrimary");
      const drawingsAlt = $("projectDrawingsSecondary");
      if (drawingsList) drawingsList.innerHTML = `<div class="vault-related-empty">No drawing artifacts yet.</div>`;
      if (drawingsMain) drawingsMain.innerHTML = `<div class="vault-inspector-empty">Import/link drawings to inspect artifacts here.</div>`;
      if (drawingsAlt) drawingsAlt.innerHTML = "";
      const contentList = $("projectContentList");
      const contentMain = $("projectContentPrimary");
      const contentAlt = $("projectContentSecondary");
      if (contentList) contentList.innerHTML = `<div class="vault-related-empty">No folder items yet.</div>`;
      if (contentMain) contentMain.innerHTML = `<div class="vault-inspector-empty">Select a folder or file from Vault map to inspect content.</div>`;
      if (contentAlt) contentAlt.innerHTML = "";
      renderVaultMetaPanel({}, 0, "", []);
      renderReadmeCard([]);
    } else {
      folderEmpty.style.display = "none";
      folderList.style.display = "block";
      const grouped = {
        model: [],
        drawings: [],
        boards: [],
        renders: [],
        references: [],
        admin: [],
        other: [],
      };
      for (const f of files.slice(0, 400)) {
        const rel = f.relative_path || f.filename || "";
        grouped[laneForPreviewPath(rel)].push(rel);
      }
      const mapView = getVaultMapView(projectId);
      const activeSel = vaultSelectionByProjectId[projectId] || Object.values(grouped).flat()[0] || null;
      vaultSelectionByProjectId[projectId] = activeSel;
      const zoomPct = Math.round(normalizeMapZoom(mapView.zoom) * 100);
      const mapStats = $("projectMapStats");
      const q = String(mapView.searchQuery || "").trim();
      if (mapStats) {
        mapStats.textContent = q
          ? `Showing matches · ${zoomPct}% (scan cap 400 files)`
          : `${files.length} files · ${zoomPct}%`;
      }
      const laneSel = $("projectMapLaneFilter");
      if (laneSel) laneSel.value = mapView.laneFilter || "all";
      const searchEl = $("projectMapSearch");
      if (searchEl) searchEl.value = mapView.searchQuery || "";
      folderList.innerHTML = renderVaultLaneMapHtml(grouped, projectId);
      if (!folderList.innerHTML.trim() && files.length) {
        folderList.innerHTML = `<div class="vault-map-no-match">No files match this search or lane filter. Clear the search box or choose <strong>All lanes</strong>.</div>`;
      }
      const inspector = $("projectTabInspector");
      if (inspector) inspector.innerHTML = renderVaultInspectorHtml(projectId, grouped, activeSel);

      const drawingPaths = [...grouped.drawings, ...grouped.boards];
      if (!artifactUi.selectedDrawing || !drawingPaths.includes(artifactUi.selectedDrawing)) {
        artifactUi.selectedDrawing = drawingPaths[0] || null;
      }
      const drawingsList = $("projectDrawingsList");
      if (drawingsList) {
        drawingsList.innerHTML = drawingPaths.length
          ? drawingPaths
              .map((p) => {
                const active = artifactUi.selectedDrawing === p ? " is-active" : "";
                return `<button type="button" class="artifact-drawing-item${active}" data-drawing-path="${escapeHtml(p)}">${escapeHtml(
                  p
                )}</button>`;
              })
              .join("")
          : `<div class="vault-related-empty">No drawing artifacts detected in Drawings/Boards lanes.</div>`;
      }
      const renderDrawingCard = (path, titleText) => {
        if (!path) return `<div class="vault-inspector-empty">Select a drawing to inspect.</div>`;
        const lane = laneForPreviewPath(path);
        const related = buildRelatedPaths(Object.values(grouped).flat(), path, lane);
        return [
          `<div class="vault-inspector-card">`,
          `<div class="vault-inspector-kicker">${escapeHtml(titleText)} · ${escapeHtml(VAULT_LANE_LABEL[lane] || "Other")}</div>`,
          `<div class="vault-inspector-title">${escapeHtml(path.split("/").pop() || path)}</div>`,
          `<div class="vault-inspector-path">${escapeHtml(path)}</div>`,
          `<div class="vault-inspector-section"><div class="vault-inspector-section-title">Connected artifacts</div>`,
          related.length
            ? `<ul class="vault-related-list">${related
                .map((r) => `<li><button type="button" class="vault-related-btn" data-related-path="${escapeHtml(r)}">${escapeHtml(r)}</button></li>`)
                .join("")}</ul>`
            : `<div class="vault-related-empty">No related artifacts yet.</div>`,
          `</div></div>`,
        ].join("");
      };
      const drawingsMain = $("projectDrawingsPrimary");
      const drawingsAlt = $("projectDrawingsSecondary");
      if (drawingsMain) drawingsMain.innerHTML = renderDrawingCard(artifactUi.selectedDrawing, "Primary");
      const splitBtn = $("projectDrawingsSplitBtn");
      if (splitBtn) splitBtn.textContent = artifactUi.split ? "Single view" : "Two split screens";
      if (drawingsPane) drawingsPane.classList.toggle("is-split", Boolean(artifactUi.split));
      if (drawingsAlt) {
        drawingsAlt.classList.toggle("hidden", !artifactUi.split);
        if (!artifactUi.split) {
          drawingsAlt.innerHTML = "";
        } else {
          const rel = artifactUi.selectedDrawing
            ? buildRelatedPaths(Object.values(grouped).flat(), artifactUi.selectedDrawing, laneForPreviewPath(artifactUi.selectedDrawing))[0] || null
            : null;
          drawingsAlt.innerHTML = renderDrawingCard(rel, "Secondary");
        }
      }

      const allPaths = Object.values(grouped)
        .flat()
        .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
      if (!vaultSelectionByProjectId[projectId] || !allPaths.includes(vaultSelectionByProjectId[projectId])) {
        vaultSelectionByProjectId[projectId] = allPaths[0] || null;
      }
      const contentSelected = vaultSelectionByProjectId[projectId] || null;
      const renderContentCard = (path, titleText) => {
        if (!path) return `<div class="vault-inspector-empty">Select a folder or file to inspect.</div>`;
        const lane = laneForPreviewPath(path);
        const related = buildRelatedPaths(allPaths, path, lane);
        const isFile = /\.[a-z0-9]+$/i.test(path);
        return [
          `<div class="vault-inspector-card">`,
          `<div class="vault-inspector-kicker">${escapeHtml(titleText)} · ${escapeHtml(VAULT_LANE_LABEL[lane] || "Other")}</div>`,
          `<div class="vault-inspector-title">${escapeHtml(path.split("/").pop() || path)}</div>`,
          `<div class="vault-inspector-path">${escapeHtml(path)}</div>`,
          `<div class="vault-inspector-meta"><span>${escapeHtml(isFile ? "Type: file" : "Type: folder")}</span><span>Vault: ${escapeHtml(projectId)}</span></div>`,
          `<div class="vault-inspector-section"><div class="vault-inspector-section-title">Connected artifacts</div>`,
          related.length
            ? `<ul class="vault-related-list">${related
                .map((r) => `<li><button type="button" class="vault-related-btn" data-related-path="${escapeHtml(r)}">${escapeHtml(r)}</button></li>`)
                .join("")}</ul>`
            : `<div class="vault-related-empty">No related artifacts yet.</div>`,
          `</div></div>`,
        ].join("");
      };
      const contentList = $("projectContentList");
      if (contentList) {
        contentList.innerHTML = allPaths.length
          ? allPaths
              .map((p) => {
                const active = contentSelected === p ? " is-active" : "";
                return `<button type="button" class="artifact-drawing-item${active}" data-content-path="${escapeHtml(p)}">${escapeHtml(p)}</button>`;
              })
              .join("")
          : `<div class="vault-related-empty">No folder items detected.</div>`;
      }
      const contentMain = $("projectContentPrimary");
      const contentAlt = $("projectContentSecondary");
      if (contentMain) contentMain.innerHTML = renderContentCard(contentSelected, "Primary");
      const contentSplitBtn = $("projectContentSplitBtn");
      if (contentSplitBtn) contentSplitBtn.textContent = artifactUi.contentSplit ? "Single view" : "Two split screens";
      if (contentPane) contentPane.classList.toggle("is-split", Boolean(artifactUi.contentSplit));
      if (contentAlt) {
        contentAlt.classList.toggle("hidden", !artifactUi.contentSplit);
        if (!artifactUi.contentSplit) {
          contentAlt.innerHTML = "";
        } else {
          const rel = contentSelected
            ? buildRelatedPaths(allPaths, contentSelected, laneForPreviewPath(contentSelected))[0] || null
            : null;
          contentAlt.innerHTML = renderContentCard(rel, "Secondary");
        }
      }
      const flatPaths = Object.values(grouped).flat();
      const allScanPaths = files
        .map((f) => String(f?.relative_path || f?.filename || "").replace(/\\/g, "/"))
        .filter(Boolean);
      renderVaultMetaPanel(grouped, files.length, "", flatPaths);
      renderReadmeCard(allScanPaths.length ? allScanPaths : flatPaths);
    }
  }
  void (async () => {
    const base = await getWebBase().catch(() => "");
    const clean = String(base || "").replace(/\/+$/, "");
    const url = clean ? `${clean}/projects/${projectId}` : "";
    if (addr) addr.textContent = url || projectId;
    const about = $("projectMetaAboutLink");
    if (about && url) {
      about.textContent = url.replace(/^https?:\/\//, "");
      about.setAttribute("href", url);
      about.setAttribute("title", url);
    }
    const act = $("projectMetaActivityLink");
    if (act && url) {
      act.setAttribute("href", url);
      act.textContent = "Activity";
    }
  })();
  renderVaultEngagementToolbar(projectId);
  syncReadmeEditorShell(projectId);
}

function rerenderActiveProjectMap() {
  if (!centerStage.activeProjectId) return;
  renderCenterStage();
}

function adjustActiveProjectMapZoom(delta) {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const view = getVaultMapView(pid);
  view.zoom = normalizeMapZoom((view.zoom || 1) + delta);
  rerenderActiveProjectMap();
}

function fitActiveProjectMap() {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const view = getVaultMapView(pid);
  view.zoom = 1;
  rerenderActiveProjectMap();
}

function ensureCreateTabVisible(visible) {
  centerStage.createVisible = Boolean(visible);
}

function ensureProjectTab(projectId) {
  if (!projectId) return;
  if (!centerStage.projectTabIds.includes(projectId)) {
    centerStage.projectTabIds.push(projectId);
  }
  persistCenterVaultTabs();
}

function closeProjectTab(projectId) {
  const u = getProjectArtifactUi(projectId);
  u.readmeEditorOpen = false;
  centerStage.projectTabIds = centerStage.projectTabIds.filter((x) => x !== projectId);
  persistCenterVaultTabs();
  if (centerStage.active === "project" && centerStage.activeProjectId === projectId) {
    centerStage.active = "home";
    centerStage.activeProjectId = null;
  }
  syncReadmeEditorShell(projectId);
  renderCenterStage();
}

function setActiveProject(projectId) {
  if (!projectId) return;
  const prev = centerStage.activeProjectId;
  if (prev && prev !== projectId) {
    const uPrev = getProjectArtifactUi(prev);
    uPrev.readmeEditorOpen = false;
    syncReadmeEditorShell(prev);
  }
  centerStage.active = "project";
  centerStage.activeProjectId = projectId;
  // Match the rest of the app: active vault selection drives commit/import actions.
  if (state.projectId !== projectId) {
    state.projectId = projectId;
    persistState();
    updatePairingVisibility();
    updateCommitChromeEnabled();
    renderProjectList();
    renderWelcomeRecent();
    renderLayoutSidebarProjects();
  }
  applyLinkedFolderForVault(projectId);
  setStatusDraftFromFolder();
  renderCenterStage();
  void hydrateVaultFolderFromStorage(projectId);
}

function renderCenterStageTabs() {
  if (!elCenterStageTabs) return;
  elCenterStageTabs.innerHTML = "";

  const makeTab = ({ id, label, active, onClick, closable, icon = "home", statusLetter = null }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `center-stage-tab${active ? " is-active" : ""}`;
    btn.id = id;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", active ? "true" : "false");
    btn.tabIndex = active ? 0 : -1;
    btn.title = label;

    const row = document.createElement("span");
    row.className = "center-stage-tab-row";

    const iconWrap = document.createElement("span");
    iconWrap.className = "center-stage-tab-icon";
    iconWrap.setAttribute("aria-hidden", "true");
    iconWrap.innerHTML = CENTER_STAGE_TAB_ICONS[icon] || CENTER_STAGE_TAB_ICONS.home;

    const labelEl = document.createElement("span");
    labelEl.className = "center-stage-tab-label";
    labelEl.textContent = label;

    row.appendChild(iconWrap);
    row.appendChild(labelEl);
    if (statusLetter) {
      const st = document.createElement("span");
      st.className = "center-stage-tab-status";
      st.textContent = statusLetter;
      st.title =
        statusLetter === "U"
          ? "No local folder bound to this vault"
          : "";
      row.appendChild(st);
    }

    btn.appendChild(row);

    if (closable) {
      const x = document.createElement("button");
      x.type = "button";
      x.className = "center-stage-tab-close no-drag";
      x.textContent = "×";
      x.title = "Close tab";
      x.addEventListener("click", (e) => {
        e.stopPropagation();
        closable();
      });
      btn.appendChild(x);
    }
    btn.addEventListener("click", onClick);
    return btn;
  };

  elCenterStageTabs.appendChild(
    makeTab({
      id: "centerTabHome",
      label: "Home",
      icon: "home",
      active: centerStage.active === "home",
      onClick: () => {
        centerStage.active = "home";
        centerStage.activeProjectId = null;
        renderCenterStage();
      },
    })
  );

  for (const pid of centerStage.projectTabIds) {
    const p = state.projects.find((x) => x.id === pid);
    const label = p?.title || "Vault";
    const isActive = centerStage.active === "project" && centerStage.activeProjectId === pid;
    const preview = projectFolderPreviewById[pid] || null;
    const statusLetter = preview?.vaultRootPath || preview?.folderPath ? null : "U";
    elCenterStageTabs.appendChild(
      makeTab({
        id: `centerTabProject-${pid}`,
        label,
        icon: "vault",
        statusLetter,
        active: isActive,
        onClick: () => setActiveProject(pid),
        closable: () => closeProjectTab(pid),
      })
    );
  }

  if (centerStage.createVisible) {
    elCenterStageTabs.appendChild(
      makeTab({
        id: "centerTabCreateVault",
        label: "Create vault",
        icon: "create",
        active: centerStage.active === "createVault",
        onClick: () => openCreateProjectModal(),
      })
    );
  }
}

function renderCenterStageViews() {
  if (Date.now() < forceCreateVaultSceneUntil) {
    ensureCreateTabVisible(true);
    centerStage.active = "createVault";
    centerStage.activeProjectId = null;
  }
  // Guard against inconsistent state so center stage never goes blank.
  if (
    centerStage.active !== "home" &&
    centerStage.active !== "createVault" &&
    centerStage.active !== "project"
  ) {
    centerStage.active = "home";
    centerStage.activeProjectId = null;
  }
  if (centerStage.active === "project" && !centerStage.activeProjectId) {
    centerStage.active = "home";
  }
  if (
    centerStage.active === "project" &&
    centerStage.activeProjectId &&
    !state.projects.some((p) => p.id === centerStage.activeProjectId)
  ) {
    // Active project vanished (delete race or sync update); choose a safe non-blank view.
    if (state.token && state.projects.length === 0) {
      ensureCreateTabVisible(true);
      showCreateVaultWizardStep("form");
      centerStage.active = "createVault";
      centerStage.activeProjectId = null;
    } else {
      centerStage.active = "home";
      centerStage.activeProjectId = null;
    }
  }

  const home = $("viewHome");
  const create = $("viewCreateVault");
  const proj = $("viewProject");
  const mapPane = $("projectTabMapPane");
  const contentPane = $("projectTabContentPane");
  const drawingsPane = $("projectTabDrawingsPane");
  const singleMount = $("projectTabPanesGrid");
  const isProject = centerStage.active === "project" && Boolean(centerStage.activeProjectId);
  const artifactUi = isProject ? getProjectArtifactUi(centerStage.activeProjectId) : null;
  const splitOn = Boolean(artifactUi?.mapContentSplit);

  if (elCenterStageEditorSplit) elCenterStageEditorSplit.classList.toggle("hidden", !splitOn);
  if (home) home.classList.toggle("hidden", centerStage.active !== "home");
  if (create) create.classList.toggle("hidden", centerStage.active !== "createVault");
  if (proj) proj.classList.toggle("hidden", centerStage.active !== "project" || splitOn);

  if (centerStage.active === "project" && centerStage.activeProjectId) {
    // Keep aria-labelledby consistent with the active tab id.
    const tabId = `centerTabProject-${centerStage.activeProjectId}`;
    if (proj) proj.setAttribute("aria-labelledby", tabId);
    renderProjectTab(centerStage.activeProjectId);
    if (splitOn) {
      const splitVaultTitle = escapeHtml(
        state.projects.find((x) => x.id === centerStage.activeProjectId)?.title || "Vault"
      );
      if (elCenterStageEditorTabsLeft) {
        elCenterStageEditorTabsLeft.innerHTML = `<button type="button" class="center-stage-editor-tab" aria-current="true">
          <span class="center-stage-editor-tab-ico center-stage-editor-tab-ico--map" aria-hidden="true">M</span>
          <span class="center-stage-editor-tab-text">
            <span class="center-stage-editor-tab-title">${splitVaultTitle}</span>
            <span class="center-stage-editor-tab-sub">Vault map</span>
          </span>
        </button>`;
      }
      if (elCenterStageEditorTabsRight) {
        elCenterStageEditorTabsRight.innerHTML = `<button type="button" class="center-stage-editor-tab" aria-current="true">
          <span class="center-stage-editor-tab-ico center-stage-editor-tab-ico--content" aria-hidden="true">C</span>
          <span class="center-stage-editor-tab-text">
            <span class="center-stage-editor-tab-title">${splitVaultTitle}</span>
            <span class="center-stage-editor-tab-sub">Content</span>
          </span>
        </button>`;
      }
      if (elCenterStageEditorViewLeft && mapPane && mapPane.parentElement !== elCenterStageEditorViewLeft) {
        elCenterStageEditorViewLeft.appendChild(mapPane);
      }
      if (elCenterStageEditorViewRight && contentPane && contentPane.parentElement !== elCenterStageEditorViewRight) {
        elCenterStageEditorViewRight.appendChild(contentPane);
      }
      if (singleMount && drawingsPane && drawingsPane.parentElement !== singleMount) singleMount.appendChild(drawingsPane);
      mapPane?.classList.remove("hidden");
      contentPane?.classList.remove("hidden");
      drawingsPane?.classList.add("hidden");
    } else {
      if (singleMount && mapPane && mapPane.parentElement !== singleMount) singleMount.appendChild(mapPane);
      if (singleMount && contentPane && contentPane.parentElement !== singleMount) singleMount.appendChild(contentPane);
      if (singleMount && drawingsPane && drawingsPane.parentElement !== singleMount) singleMount.appendChild(drawingsPane);
      if (elCenterStageEditorTabsLeft) elCenterStageEditorTabsLeft.innerHTML = "";
      if (elCenterStageEditorTabsRight) elCenterStageEditorTabsRight.innerHTML = "";
    }
  } else if (proj) {
    proj.setAttribute("aria-labelledby", "centerTabProject");
    if (singleMount && mapPane && mapPane.parentElement !== singleMount) singleMount.appendChild(mapPane);
    if (singleMount && contentPane && contentPane.parentElement !== singleMount) singleMount.appendChild(contentPane);
    if (singleMount && drawingsPane && drawingsPane.parentElement !== singleMount) singleMount.appendChild(drawingsPane);
    if (elCenterStageEditorTabsLeft) elCenterStageEditorTabsLeft.innerHTML = "";
    if (elCenterStageEditorTabsRight) elCenterStageEditorTabsRight.innerHTML = "";
  }
}

function renderCenterStage() {
  const showChrome = centerStage.active !== "home";
  setCenterStageChromeVisible(showChrome);
  renderCenterStageTabs();
  if (elCenterStageSplitToggle) {
    const isProject = centerStage.active === "project" && Boolean(centerStage.activeProjectId);
    const ui = isProject ? getProjectArtifactUi(centerStage.activeProjectId) : null;
    const onVaultContentsPage =
      isProject && resolveVaultShellPage(centerStage.activeProjectId) === "contents";
    elCenterStageSplitToggle.classList.toggle("hidden", !onVaultContentsPage);
    elCenterStageSplitToggle.classList.toggle("is-active", Boolean(ui?.mapContentSplit));
    elCenterStageSplitToggle.setAttribute("aria-pressed", ui?.mapContentSplit ? "true" : "false");
    elCenterStageSplitToggle.textContent = ui?.mapContentSplit ? "Single view" : "Split view";
    elCenterStageSplitToggle.title = ui?.mapContentSplit
      ? "Return to single project view"
      : "Split project tab into map + content";
  }
  if (elCenterStageSplitState) {
    const isProject = centerStage.active === "project" && Boolean(centerStage.activeProjectId);
    const onVaultContentsPage =
      isProject && resolveVaultShellPage(centerStage.activeProjectId) === "contents";
    const ui = isProject ? getProjectArtifactUi(centerStage.activeProjectId) : null;
    elCenterStageSplitState.classList.toggle("hidden", !onVaultContentsPage);
    elCenterStageSplitState.textContent = ui?.mapContentSplit ? "Mode: split map/content" : "Mode: single";
  }
  renderCenterStageViews();
}

/** Backward-compatible API used throughout the file. */
function setCenterStageView(mode) {
  if (mode === "createVault") {
    ensureCreateTabVisible(true);
    centerStage.active = "createVault";
    centerStage.activeProjectId = null;
    renderCenterStage();
    return;
  }
  if (mode === "home") {
    centerStage.active = "home";
    centerStage.activeProjectId = null;
    renderCenterStage();
    return;
  }
  centerStage.active = "home";
  centerStage.activeProjectId = null;
  renderCenterStage();
}

function focusCreateVaultTitleInput() {
  const titleInput = $("createProjectTitleInput");
  if (!titleInput) return;
  setTimeout(() => titleInput.focus(), 0);
  setTimeout(() => titleInput.focus(), 120);
}

function pinCreateVaultScene(ms = 2500) {
  forceCreateVaultSceneUntil = Date.now() + Math.max(0, Number(ms) || 0);
  ensureCreateTabVisible(true);
  showCreateVaultWizardStep("form");
  centerStage.active = "createVault";
  centerStage.activeProjectId = null;
  renderCenterStage();
  focusCreateVaultTitleInput();
}

function closeCreateProjectModal() {
  ensureCreateTabVisible(false);
  showCreateVaultWizardStep("form");
  setCenterStageView("home");
}

function openProjectVaultContents(projectId) {
  if (!projectId) return;
  const ui = getProjectArtifactUi(projectId);
  ui.preferSetup = false;
  ui.shellPage = "contents";
  ui.tab = "map";
  ui.mapContentSplit = false;
  ensureProjectTab(projectId);
  setActiveProject(projectId);
}

function setVaultQuickAddrMode(mode) {
  vaultQuickAddrMode = mode === "id" ? "id" : "web";
  const disp = $("vaultQuickSetupAddrDisplay");
  const btnW = $("btnVaultQuickAddrWeb");
  const btnI = $("btnVaultQuickAddrId");
  if (btnW) btnW.classList.toggle("is-active", vaultQuickAddrMode === "web");
  if (btnI) btnI.classList.toggle("is-active", vaultQuickAddrMode === "id");
  if (disp) {
    disp.textContent =
      vaultQuickAddrMode === "id" ? quickSetupVaultId : quickSetupVaultUrl || "(set web API URL)";
  }
}

async function populateVaultQuickSetup(project) {
  const base = (await getWebBase()) || "";
  const clean = base.replace(/\/+$/, "");
  const id = project.id;
  const title = project.title || "Vault";
  const slugRaw = project.slug || "my-vault";
  const slugEsc = String(slugRaw).replace(/"/g, '\\"');
  const titleEsc = String(title).replace(/"/g, '\\"');
  quickSetupVaultUrl = clean ? `${clean}/projects/${id}` : "";
  quickSetupVaultId = id;
  vaultQuickAddrMode = "web";
  const titleEl = $("vaultQuickSetupTitle");
  if (titleEl) titleEl.textContent = title;
  setVaultQuickAddrMode("web");
  const newSnippet = [
    `# OOO — new workspace (any folder name)`,
    `mkdir my-workspace && cd my-workspace`,
    ``,
    `# Install the OOO CLI, then initialize (creates .ooo/ and config)`,
    `ooo init --web-origin ${clean || "https://your-esi-site"}`,
    ``,
    `# Ensure vault in .ooo/config.json matches this vault (init usually writes this):`,
    `"vault": { "id": "${id}", "title": "${titleEsc}", "slug": "${slugEsc}" }`,
    ``,
    `# Echo: “Bind folder to vault” above works without the CLI.`,
  ].join("\n");
  const exSnippet = [
    `# OOO — existing workspace folder`,
    `cd path/to/your/folder`,
    `ooo init --web-origin ${clean || "https://your-esi-site"}`,
    `# If .ooo/config.json already exists, merge vault.id manually if needed:`,
    `"vault": { "id": "${id}" }`,
  ].join("\n");
  const preN = $("vaultQuickSetupSnippetNew");
  const preE = $("vaultQuickSetupSnippetExisting");
  if (preN) preN.textContent = newSnippet;
  if (preE) preE.textContent = exSnippet;
}

function bindVaultQuickSetupUi() {
  $("btnCreateVaultQuickDone")?.addEventListener("click", () => {
    const pid = quickSetupVaultId || state.projectId || "";
    ensureCreateTabVisible(false);
    showCreateVaultWizardStep("form");
    if (pid) {
      openProjectVaultContents(pid);
      if (commitStatus) commitStatus.textContent = "Vault ready. Open Setup to bind/import files if needed.";
    } else {
      setCenterStageView("home");
    }
  });
  $("btnVaultQuickSetupLinkFolder")?.addEventListener("click", () =>
    void triggerFolderPicker({ openContentsAfterBind: true })
  );
  $("btnVaultQuickSetupOpenWeb")?.addEventListener("click", () => {
    if (!quickSetupVaultId) return;
    void openProjectOnWeb(`/projects/${quickSetupVaultId}`);
  });
  $("btnVaultQuickSetupOpenTimeline")?.addEventListener("click", () => setAccountSidebar(true));
  $("btnVaultQuickSetupCopyAddr")?.addEventListener("click", () => {
    const text =
      vaultQuickAddrMode === "id" ? quickSetupVaultId : quickSetupVaultUrl;
    if (!text) return;
    void navigator.clipboard.writeText(text).then(() => {
      if (commitStatus) commitStatus.textContent = "Copied to clipboard.";
    });
  });
  $("btnVaultQuickAddrWeb")?.addEventListener("click", () => setVaultQuickAddrMode("web"));
  $("btnVaultQuickAddrId")?.addEventListener("click", () => setVaultQuickAddrMode("id"));
  $("btnVaultQuickCopyNew")?.addEventListener("click", () => {
    const t = $("vaultQuickSetupSnippetNew")?.textContent || "";
    if (!t) return;
    void navigator.clipboard.writeText(t).then(() => {
      if (commitStatus) commitStatus.textContent = "Copied CLI commands.";
    });
  });
  $("btnVaultQuickCopyExisting")?.addEventListener("click", () => {
    const t = $("vaultQuickSetupSnippetExisting")?.textContent || "";
    if (!t) return;
    void navigator.clipboard.writeText(t).then(() => {
      if (commitStatus) commitStatus.textContent = "Copied CLI commands.";
    });
  });
}

function updateCreateProjectVisButtons() {
  const val = $("createProjectVisibility")?.value || "private";
  document.querySelectorAll("#createProjectVisRow .cp-vis-btn").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.vis === val);
  });
}

function updateCreateProjectFormState() {
  const n = countWordsRaw($("createProjectDescription")?.value || "");
  const countEl = $("createProjectDescCount");
  if (countEl) {
    countEl.textContent = `${n} / ${CREATE_PROJECT_DESC_MAX_WORDS} words`;
    countEl.style.color = n > CREATE_PROJECT_DESC_MAX_WORDS ? "#f87171" : "";
  }
  const title = ($("createProjectTitleInput")?.value || "").trim();
  const sub = $("btnCreateProjectSubmit");
  if (sub) sub.disabled = title.length < 2 || n > CREATE_PROJECT_DESC_MAX_WORDS;
}

function openCreateProjectModal() {
  if (!state.token) {
    openSignInModal();
    if (commitStatus) commitStatus.textContent = "Sign in to create a vault.";
    return;
  }
  const viewEl = $("viewCreateVault");
  const alreadyOnCreate = centerStage.active === "createVault" && viewEl && !viewEl.classList.contains("hidden");
  if (alreadyOnCreate) {
    setCenterStageView("createVault");
    return;
  }
  const err = $("createProjectError");
  if (err) {
    err.classList.add("hidden");
    err.textContent = "";
  }
  const titleInput = $("createProjectTitleInput");
  const desc = $("createProjectDescription");
  const vis = $("createProjectVisibility");
  if (titleInput) titleInput.value = "";
  if (desc) desc.value = "";
  if (vis) vis.value = "private";
  updateCreateProjectVisButtons();
  updateCreateProjectFormState();
  const prefQuick = $("createVaultShowQuickSetup");
  if (prefQuick) prefQuick.checked = true;
  ensureCreateTabVisible(true);
  showCreateVaultWizardStep("form");
  setCenterStageView("createVault");
  // Protect this scene from concurrent async callbacks (e.g. delete/list refresh races).
  forceCreateVaultSceneUntil = Date.now() + 2000;
  focusCreateVaultTitleInput();
}

async function submitCreateProject() {
  const titleInput = $("createProjectTitleInput");
  const descInput = $("createProjectDescription");
  const visInput = $("createProjectVisibility");
  const title = (titleInput?.value || "").trim();
  const description = (descInput?.value || "").trim();
  const visibility = visInput?.value || "private";
  const errEl = $("createProjectError");
  if (title.length < 2) {
    if (errEl) {
      errEl.classList.remove("hidden");
      errEl.textContent = "Vault name is required—at least 2 characters (same as the web app).";
    }
    return;
  }
  if (countWordsRaw(description) > CREATE_PROJECT_DESC_MAX_WORDS) {
    if (errEl) {
      errEl.classList.remove("hidden");
      errEl.textContent = `Description must be ${CREATE_PROJECT_DESC_MAX_WORDS} words or fewer.`;
    }
    return;
  }
  const sub = $("btnCreateProjectSubmit");
  if (sub) sub.disabled = true;
  if (errEl) {
    errEl.classList.add("hidden");
    errEl.textContent = "";
  }
  try {
    const res = await apiFetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description: description || undefined,
        visibility,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = normalizeApiErrorMessage(
        data?.error,
        res.status,
        `Could not create vault (${res.status})`
      );
      throw new Error(msg);
    }
    const project = data.project;
    if (!project?.id) throw new Error("Invalid response from server.");
    state.projectId = project.id;
    const createdUi = getProjectArtifactUi(project.id);
    createdUi.preferSetup = false;
    createdUi.shellPage = "contents";
    createdUi.tab = "map";
    persistState();
    await refreshProjectList();
    selectWebProject(project.id);
    const showQuick = $("createVaultShowQuickSetup")?.checked !== false;
    if (showQuick) {
      await populateVaultQuickSetup(project);
      setCenterStageView("createVault");
      showCreateVaultWizardStep("quick");
      if (commitStatus) {
        commitStatus.textContent = `Vault “${project.title || title}” created — link a folder or use the snippets below for OOO on disk.`;
      }
    } else {
      closeCreateProjectModal();
      if (commitStatus) {
        commitStatus.textContent = `Vault “${project.title || title}” created. Link a folder from the status bar or TIME MACHINE when you’re ready.`;
      }
    }
  } catch (e) {
    if (errEl) {
      errEl.classList.remove("hidden");
      errEl.textContent = e?.message ?? String(e);
    }
  } finally {
    updateCreateProjectFormState();
  }
}

function openImportModal() {
  $("modalImportFolder")?.classList.remove("hidden");
}

function closeImportModal() {
  $("modalImportFolder")?.classList.add("hidden");
}

function renderImportWizard() {
  const list = $("importMappingList");
  const warn = $("importMappingWarnings");
  const tree = $("importDeterministicPreview");
  if (!list || !warn || !tree) return;
  list.innerHTML = "";
  tree.innerHTML = "";
  warn.textContent = state.importWizard.warnings.join(" | ");
  for (const f of state.importWizard.mappedFiles) {
    const row = document.createElement("div");
    row.style.cssText =
      "display:flex;align-items:center;gap:8px;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.06);";
    const left = document.createElement("span");
    left.textContent = `${f.relative_path} (${Math.round((f.confidence || 0) * 100)}%)`;
    const right = document.createElement("div");
    for (const lane of ["model", "drawings", "presentation", "other"]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = f.lane === lane ? "btn-secondary" : "btn-ghost";
      b.textContent = lane;
      b.style.marginLeft = "4px";
      b.addEventListener("click", () => {
        f.lane = lane;
        renderImportWizard();
      });
      right.appendChild(b);
    }
    row.appendChild(left);
    row.appendChild(right);
    list.appendChild(row);
  }
  for (const row of state.importWizard.deterministicPreview) {
    const div = document.createElement("div");
    div.textContent = `${row.source} -> ${row.target}`;
    tree.appendChild(div);
  }
}

async function runImportFolderScanAndStage() {
  if (!desktopOooModuleEnabled("OOO-MAP-1")) {
    commitStatus.textContent =
      "Import folder is disabled: this deployment’s OOO entitlements do not include OOO-MAP-1.";
    return;
  }
  if (!state.token) {
    if (commitStatus) commitStatus.textContent = "Sign in to import a folder.";
    openSignInModal();
    return;
  }
  if (!state.projectId) {
    if (commitStatus) {
      commitStatus.textContent =
        "Create a vault first (same as esi-test web), then import your folder.";
    }
    openCreateProjectModal();
    return;
  }
  if (!window.esiDesktopApi.scanProjectFolder) return;
  const p = await window.esiDesktopApi.pickProjectFolder();
  if (!p || p.canceled || !p.folderPath) return;
  await stageImportFromFolder({ folderPath: p.folderPath, folderName: p.folderName || null });
}

async function stageImportFromFolder({
  folderPath,
  folderName,
}) {
  if (!desktopOooModuleEnabled("OOO-MAP-1")) {
    if (commitStatus) {
      commitStatus.textContent =
        "Import folder is disabled: this deployment’s OOO entitlements do not include OOO-MAP-1.";
    }
    return;
  }
  if (!state.token) {
    openSignInModal();
    if (commitStatus) commitStatus.textContent = "Sign in to import a folder.";
    return;
  }
  if (!state.projectId) {
    openCreateProjectModal();
    if (commitStatus) commitStatus.textContent = "Create a vault first, then import your folder.";
    return;
  }
  if (!window.esiDesktopApi?.scanProjectFolder) return;

  const scan = await window.esiDesktopApi.scanProjectFolder({
    folderPath,
    maxFiles: 1500,
  });
  const files = Array.isArray(scan?.files) ? scan.files : [];
  await refreshProjectFolderPreview(state.projectId, folderPath);
  renderCenterStageTabs();
  if (!files.length) {
    if (commitStatus) commitStatus.textContent = "No files found in that folder.";
    return;
  }

  state.importWizard.folderPath = folderPath;
  state.importWizard.folderName = folderName;
  state.importWizard.scannedFiles = files;

  const staged = await apiJson(`/api/projects/${state.projectId}/import/stage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source_folder_name: state.importWizard.folderName,
      files,
    }),
  });
  state.importWizard.commitIntentId = staged.commit_intent_id || null;
  state.importWizard.mappedFiles = Array.isArray(staged.files) ? staged.files : [];
  state.importWizard.warnings = Array.isArray(staged.warnings) ? staged.warnings : [];
  state.importWizard.deterministicPreview = Array.isArray(staged.deterministic_preview)
    ? staged.deterministic_preview
    : [];
  $("importCommitMessage").value =
    `Import folder ${state.importWizard.folderName || ""}`.trim() || "Import folder";
  openImportModal();
  renderImportWizard();
}

async function handleImportSeal() {
  if (!state.projectId || !state.importWizard.commitIntentId) return;
  const publishNow = Boolean($("importPublishNow")?.checked);
  const commitMessage = ($("importCommitMessage")?.value || "Import folder").trim();
  const res = await apiJson(`/api/projects/${state.projectId}/import/seal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      commit_intent_id: state.importWizard.commitIntentId,
      commit_message: commitMessage,
      publish_now: publishNow,
    }),
  });
  closeImportModal();
  commitStatus.textContent = publishNow
    ? "Import sealed and published as Current Build."
    : "Import sealed. Lane heads updated.";
  if (res?.state?.id) appendCommitToList(commitMessage);
  await refreshProjectList();
}

/**
 * Context for failed desktop sign-in. Redirect/callback hints help OAuth issues; they confuse when the
 * real problem is missing DB columns (migrations not applied on esi-test Supabase).
 */
function hintForDesktopSignInFailure(errMessage, baseUrl) {
  const msg = String(errMessage || "");
  if (
    /column|schema cache|does not exist|relation\b|migration|PGRST|supabase_refresh_token|desktop_auth_requests/i.test(
      msg
    )
  ) {
    return baseUrl
      ? ` Fix: apply Supabase migrations on the database used by ${baseUrl.replace(/^https?:\/\//, "")} (e.g. add column supabase_refresh_token).`
      : " Fix: apply Supabase migrations for desktop auth on the server database.";
  }
  return baseUrl
    ? ` Use the browser tab for ${baseUrl.replace(/^https?:\/\//, "")} and ensure Supabase redirect URLs include ${baseUrl}/auth/callback.`
    : "";
}

/** Recover auth (401) without explicit sign-out. */
async function signInAgainFromApiAuthFailure(options = {}) {
  if (authRecoveryInFlight) return;
  authRecoveryInFlight = true;
  const auto = Boolean(options?.auto);
  // Keep current token/profile visible; only replace token after successful exchange.
  state.projectsError = auto ? "Reconnecting session…" : "unauthorized";
  renderProjectList();
  try {
    await sidebarStartSignInFlow();
  } finally {
    authRecoveryInFlight = false;
  }
}

/** Sidebar icon + TIME MACHINE empty state: open modal and run the same OAuth handoff as “Start sign-in”. */
async function sidebarStartSignInFlow() {
  openSignInModal();
  await handleStartSignIn();
}

async function handleStartSignIn() {
  signInStatus.textContent = "Preparing secure handoff…";

  const exchangeKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const exchangeKey = Array.from(exchangeKeyBytes)
    .map((b) => String.fromCharCode(b))
    .join("");

  state.exchangeKey = exchangeKey;
  const exchangeKeyHash = await sha256HexString(exchangeKey);

  let authUrl;
  try {
    signInStatus.textContent = "Contacting Esi web…";
    const res = await window.esiDesktopApi.startAuth({
      device_id: state.deviceId,
      exchange_key_hash: exchangeKeyHash,
    });
    authUrl = res?.authUrl || res?.auth_url;
    if (!authUrl || typeof authUrl !== "string") {
      throw new Error("Server did not return authUrl. Check Web/API base (see Settings or docs).");
    }
    state.pendingDesktopAuthUrl = authUrl;
  } catch (e) {
    const base = await getWebBase().catch(() => "");
    const hint = base
      ? ` Check that the Esi web app is running and reachable at ${base} (ESI_WEB_BASE_URL or esi-web-config.json).`
      : " Set ESI_WEB_BASE_URL or %APPDATA%\\Esi\\esi-web-config.json.";
    signInStatus.textContent = `Sign-in failed: ${e?.message ?? e}.${hint}`;
    return;
  }

  try {
    signInStatus.textContent = "Opening your default browser…";
    // Must use system browser (not window.open) so OAuth + cookies match the live site and finalize can run.
    await window.esiDesktopApi.openExternal(authUrl);
  } catch (e) {
    signInStatus.textContent = `Could not open browser: ${e?.message ?? e}`;
    return;
  }

  state.pendingWebSignIn = true;
  updateAccountChrome();
  signInStatus.textContent = "Complete sign-in in the browser. Waiting for sync…";
  try {
    const res = await pollForExchangeToken({
      exchangeKey,
      onTick: (sec, handoffStatus) => {
        const extra =
          handoffStatus && typeof handoffStatus === "string"
            ? ` Server: ${handoffStatus}.`
            : "";
        signInStatus.textContent = `Waiting for the web app to finish linking this session… (${sec}s). If you’re already signed in, click “Finish connecting”.${extra}`;
      },
    });
    state.token = res.token;
    state.userId = res.user_id ?? null;
    persistState();
    signInStatus.textContent = "Sign-in complete. Loading profile…";
    await refreshWebProfile();
    signInStatus.textContent = "Sign-in complete. Loading vaults…";
    closeSignInModal();
    state.pendingDesktopAuthUrl = null;
    await refreshProjectList();
    updateAccountChrome();
    signInStatus.textContent = "";
  } catch (e) {
    const base = await getWebBase().catch(() => "");
    const hint = hintForDesktopSignInFailure(e?.message, base);
    signInStatus.textContent = `Sign-in failed: ${e?.message ?? e}${hint ? `.${hint}` : ""}`;
  } finally {
    state.pendingWebSignIn = false;
    updateAccountChrome();
  }
}

/**
 * Re-open the same handoff URL as "Start sign-in". If the user is already signed in on the web,
 * the server redirects to `/api/desktop/auth/finalize` and the desktop poll can complete.
 */
async function handleFinishDesktopConnect() {
  const url = state.pendingDesktopAuthUrl;
  if (!url || typeof url !== "string") {
    signInStatus.textContent = "Start sign-in first, then use this if you’re already logged in on the web.";
    return;
  }
  signInStatus.textContent = "Opening connection page in your browser…";
  try {
    await window.esiDesktopApi.openExternal(url);
    signInStatus.textContent =
      "Complete the connection in the browser (one short page). This app will keep waiting for sync…";
  } catch (e) {
    signInStatus.textContent = `Could not open browser: ${e?.message ?? e}`;
  }
}

async function handleClaimPairing() {
  const pairingCode = $("pairingCode").value.trim();
  if (!pairingCode) {
    pairingStatus.textContent = "Enter a pairing code.";
    return;
  }
  pairingStatus.textContent = "Claiming…";
  try {
    const folderPicker = $("folderPicker");
    let deviceName = "esi-desktop";
    const files = folderPicker?.files;
    if (files && files.length > 0) {
      const maybeRel = files[0].webkitRelativePath || files[0].name || "";
      const firstSegment = String(maybeRel).split("/")[0];
      if (firstSegment) deviceName = firstSegment.slice(0, 80);
    }
    const res = await window.esiDesktopApi.claimPairing({
      token: state.token,
      pairing_code: pairingCode,
      device_name: deviceName,
      device_id: state.deviceId,
    });
    if (!res?.project_id) throw new Error("No project_id returned.");
    state.projectId = res.project_id;
    persistState();
    pairingStatus.textContent = "Paired with web vault.";
    $("pairingCode").value = "";
    await refreshProjectList();
    updateAccountChrome();
    renderProjectList();
  } catch (e) {
    pairingStatus.textContent = `Pairing failed: ${e?.message ?? e}`;
  }
}

function resetToSignIn() {
  state.exchangeKey = null;
  state.pendingWebSignIn = false;
  state.pendingDesktopAuthUrl = null;
  state.token = null;
  state.userId = null;
  state.userDisplayName = null;
  state.userEmail = null;
  state.oooEntitlements = null;
  state.projectId = null;
  state.folderLabel = null;
  state.folderPath = null;
  state.projects = [];
  state.projectsLoading = false;
  state.projectsError = null;
  localStorage.removeItem(LS_TOKEN);
  localStorage.removeItem(LS_PROJECT);
  localStorage.removeItem(LS_PROFILE);
  localStorage.removeItem(LS_TABS);
  localStorage.removeItem(LS_ACTIVE_TAB);
  clearVaultFolderLinks();
  clearCenterVaultTabs();
  for (const k of Object.keys(projectFolderPreviewById)) {
    delete projectFolderPreviewById[k];
  }
  state.tabs = [
    {
      id: newTabId(),
      title: "New commit",
      snapshot: "",
      message: "",
      laneKey: "model",
      oooVersion: "moment",
    },
  ];
  state.activeTabId = state.tabs[0].id;
  renderCommitTabs();
  loadActiveTabToDom();
  $("pairingCode").value = "";
  const cb = $("composerBody");
  if (cb) cb.value = "";
  $("primaryFile").value = "";
  $("previewFile").value = "";
  $("folderPicker").value = "";
  commitStatus.textContent = "";
  pairingStatus.textContent = "";
  signInStatus.textContent = "";
  commitsList.innerHTML = "";
  commitsList.classList.add("hidden");
  recentEmpty.classList.remove("hidden");
  updateFilesCountLabel();
  updateMomentsCount();
  statusFolderHint.textContent = "Link a folder to commit files";
  setStatusDraftFromFolder();
  renderProjectList();
  renderWelcomeRecent();
  updateAccountChrome();
  syncOooEntitlementChrome();
  setCommitPanelOpen(false);
  quickSetupVaultUrl = "";
  quickSetupVaultId = "";
  ensureCreateTabVisible(false);
  showCreateVaultWizardStep("form");
  setCenterStageView("home");
}

function pickFiles() {
  const primaryFile = $("primaryFile").files?.[0] ?? null;
  const previewFile = $("previewFile").files?.[0] ?? null;
  return { primaryFile, previewFile };
}

function appendCommitToList(message) {
  recentEmpty.classList.add("hidden");
  commitsList.classList.remove("hidden");
  const li = document.createElement("li");
  const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  li.innerHTML = `<strong>${escapeHtml(message)}</strong> · ${t}`;
  commitsList.insertBefore(li, commitsList.firstChild);
  updateMomentsCount();
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** `**bold**` segments (safe: escape non-bold parts). */
function readmeInlineMarkdownToHtml(s) {
  const parts = String(s).split(/\*\*/);
  return parts
    .map((p, i) => (i % 2 === 1 ? `<strong>${escapeHtml(p)}</strong>` : escapeHtml(p)))
    .join("");
}

/**
 * README Markdown → HTML for vault doc panel + editor preview (headings, lists, paragraphs, **bold**).
 * Keeps output safe (escape except controlled tags).
 */
function readmeMarkdownToDocHtml(md) {
  const lines = String(md || "").split(/\r?\n/);
  const chunks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trimEnd();
    if (t.startsWith("# ")) {
      chunks.push(`<h1 class="readme-md-h1">${readmeInlineMarkdownToHtml(t.slice(2))}</h1>`);
      i++;
      continue;
    }
    if (t.startsWith("## ")) {
      chunks.push(`<h2 class="readme-md-h2">${readmeInlineMarkdownToHtml(t.slice(3))}</h2>`);
      i++;
      continue;
    }
    if (t.startsWith("### ")) {
      chunks.push(`<h3 class="readme-md-h3">${readmeInlineMarkdownToHtml(t.slice(4))}</h3>`);
      i++;
      continue;
    }
    if (t.startsWith("- ") || t.startsWith("* ")) {
      const items = [];
      while (i < lines.length) {
        const L = lines[i].trimEnd();
        if (L.startsWith("- ") || L.startsWith("* ")) {
          items.push(`<li class="readme-md-li">${readmeInlineMarkdownToHtml(L.replace(/^[-*]\s+/, ""))}</li>`);
          i++;
        } else break;
      }
      chunks.push(`<ul class="readme-md-ul">${items.join("")}</ul>`);
      continue;
    }
    if (t.trim() === "") {
      chunks.push("<br/>");
      i++;
      continue;
    }
    chunks.push(`<p class="readme-md-p">${readmeInlineMarkdownToHtml(line)}</p>`);
    i++;
  }
  const out = chunks.join("");
  return out || `<p class="readme-md-p readme-md-muted">${escapeHtml("Nothing to preview.")}</p>`;
}

async function handleCreateCommit() {
  saveDomToActiveTab();
  if (!state.projectId) {
    commitStatus.textContent = "Choose a vault (sidebar) or pair with a code.";
    return;
  }
  const commitMessage = ($("composerBody")?.value || "").trim();
  if (!commitMessage) {
    commitStatus.textContent = "Add a commit note in the composer first.";
    return;
  }
  const { primaryFile, previewFile } = pickFiles();
  if (!primaryFile) {
    commitStatus.textContent = "Choose a primary file.";
    return;
  }

  commitStatus.textContent = "Hashing files…";
  try {
    const [primaryHash, previewHash] = await Promise.all([
      (async () => {
        const buf = await primaryFile.arrayBuffer();
        return sha256HexBytes(buf);
      })(),
      previewFile
        ? (async () => {
            const buf = await previewFile.arrayBuffer();
            return sha256HexBytes(buf);
          })()
        : Promise.resolve(""),
    ]);

    const laneKey = $("laneKey").value;
    const oooVersion = $("oooVersion")?.value || "moment";
    const form = new FormData();
    form.append("commit_message", commitMessage);
    form.append("lane_key", laneKey);
    form.append("ooo_version", oooVersion);
    form.append("primary_file", primaryFile);
    form.append("primary_sha256", primaryHash);
    if (previewFile) {
      form.append("preview_file", previewFile);
      form.append("preview_sha256", previewHash);
    }

    const base = await getWebBase();
    const url = `${base.replace(/\/+$/, "")}/api/projects/${state.projectId}/states`;

    commitStatus.textContent = "Uploading…";
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${state.token}` },
      body: form,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error ?? "Commit upload failed");

    commitStatus.textContent = "Committed — visible on web Chronicle.";
    appendCommitToList(commitMessage);
    const body = $("composerBody");
    if (body) body.value = "";
    syncComposerTextareaHeight();
    const tab = getActiveTab();
    if (tab) {
      tab.message = "";
      const folderName = folderNameForCommittedTab(primaryFile);
      if (folderName) tab.title = folderName;
    }
    persistState();
    renderCommitTabs();
    await refreshProjectList();
  } catch (e) {
    commitStatus.textContent = `Commit failed: ${e?.message ?? e}`;
  }
}

async function bindOooFolderToVaultForCurrentSelection() {
  const folderPath = state.folderPath;
  const projectId = state.projectId;
  const api = window.esiDesktopApi;

  if (!folderPath || !projectId || !api?.bindOooFolder) return { skipped: true };

  const project = state.projects.find((p) => p.id === projectId) || null;
  const vaultTitle = project?.title ?? null;
  const vaultSlug = project?.slug ?? null;
  const webOrigin = await getWebBase().catch(() => "");

  const res1 = await api.bindOooFolder({
    folderPath,
    vaultId: projectId,
    vaultTitle,
    vaultSlug,
    webOrigin,
    rebind: false,
    ownerUserId: project?.owner_id ?? null,
    viewerUserId: state.userId ?? null,
  });

  if (res1?.ok) return res1;

  if (res1?.error === "vault_bound_to_different_vault" && res1?.existingVaultId) {
    const newTitle = vaultTitle || projectId;
    const existing = String(res1.existingVaultId);
    const ok = window.confirm(
      `This folder is already bound to vault “${existing}”. Rebind it to “${newTitle}”?`
    );
    if (!ok) return { ok: false, canceledRebind: true };

    const res2 = await api.bindOooFolder({
      folderPath,
      vaultId: projectId,
      vaultTitle,
      vaultSlug,
      webOrigin,
      rebind: true,
      ownerUserId: project?.owner_id ?? null,
      viewerUserId: state.userId ?? null,
    });
    return res2;
  }

  return res1 || { ok: false, error: "bind_failed" };
}

async function triggerFolderPicker(options = {}) {
  const openContentsAfterBind = Boolean(options?.openContentsAfterBind);
  if (typeof window.esiDesktopApi?.pickProjectFolder === "function") {
    try {
      const r = await window.esiDesktopApi.pickProjectFolder();
      if (!r || r.canceled) return;
      if (r.folderPath) {
        state.folderPath = r.folderPath;
        state.folderLabel = r.folderName || pathBasenameOnly(r.folderPath);
        if (statusFolderHint) {
          statusFolderHint.textContent = state.folderLabel
            ? `Folder: ${state.folderLabel}`
            : "Link a folder to commit files";
        }
        setStatusDraftFromFolder();
        if (state.projectId && state.token) {
          const res = await bindOooFolderToVaultForCurrentSelection();
          if (commitStatus) {
            if (res?.ok) {
              commitStatus.textContent = res.created
                ? "OOO bind created .ooo/config.json for this folder."
                : "OOO bind updated .ooo/config.json for this folder.";
              const previewIds = new Set();
              if (state.projectId) previewIds.add(state.projectId);
              if (openContentsAfterBind && quickSetupVaultId) previewIds.add(quickSetupVaultId);
              for (const pid of previewIds) {
                await refreshProjectFolderPreview(pid, r.folderPath).catch(() => null);
              }
              if (state.projectId) {
                const ui = getProjectArtifactUi(state.projectId);
                ui.preferSetup = false;
                ui.shellPage = "contents";
                ui.tab = "map";
                ensureProjectTab(state.projectId);
                setActiveProject(state.projectId);
              }
              if (openContentsAfterBind && quickSetupVaultId) {
                const ui = getProjectArtifactUi(quickSetupVaultId);
                ui.preferSetup = false;
                ui.shellPage = "contents";
                ui.tab = "map";
                ensureProjectTab(quickSetupVaultId);
                setActiveProject(quickSetupVaultId);
              }
              // GitHub-like expectation: after binding, offer to bring the folder into the vault.
              // We stage an import (preview) and let the user seal/publish explicitly.
              if (window.esiDesktopApi?.scanProjectFolder) {
                const ok = window.confirm(
                  "Bind complete. Import this folder into the vault now (preview + rearrange), so files show up on the vault?"
                );
                if (ok) {
                  await stageImportFromFolder({
                    folderPath: r.folderPath,
                    folderName: r.folderName || null,
                  });
                }
              }
            } else if (res?.canceledRebind) {
              commitStatus.textContent = "Folder binding unchanged.";
            } else if (res?.error) {
              commitStatus.textContent = `OOO bind failed: ${res.error}`;
            }
          }
        }
        return;
      }
    } catch (e) {
      commitStatus.textContent = `Folder picker failed: ${e?.message ?? e}`;
    }
  }
  state.folderPath = null;
  $("folderPicker").click();
}

function pathBasenameOnly(p) {
  if (typeof p !== "string" || !p.trim()) return null;
  const s = p.replace(/[/\\]+$/, "");
  const parts = s.split(/[/\\]/);
  return parts[parts.length - 1] || null;
}

function onFolderPicked() {
  const files = $("folderPicker").files;
  if (files && files.length > 0) {
    const rel = files[0].webkitRelativePath || files[0].name || "";
    const seg = String(rel).split("/")[0];
    state.folderLabel = seg || null;
    state.folderPath = null;
    statusFolderHint.textContent = seg ? `Folder: ${seg}` : "Link a folder to commit files";
    setStatusDraftFromFolder();
  }
}

async function openProjectOnWeb(pathSuffix) {
  const p =
    typeof pathSuffix === "string" && pathSuffix.startsWith("/")
      ? pathSuffix
      : `/${String(pathSuffix || "").replace(/^\/+/, "")}`;
  try {
    if (typeof window.esiDesktopApi?.openWebPath === "function") {
      await window.esiDesktopApi.openWebPath({ path: p });
      return;
    }
  } catch (e) {
    commitStatus.textContent = `Open web failed: ${e?.message ?? e}`;
    return;
  }
  const base = await getWebBase();
  if (!base) return;
  const clean = base.replace(/\/+$/, "");
  try {
    await window.esiDesktopApi.openExternal(`${clean}${p}`);
  } catch (e) {
    commitStatus.textContent = `Open web failed: ${e?.message ?? e}`;
  }
}

/** Opens the live web app entry: sign-in when logged out, dashboard when connected (same host as API/auth). */
async function openWebAppEntry() {
  const path = state.token ? "/dashboard" : "/login";
  try {
    if (typeof window.esiDesktopApi?.openWebPath === "function") {
      await window.esiDesktopApi.openWebPath({ path });
      return;
    }
  } catch (e) {
    const el = $("commitStatus") || signInStatus;
    if (el) el.textContent = `Open web failed: ${e?.message ?? e}`;
    return;
  }
  const base = await getWebBase();
  if (!base) {
    const el = $("commitStatus") || signInStatus;
    if (el) el.textContent = "Web base URL missing. Set ESI_WEB_BASE_URL or %APPDATA%\\Esi\\esi-web-config.json";
    return;
  }
  const clean = base.replace(/\/+$/, "");
  try {
    await window.esiDesktopApi.openExternal(`${clean}${path}`);
  } catch (e) {
    const el = $("commitStatus") || signInStatus;
    if (el) el.textContent = `Open web failed: ${e?.message ?? e}`;
  }
}

/** Welcome / home: "New commit" — sign-in + project checks before opening the composer. */
function handleWelcomeNewCommit() {
  setCenterStageView("home");
  if (!state.token) {
    openSignInModal();
    if (commitStatus) commitStatus.textContent = "Sign in to push commits to your vault.";
    return;
  }
  if (!state.projectId) {
    setAccountSidebar(true);
    if (commitStatus) {
      commitStatus.textContent =
        "Select a vault in TIME MACHINE (sidebar), then attach files and push.";
    }
    openCommitPanel(true);
    return;
  }
  openCommitPanel(true);
}

async function handleTileHistory() {
  if (state.projectId) await openProjectOnWeb(`/projects/${state.projectId}`);
  else await openWebAppEntry();
}

function closeAllAppMenus() {
  document.querySelectorAll(".menu-panel").forEach((p) => {
    p.classList.add("hidden");
    p.setAttribute("aria-hidden", "true");
  });
  document.querySelectorAll(".menubar-trigger").forEach((t) => {
    t.setAttribute("aria-expanded", "false");
  });
}

function syncMenuDisabledStates() {
  const closeTab = $("menuFileCloseTab");
  if (closeTab) closeTab.disabled = state.tabs.length <= 1;
  const goProj = document.querySelector('[data-action="go-web-project"]');
  if (goProj) goProj.disabled = !state.projectId;
  const reveal = document.querySelector('[data-action="sel-focus-project"]');
  if (reveal) reveal.disabled = !state.projectId;
  const submit = document.querySelector('[data-action="commit-submit"]');
  if (submit) submit.disabled = !(state.token && state.projectId);
}

const EXPLORER_SUB_SIMPLE = "simple";
const EXPLORER_SUB_FULL = "full";

function updateExplorerHeadNavVisibility() {
  const nav = $("explorerSubviewNav");
  const mode = elLayoutSidebar?.dataset.mode;
  nav?.classList.toggle("hidden", mode !== "explorer");
}

/** Image 2 (simple): activity strip + no folder only. Image 3 (full): + outline + timeline. */
function setExplorerSubview(sub) {
  if (!elLayoutSidebar) return;
  const next = sub === EXPLORER_SUB_FULL ? EXPLORER_SUB_FULL : EXPLORER_SUB_SIMPLE;
  elLayoutSidebar.dataset.explorerSubview = next;
  const label = $("explorerSubviewLabel");
  if (label) {
    label.textContent = next === EXPLORER_SUB_FULL ? "Outline · Chronicle" : "No folder";
  }
  const ext = $("explorerExtendedBlock");
  if (ext) ext.classList.toggle("hidden", next !== EXPLORER_SUB_FULL);

  const secOutline = $("explorerSectionOutline");
  const secTimeline = $("explorerSectionTimeline");
  const btnOutline = $("explorerToggleOutline");
  const btnTimeline = $("explorerToggleTimeline");
  if (next === EXPLORER_SUB_FULL) {
    secOutline?.classList.remove("explorer-section--collapsed");
    btnOutline?.setAttribute("aria-expanded", "true");
    secTimeline?.classList.remove("explorer-section--collapsed");
    btnTimeline?.setAttribute("aria-expanded", "true");
  } else {
    secOutline?.classList.add("explorer-section--collapsed");
    btnOutline?.setAttribute("aria-expanded", "false");
    secTimeline?.classList.add("explorer-section--collapsed");
    btnTimeline?.setAttribute("aria-expanded", "false");
  }
}

function applyLayoutSidebarMode(mode) {
  if (!elLayoutSidebar) return;
  elLayoutSidebar.dataset.mode = mode;
  const title = $("layoutSidebarTitle");
  if (title) title.textContent = mode === "explorer" ? "Explorer" : "Time machine";
  $("layoutSidebarPanelTimeline")?.classList.toggle("hidden", mode !== "timeline");
  $("layoutSidebarPanelExplorer")?.classList.toggle("hidden", mode !== "explorer");
  updateExplorerHeadNavVisibility();
  if (mode === "explorer") {
    const cur = elLayoutSidebar.dataset.explorerSubview;
    setExplorerSubview(cur === EXPLORER_SUB_FULL ? EXPLORER_SUB_FULL : EXPLORER_SUB_SIMPLE);
  }
}

function syncBookChrome() {
  const termBtn = $("tbBookHome");
  const exBtn = $("tbBookExplorer");
  const explorerOpen =
    Boolean(elLayoutSidebar?.classList.contains("open") && elLayoutSidebar?.dataset.mode === "explorer");
  exBtn?.classList.toggle("active", explorerOpen);
  const terminalOpen = Boolean($("bottomTerminalDock")?.classList.contains("open"));
  termBtn?.classList.toggle("active", terminalOpen);
  termBtn?.classList.toggle("terminal-icon-flipped", terminalOpen);
  termBtn?.setAttribute("aria-expanded", terminalOpen ? "true" : "false");
}

function setLayoutSidebarOpen(open) {
  if (!elLayoutSidebar || !elLayoutSidebarOverlay) return;
  elLayoutSidebar.classList.toggle("open", open);
  elLayoutSidebarOverlay.classList.toggle("hidden", !open);
  if (open) {
    const mode = elLayoutSidebar.dataset.mode || "timeline";
    if (mode === "timeline") renderLayoutSidebarProjects();
  }
  syncBookChrome();
}

function toggleLayoutSidebar() {
  if (!elLayoutSidebar) return;
  const open = elLayoutSidebar.classList.contains("open");
  const mode = elLayoutSidebar.dataset.mode || "timeline";
  if (open && mode === "timeline") {
    setLayoutSidebarOpen(false);
    return;
  }
  if (open && mode === "explorer") {
    applyLayoutSidebarMode("timeline");
    renderLayoutSidebarProjects();
    syncBookChrome();
    return;
  }
  applyLayoutSidebarMode("timeline");
  setLayoutSidebarOpen(true);
}

function toggleExplorerBookSidebar() {
  if (!elLayoutSidebar) return;
  const open = elLayoutSidebar.classList.contains("open");
  const explorer = elLayoutSidebar.dataset.mode === "explorer";
  if (open && explorer) {
    setLayoutSidebarOpen(false);
    return;
  }
  elLayoutSidebar.dataset.explorerSubview = EXPLORER_SUB_SIMPLE;
  applyLayoutSidebarMode("explorer");
  setLayoutSidebarOpen(true);
}

function openWelcomeFromBook() {
  setLayoutSidebarOpen(false);
  setAccountSidebar(false);
  setCommitPanelOpen(false);
  closeAllAppMenus();
  collapseTitleSearchPop();
  const home = $("viewHome");
  home?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  try {
    home?.querySelector(".welcome-brand-block")?.scrollIntoView({ block: "center", behavior: "smooth" });
  } catch {
    /* ignore */
  }
  commitStatus.textContent = "Home — open vault, web, or new commit below.";
  syncBookChrome();
}

function pushTerminalEvent(kind, text) {
  terminalEvents.push({
    at: new Date().toLocaleTimeString([], { hour12: false }),
    kind: kind || "info",
    text: String(text || ""),
  });
  if (terminalEvents.length > 120) terminalEvents.splice(0, terminalEvents.length - 120);
}

function pushTerminalShellOutput(text) {
  const chunk = String(text || "");
  if (!chunk) return;
  for (const ln of chunk.split(/\r?\n/)) {
    terminalShellLines.push(ln);
  }
  if (terminalShellLines.length > 600) terminalShellLines.splice(0, terminalShellLines.length - 600);
}

function computeBottomProblems() {
  const out = [];
  if (!state.token) out.push({ severity: "error", title: "Auth", text: "Not signed in. Commit pushes cannot reach Chronicle." });
  if (!state.projectId) out.push({ severity: "warn", title: "Vault", text: "No active vault tab. Open a vault to version 3D/2D states." });
  if (!state.folderPath) out.push({ severity: "warn", title: "Folder", text: "No linked folder path. Bind a folder for local scan + OOO metadata." });
  if (!terminalRunning) out.push({ severity: "info", title: "Terminal", text: "Shell is not running. Open Terminal tab and start a new shell (+)." });
  if (Array.isArray(state.importWizard?.warnings) && state.importWizard.warnings.length) {
    out.push({
      severity: "warn",
      title: "Import mapping",
      text: `${state.importWizard.warnings.length} mapping warning(s) in current import wizard.`,
    });
  }
  return out;
}

function updateBottomProblemBadges() {
  const probs = computeBottomProblems();
  const errs = probs.filter((p) => p.severity === "error").length;
  const warns = probs.filter((p) => p.severity === "warn").length;
  const errEl = $("statusErrCount");
  const warnEl = $("statusWarnCount");
  if (errEl) errEl.textContent = String(errs);
  if (warnEl) warnEl.textContent = String(warns);
}

function renderBottomProblemsHtml() {
  const probs = computeBottomProblems();
  if (!probs.length) {
    return `<div class="terminal-panel-item terminal-panel-item--info"><div class="terminal-panel-title">Healthy</div><div class="terminal-panel-text">No active problems for current vault workflow.</div></div>`;
  }
  return `<div class="terminal-panel-list">${probs
    .map(
      (p) =>
        `<div class="terminal-panel-item terminal-panel-item--${escapeHtml(p.severity)}"><div class="terminal-panel-title">${escapeHtml(p.title)}</div><div class="terminal-panel-text">${escapeHtml(p.text)}</div></div>`
    )
    .join("")}</div>`;
}

function renderBottomOutputHtml() {
  const logs = terminalEvents.length
    ? terminalEvents
        .slice(-50)
        .map(
          (e) =>
            `<div class="terminal-panel-item terminal-panel-item--${escapeHtml(e.kind)}"><div class="terminal-panel-title">${escapeHtml(e.at)} · ${escapeHtml(
              e.kind
            )}</div><div class="terminal-panel-text">${escapeHtml(e.text)}</div></div>`
        )
        .join("")
    : `<div class="terminal-panel-item terminal-panel-item--info"><div class="terminal-panel-title">Output</div><div class="terminal-panel-text">No events yet.</div></div>`;
  return `<div class="terminal-panel-list">${logs}</div>`;
}

function renderBottomPortsHtml() {
  const base = terminalWebBase || "not configured";
  const rows = [
    ["Web/API origin", base],
    ["Desktop auth start", `${base === "not configured" ? "—" : `${base}/api/desktop/auth/start`}`],
    ["Desktop auth exchange", `${base === "not configured" ? "—" : `${base}/api/desktop/auth/exchange`}`],
    ["Vault projects API", `${base === "not configured" ? "—" : `${base}/api/projects`}`],
    ["Local linked folder", state.folderPath || "not linked"],
    ["Active vault id", state.projectId || "none"],
  ];
  return `<div class="terminal-panel-list">${rows
    .map(
      ([k, v]) =>
        `<div class="terminal-panel-item terminal-panel-item--info"><div class="terminal-panel-title">${escapeHtml(
          k
        )}</div><div class="terminal-panel-text">${escapeHtml(v)}</div></div>`
    )
    .join("")}</div>`;
}

function refreshBottomTabButtons() {
  document.querySelectorAll(".bottom-terminal-tab[data-terminal-tab]").forEach((btn) => {
    const active = btn.dataset.terminalTab === terminalActiveTab;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
}

function ensureBottomTerminalUi() {
  const body = $("bottomTerminalBody");
  if (!body) return;
  if (terminalActiveTab !== "terminal") {
    terminalBooted = false;
    terminalOutputEl = null;
    terminalInputEl = null;
    if (terminalActiveTab === "problems") body.innerHTML = renderBottomProblemsHtml();
    else if (terminalActiveTab === "output") body.innerHTML = renderBottomOutputHtml();
    else body.innerHTML = renderBottomPortsHtml();
    return;
  }
  if (terminalBooted && terminalOutputEl && terminalInputEl) return;
  body.innerHTML = "";
  const shell = document.createElement("div");
  shell.className = "terminal-view-shell";
  const out = document.createElement("pre");
  out.className = "terminal-output";
  out.textContent = terminalShellLines.length ? `${terminalShellLines.join("\n")}\n` : "Starting shell...\n";
  const prompt = document.createElement("div");
  prompt.className = "bottom-terminal-prompt";
  prompt.innerHTML = `PS <span class="path-dim">terminal</span>&gt; `;
  const input = document.createElement("input");
  input.type = "text";
  input.className = "terminal-input";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", "Terminal command input");
  prompt.appendChild(input);
  shell.appendChild(out);
  shell.appendChild(prompt);
  body.appendChild(shell);
  terminalOutputEl = out;
  terminalInputEl = input;
  terminalBooted = true;
  input.addEventListener("keydown", async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const cmd = input.value || "";
    if (!cmd.trim()) return;
    input.value = "";
    appendBottomTerminalOutput(`> ${cmd}\n`, "info");
    const api = window.esiDesktopApi;
    if (!api?.terminalInput) return;
    await api.terminalInput({ data: `${cmd}\r\n` }).catch(() => null);
  });
}

function appendBottomTerminalOutput(text, kind = "info") {
  pushTerminalShellOutput(text);
  pushTerminalEvent(kind, text);
  ensureBottomTerminalUi();
  if (!terminalOutputEl || terminalActiveTab !== "terminal") return;
  terminalOutputEl.textContent += String(text || "");
  const body = $("bottomTerminalBody");
  if (body) body.scrollTop = body.scrollHeight;
}

function setBottomTerminalTab(tab) {
  const next = ["problems", "output", "terminal", "ports"].includes(tab) ? tab : "terminal";
  terminalActiveTab = next;
  refreshBottomTabButtons();
  ensureBottomTerminalUi();
  if (next === "terminal") terminalInputEl?.focus();
}

async function ensureBottomTerminalRunning() {
  ensureBottomTerminalUi();
  if (terminalRunning) return;
  const api = window.esiDesktopApi;
  if (!api?.terminalStart) {
    appendBottomTerminalOutput("[terminal] API unavailable in this build.\n");
    return;
  }
  const cwd = state.folderPath || null;
  const started = await api.terminalStart({ cwd }).catch((e) => ({
    error: String(e?.message || e),
  }));
  if (started?.error) {
    appendBottomTerminalOutput(`[terminal] Failed to start shell: ${started.error}\n`, "error");
    return;
  }
  terminalRunning = true;
}

function setBottomTerminalOpen(open) {
  const dock = $("bottomTerminalDock");
  if (!dock) return;
  const on = Boolean(open);
  dock.classList.toggle("open", on);
  dock.setAttribute("aria-hidden", on ? "false" : "true");
  if (on) {
    updateBottomProblemBadges();
    void ensureBottomTerminalRunning().then(() => {
      terminalInputEl?.focus();
    });
  }
  try {
    localStorage.setItem(LS_BOTTOM_TERMINAL, on ? "1" : "0");
  } catch {
    /* ignore */
  }
  syncBookChrome();
}

function toggleBottomTerminal() {
  const dock = $("bottomTerminalDock");
  setBottomTerminalOpen(!dock?.classList.contains("open"));
}

function loadBottomTerminalPreference() {
  try {
    if (localStorage.getItem(LS_BOTTOM_TERMINAL) === "1") setBottomTerminalOpen(true);
  } catch {
    /* ignore */
  }
}

function bindBottomTerminalRuntime() {
  const api = window.esiDesktopApi;
  if (!api) return;
  if (typeof api.onTerminalReady === "function") {
    api.onTerminalReady((payload) => {
      terminalRunning = true;
      const shell = payload?.shell || "shell";
      const cwd = payload?.cwd || "";
      const shellLabel = $("bottomTerminalShellLabel");
      if (shellLabel) shellLabel.textContent = shell.replace(/^.*[\\/]/, "").replace(/\.exe$/i, "");
      updateBottomProblemBadges();
      appendBottomTerminalOutput(`[terminal] ${shell} ready${cwd ? ` @ ${cwd}` : ""}\n`);
    });
  }
  if (typeof api.onTerminalData === "function") {
    api.onTerminalData((payload) => {
      appendBottomTerminalOutput(payload?.data || "");
    });
  }
  if (typeof api.onTerminalExit === "function") {
    api.onTerminalExit((payload) => {
      terminalRunning = false;
      updateBottomProblemBadges();
      const code = payload?.code;
      appendBottomTerminalOutput(`\n[terminal] exited${code == null ? "" : ` (${code})`}\n`, "warn");
    });
  }
}

function applyCommitPanelWidthFromStorage() {
  const main = $("workspaceMain");
  if (!main) return;
  try {
    const v = localStorage.getItem(LS_COMMIT_PANEL_WIDTH_PX);
    if (v != null && v !== "") {
      const n = parseInt(v, 10);
      if (!Number.isNaN(n)) {
        const clamped = Math.min(COMMIT_PANEL_W_MAX, Math.max(COMMIT_PANEL_W_MIN, n));
        main.style.setProperty("--commit-panel-width", `${clamped}px`);
        return;
      }
    }
  } catch {
    /* ignore */
  }
  main.style.removeProperty("--commit-panel-width");
}

function applyBottomTerminalHeightFromStorage() {
  const dock = $("bottomTerminalDock");
  if (!dock) return;
  try {
    const v = localStorage.getItem(LS_BOTTOM_TERMINAL_HEIGHT_PX);
    if (v != null && v !== "") {
      const n = parseInt(v, 10);
      if (!Number.isNaN(n)) {
        const maxH = Math.min(BOTTOM_TERM_H_MAX, Math.floor(window.innerHeight * 0.72));
        const clamped = Math.min(maxH, Math.max(BOTTOM_TERM_H_MIN, n));
        dock.style.setProperty("--bottom-terminal-height", `${clamped}px`);
        return;
      }
    }
  } catch {
    /* ignore */
  }
  dock.style.removeProperty("--bottom-terminal-height");
}

function initPanelResizers() {
  const main = $("workspaceMain");
  const panel = $("commitSidePanel");
  const handle = $("commitSideResizeHandle");
  const dock = $("bottomTerminalDock");
  const termHandle = $("bottomTerminalResizeHandle");
  /** Matches `.commit-workspace-splitter` width when open (between panel and center). */
  const COMMIT_SPLITTER_PX = 12;

  if (handle && main && panel) {
    handle.addEventListener(
      "mousedown",
      (e) => {
        if (!panel.classList.contains("open")) return;
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();

        const overlay = document.createElement("div");
        overlay.className = "panel-resize-overlay";
        overlay.style.cursor = "col-resize";
        document.body.appendChild(overlay);

        document.body.classList.add("is-resizing-commit-panel");
        panel.classList.add("commit-resizing");
        document.body.style.userSelect = "none";

        let ended = false;
        const onMove = (ev) => {
          const rect = main.getBoundingClientRect();
          const dockRight = main.classList.contains("commit-dock-right");
          const maxW = Math.min(COMMIT_PANEL_W_MAX, Math.floor(rect.width * 0.58));
          let w = dockRight
            ? rect.right - ev.clientX - COMMIT_SPLITTER_PX / 2
            : ev.clientX - rect.left - COMMIT_SPLITTER_PX / 2;
          w = Math.min(maxW, Math.max(COMMIT_PANEL_W_MIN, w));
          main.style.setProperty("--commit-panel-width", `${Math.round(w)}px`);
        };

        const cleanup = () => {
          if (ended) return;
          ended = true;
          if (overlay.parentNode) overlay.remove();
          window.removeEventListener("mousemove", onMove, true);
          window.removeEventListener("mouseup", onUp, true);
          window.removeEventListener("blur", onBlur);
          panel.classList.remove("commit-resizing");
          document.body.classList.remove("is-resizing-commit-panel");
          document.body.style.userSelect = "";
          try {
            const w = panel.getBoundingClientRect().width;
            if (w >= COMMIT_PANEL_W_MIN && panel.classList.contains("open")) {
              localStorage.setItem(LS_COMMIT_PANEL_WIDTH_PX, String(Math.round(w)));
            }
          } catch {
            /* ignore */
          }
        };

        function onUp() {
          cleanup();
        }

        function onBlur() {
          cleanup();
        }

        window.addEventListener("mousemove", onMove, true);
        window.addEventListener("mouseup", onUp, true);
        window.addEventListener("blur", onBlur);
      },
      true
    );
  }

  if (termHandle && dock) {
    termHandle.addEventListener(
      "mousedown",
      (e) => {
        if (!dock.classList.contains("open")) return;
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();

        const overlay = document.createElement("div");
        overlay.className = "panel-resize-overlay";
        overlay.style.cursor = "row-resize";
        document.body.appendChild(overlay);

        document.body.classList.add("is-resizing-bottom-terminal");
        dock.classList.add("bottom-terminal-resizing");
        document.body.style.userSelect = "none";

        let ended = false;
        const onMove = (ev) => {
          const maxH = Math.min(BOTTOM_TERM_H_MAX, Math.floor(window.innerHeight * 0.72));
          let h = window.innerHeight - ev.clientY;
          h = Math.min(maxH, Math.max(BOTTOM_TERM_H_MIN, h));
          dock.style.setProperty("--bottom-terminal-height", `${Math.round(h)}px`);
        };

        const cleanup = () => {
          if (ended) return;
          ended = true;
          if (overlay.parentNode) overlay.remove();
          window.removeEventListener("mousemove", onMove, true);
          window.removeEventListener("mouseup", onUp, true);
          window.removeEventListener("blur", onBlur);
          dock.classList.remove("bottom-terminal-resizing");
          document.body.classList.remove("is-resizing-bottom-terminal");
          document.body.style.userSelect = "";
          try {
            const h = dock.getBoundingClientRect().height;
            if (h >= BOTTOM_TERM_H_MIN && dock.classList.contains("open")) {
              localStorage.setItem(LS_BOTTOM_TERMINAL_HEIGHT_PX, String(Math.round(h)));
            }
          } catch {
            /* ignore */
          }
        };

        function onUp() {
          cleanup();
        }

        function onBlur() {
          cleanup();
        }

        window.addEventListener("mousemove", onMove, true);
        window.addEventListener("mouseup", onUp, true);
        window.addEventListener("blur", onBlur);
      },
      true
    );
  }

  window.addEventListener("resize", () => {
    try {
      if (localStorage.getItem(LS_BOTTOM_TERMINAL_HEIGHT_PX)) applyBottomTerminalHeightFromStorage();
    } catch {
      /* ignore */
    }
  });
}

function renderLayoutSidebarProjects() {
  const list = elLayoutSidebarProjectsList;
  if (!list) return;
  list.innerHTML = "";

  if (!state.token) {
    const p = document.createElement("p");
    p.className = "tm-empty";
    p.textContent = "Sign in to load vaults.";
    list.appendChild(p);
    return;
  }

  if (state.projects.length === 0) {
    const p = document.createElement("p");
    p.className = "tm-empty";
    p.textContent = "No vaults yet. Create one on the web.";
    list.appendChild(p);
    return;
  }

  for (const p of state.projects) {
    const div = document.createElement("div");
    div.className = `tm-item tm-item--with-actions${p.id === state.projectId ? " active" : ""}`;
    div.dataset.projectId = p.id;
    const title = p.title || "Untitled";
    const updated = p.updated_at ? new Date(p.updated_at).toLocaleDateString() : "";
    div.dataset.filterName = title.toLowerCase();
    div.dataset.filterMeta = `${p.id} ${updated}`.toLowerCase();
    const main = document.createElement("div");
    main.className = "tm-item-main";
    main.innerHTML = `<span class="tm-item-title">${escapeHtml(title)}</span><span class="tm-item-meta">${escapeHtml(updated)} · ${p.state_count ?? 0} states</span>`;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "tm-item-delete";
    del.title = "Delete vault";
    del.setAttribute("aria-label", "Delete vault");
    del.textContent = "×";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      void deleteWebProject(p.id);
    });
    div.appendChild(main);
    div.appendChild(del);
    div.addEventListener("click", () => {
      selectWebProject(p.id);
      setLayoutSidebarOpen(false);
    });
    list.appendChild(div);
  }
}

function populateMenuProjectList(container) {
  if (!container) return;
  container.innerHTML = "";
  if (!state.token || state.projects.length === 0) {
    const p = document.createElement("p");
    p.style.cssText = "padding:4px 14px 8px;font-size:11px;color:var(--dim);margin:0;";
    p.textContent = state.token ? "No vaults yet. Create one on the web." : "Sign in to list vaults.";
    container.appendChild(p);
    return;
  }
  for (const proj of state.projects.slice(0, 14)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "menu-item";
    btn.setAttribute("role", "menuitem");
    btn.dataset.action = "menu-pick-project";
    btn.dataset.projectId = proj.id;
    btn.textContent = proj.title || "Untitled";
    container.appendChild(btn);
  }
}

function setActiveLane(laneKey) {
  const sel = $("laneKey");
  if (!sel) return;
  const ok = [...sel.options].some((o) => o.value === laneKey);
  if (!ok) return;
  sel.value = laneKey;
  updateLaneStatus();
  saveDomToActiveTab();
}

function closeAllCommitTabsToOne() {
  saveDomToActiveTab();
  const lane = $("laneKey")?.value || "model";
  state.tabs = [
    {
      id: newTabId(),
      title: "New commit",
      snapshot: "",
      message: "",
      laneKey: lane,
      oooVersion: $("oooVersion")?.value || "moment",
    },
  ];
  state.activeTabId = state.tabs[0].id;
  persistState();
  loadActiveTabToDom();
  renderCommitTabs();
}

function getComposerTextarea() {
  return $("composerBody");
}

function findInComposer() {
  const ta = getComposerTextarea();
  if (!ta) return;
  const q = window.prompt("Find in commit note:", "");
  if (q == null || q === "") return;
  const i = ta.value.indexOf(q);
  if (i < 0) {
    window.alert("Not found.");
    return;
  }
  ta.focus();
  ta.setSelectionRange(i, i + q.length);
}

function replaceInComposer() {
  const ta = getComposerTextarea();
  if (!ta) return;
  const find = window.prompt("Find:", "");
  if (find == null || find === "") return;
  const rep = window.prompt("Replace with:", "");
  if (rep == null) return;
  if (!ta.value.includes(find)) {
    window.alert("Not found.");
    return;
  }
  ta.value = ta.value.split(find).join(rep);
  ta.focus();
  saveDomToActiveTab();
}

async function copyFromComposer() {
  const ta = getComposerTextarea();
  if (!ta) return;
  const s = ta.selectionStart ?? 0;
  const e = ta.selectionEnd ?? 0;
  const slice = s !== e ? ta.value.slice(s, e) : ta.value;
  try {
    await navigator.clipboard.writeText(slice);
  } catch {
    window.alert("Copy failed.");
  }
}

async function cutFromComposer() {
  const ta = getComposerTextarea();
  if (!ta) return;
  const s = ta.selectionStart ?? 0;
  const e = ta.selectionEnd ?? 0;
  if (s === e) {
    await copyFromComposer();
    return;
  }
  const slice = ta.value.slice(s, e);
  try {
    await navigator.clipboard.writeText(slice);
    ta.value = ta.value.slice(0, s) + ta.value.slice(e);
    ta.setSelectionRange(s, s);
    saveDomToActiveTab();
  } catch {
    window.alert("Cut failed.");
  }
}

async function pasteIntoComposer() {
  const ta = getComposerTextarea();
  if (!ta) return;
  try {
    const text = await navigator.clipboard.readText();
    const s = ta.selectionStart ?? 0;
    const e = ta.selectionEnd ?? 0;
    ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
    const pos = s + text.length;
    ta.setSelectionRange(pos, pos);
    ta.focus();
    saveDomToActiveTab();
  } catch {
    window.alert("Paste failed.");
  }
}

function selectAllComposer() {
  const ta = getComposerTextarea();
  if (!ta) return;
  ta.focus();
  ta.select();
}

function revealProjectInSidebar() {
  if (!state.projectId) return;
  setAccountSidebar(true);
  requestAnimationFrame(() => {
    const esc =
      typeof CSS !== "undefined" && CSS.escape
        ? CSS.escape(state.projectId)
        : String(state.projectId).replace(/"/g, '\\"');
    const el = elProjectList.querySelector(`[data-project-id="${esc}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}

async function showAboutDesktop() {
  let v = "—";
  try {
    if (typeof window.esiDesktopApi.getAppVersion === "function") {
      v = await window.esiDesktopApi.getAppVersion();
    }
  } catch {
    /* ignore */
  }
  window.alert(
    `Esi Desktop ${v}\n\n2D/3D time machine versioning for design.\n\nAccount and team settings live on the web app.`
  );
}

function showShortcutsHelp() {
  window.alert(
    [
      "Keyboard shortcuts",
      "",
      "Ctrl+Z / Ctrl+Y — Undo / Redo (in commit note when focused)",
      "Ctrl+X / C / V — Cut / Copy / Paste",
      "Ctrl+A — Select all (in commit note)",
      "Ctrl+Enter / ⌘+Enter — Push commit (when enabled)",
      "",
      "Commit note: start a line with /help, /ooo, /lane, /2d, /3d then Enter",
      "(blocked/stub commands are documented in docs/COMMANDS.md).",
      "",
      "Title bar: + new commit, panels, search recent vaults on home.",
    ].join("\n")
  );
}

function openAppMenu(trigger, panel) {
  if (!trigger || !panel) return;
  const wasHidden = panel.classList.contains("hidden");
  closeAllAppMenus();
  if (wasHidden) {
    if (panel.id === "menuPanelFile") populateMenuProjectList($("menuFileRecent"));
    if (panel.id === "menuPanelTimeline") populateMenuProjectList($("menuTimelineProjects"));
    syncMenuDisabledStates();
    panel.classList.remove("hidden");
    panel.setAttribute("aria-hidden", "false");
    trigger.setAttribute("aria-expanded", "true");
  }
}

function dispatchAppMenuAction(action, el) {
  switch (action) {
    case "file-new-commit-tab":
      closeAllAppMenus();
      openCommitPanel(true);
      break;
    case "file-new-project":
      closeAllAppMenus();
      openCreateProjectModal();
      break;
    case "file-open-folder":
      closeAllAppMenus();
      triggerFolderPicker();
      break;
    case "file-open-web-project":
      closeAllAppMenus();
      handleTileHistory();
      break;
    case "file-close-tab":
      closeAllAppMenus();
      if (state.tabs.length > 1) closeTab(state.activeTabId);
      break;
    case "file-close-all-tabs":
      closeAllAppMenus();
      closeAllCommitTabsToOne();
      break;
    case "file-sign-out":
      closeAllAppMenus();
      if (state.token) resetToSignIn();
      break;
    case "file-quit":
      closeAllAppMenus();
      if (typeof window.esiDesktopApi.appQuit === "function") window.esiDesktopApi.appQuit();
      break;
    case "menu-pick-project": {
      const id = el?.dataset?.projectId;
      if (id) {
        selectWebProject(id);
        closeAllAppMenus();
        setAccountSidebar(false);
      }
      break;
    }
    case "edit-undo":
      closeAllAppMenus();
      getComposerTextarea()?.focus();
      document.execCommand("undo");
      saveDomToActiveTab();
      break;
    case "edit-redo":
      closeAllAppMenus();
      getComposerTextarea()?.focus();
      document.execCommand("redo");
      saveDomToActiveTab();
      break;
    case "edit-cut":
      closeAllAppMenus();
      getComposerTextarea()?.focus();
      cutFromComposer();
      break;
    case "edit-copy":
      closeAllAppMenus();
      getComposerTextarea()?.focus();
      copyFromComposer();
      break;
    case "edit-paste":
      closeAllAppMenus();
      pasteIntoComposer();
      break;
    case "edit-select-all":
      closeAllAppMenus();
      selectAllComposer();
      break;
    case "sel-select-all":
      closeAllAppMenus();
      selectAllComposer();
      break;
    case "edit-find":
      closeAllAppMenus();
      findInComposer();
      break;
    case "edit-replace":
      closeAllAppMenus();
      replaceInComposer();
      break;
    case "sel-lane":
      closeAllAppMenus();
      if (el?.dataset?.lane) setActiveLane(el.dataset.lane);
      break;
    case "sel-focus-project":
      closeAllAppMenus();
      revealProjectInSidebar();
      break;
    case "view-toggle-terminal":
      closeAllAppMenus();
      toggleBottomTerminal();
      break;
    case "view-welcome-home":
      closeAllAppMenus();
      openWelcomeFromBook();
      break;
    case "view-dock-left":
      closeAllAppMenus();
      localStorage.setItem(LS_COMMIT_DOCK, "left");
      applyCommitDockSide();
      break;
    case "view-dock-right":
      closeAllAppMenus();
      localStorage.setItem(LS_COMMIT_DOCK, "right");
      applyCommitDockSide();
      break;
    case "view-zoom-in":
      closeAllAppMenus();
      window.esiDesktopApi.adjustZoom?.(0.5);
      break;
    case "view-zoom-out":
      closeAllAppMenus();
      window.esiDesktopApi.adjustZoom?.(-0.5);
      break;
    case "view-zoom-reset":
      closeAllAppMenus();
      window.esiDesktopApi.resetZoom?.();
      break;
    case "go-back":
      closeAllAppMenus();
      setCommitPanelOpen(false);
      break;
    case "go-forward":
      closeAllAppMenus();
      if (state.token) openCommitPanel(false);
      break;
    case "go-web-project":
      closeAllAppMenus();
      handleTileHistory();
      break;
    case "go-web-home":
      closeAllAppMenus();
      openWebAppEntry();
      break;
    case "commit-new":
      closeAllAppMenus();
      openCommitPanel(true);
      break;
    case "commit-open-panel":
      closeAllAppMenus();
      openCommitPanel(false);
      break;
    case "commit-submit":
      closeAllAppMenus();
      handleCreateCommit();
      break;
    case "commit-lane":
      closeAllAppMenus();
      if (el?.dataset?.lane) setActiveLane(el.dataset.lane);
      openCommitPanel(false);
      break;
    case "commit-attach-primary":
      closeAllAppMenus();
      $("primaryFile")?.click();
      break;
    case "commit-attach-preview":
      closeAllAppMenus();
      $("previewFile")?.click();
      break;
    case "commit-clear": {
      closeAllAppMenus();
      const ta = getComposerTextarea();
      if (ta) {
        ta.value = "";
        saveDomToActiveTab();
      }
      break;
    }
    case "tl-refresh":
      closeAllAppMenus();
      refreshProjectList();
      break;
    case "tl-open-web":
      closeAllAppMenus();
      handleTileHistory();
      break;
    case "help-docs":
      closeAllAppMenus();
      openProjectOnWeb("/docs");
      break;
    case "help-shortcuts":
      closeAllAppMenus();
      showShortcutsHelp();
      break;
    case "help-whats-new":
      closeAllAppMenus();
      openProjectOnWeb("/changelog");
      break;
    case "help-issue":
      closeAllAppMenus();
      openProjectOnWeb("/support");
      break;
    case "help-about":
      closeAllAppMenus();
      showAboutDesktop();
      break;
    default:
      break;
  }
}

function initAppMenus() {
  document.querySelectorAll(".menu-root").forEach((root) => {
    const trigger = root.querySelector(".menubar-trigger");
    const panel = root.querySelector(".menu-panel");
    if (!trigger || !panel) return;
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      openAppMenu(trigger, panel);
    });
  });

  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest(".menu-root")) return;
      closeAllAppMenus();
    },
    true
  );

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllAppMenus();
  });

  document.querySelectorAll(".menu-panel").forEach((panel) => {
    panel.addEventListener("click", (e) => {
      const item = e.target.closest(".menu-item[data-action]");
      if (!item || item.disabled || item.classList.contains("menu-item-soon")) return;
      e.stopPropagation();
      dispatchAppMenuAction(item.dataset.action, item);
    });
  });
}

/** Title-bar search: Cursor-style pop on focus/click; hide while commit composer is focused */
function collapseTitleSearchPop() {
  const wrap = $("tbSearchWrap");
  const input = $("tbSearch");
  wrap?.classList.remove("is-popped");
  if (input && document.activeElement === input) input.blur();
}

function setTitleSearchComposerFocused(on) {
  const wrap = $("tbSearchWrap");
  const input = $("tbSearch");
  if (!wrap) return;
  wrap.classList.toggle("is-composer-mode", Boolean(on));
  if (on) {
    wrap.classList.remove("is-popped");
    input?.blur();
    closeAllAppMenus();
  }
}

/** `/command` on a line + Enter — status-only until backends exist (see commands-registry.js). */
function handleComposerSlashEnter(e) {
  const ta = $("composerBody");
  if (!ta || !document.getElementById("commitChrome")?.classList.contains("composer-ref")) return;
  const start = ta.selectionStart;
  const before = ta.value.slice(0, start);
  const lineStart = before.lastIndexOf("\n") + 1;
  const line = ta.value.slice(lineStart, start).trim();
  if (!line.startsWith("/")) return;
  const rest = line.slice(1).trim();
  const cmd = rest.split(/\s+/)[0] || "";
  if (!cmd) return;
  e.preventDefault();
  const R = window.ESI_COMMANDS;
  const low = cmd.toLowerCase();
  if (low === "help") {
    commitStatus.textContent =
      "Slash: /help · /ooo · /lane · /2d · /3d — blocked/stub = no or partial desktop backend. See docs/COMMANDS.md";
    return;
  }
  if (low === "ooo" || low === "version") {
    commitStatus.textContent =
      "OOO codenames: Moment, Echo, Trace, Snapshot, Chronicle — see docs/OOO.md";
    return;
  }
  if (low === "lane") {
    setLayoutSidebarOpen(false);
    openCommitPanel(false);
    setTimeout(() => $("laneKey")?.focus(), 80);
    commitStatus.textContent = R?.explorerMessage?.("lane") || "Pick a lane.";
    return;
  }
  if (low === "2d" || low === "3d") {
    commitStatus.textContent = R?.explorerMessage?.(low) || "";
    return;
  }
  commitStatus.textContent = `Unknown /${cmd} — try /help`;
}

function initExplorerSidebarUi() {
  const bindToggle = (btnId, sectionId) => {
    const btn = $(btnId);
    const section = $(sectionId);
    if (!btn || !section) return;
    btn.addEventListener("click", () => {
      section.classList.toggle("explorer-section--collapsed");
      const collapsed = section.classList.contains("explorer-section--collapsed");
      btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    });
  };
  bindToggle("explorerToggleNoFolder", "explorerSectionNoFolder");
  bindToggle("explorerToggleOutline", "explorerSectionOutline");
  bindToggle("explorerToggleTimeline", "explorerSectionTimeline");

  $("btnExplorerOpenFolder")?.addEventListener("click", () => triggerFolderPicker());
  $("btnExplorerImportFolder")?.addEventListener("click", () => void runImportFolderScanAndStage());
  $("btnExplorerCloneRepo")?.addEventListener("click", async () => {
    commitStatus.textContent = "Clone repository: use Git locally or open the web app for team repos.";
    await openWebAppEntry();
  });
  $("btnExplorerOpenWeb")?.addEventListener("click", () => handleTileHistory());
  $("btnExplorerDocs")?.addEventListener("click", () => openProjectOnWeb("/docs"));

  $("btnExplorerSubviewPrev")?.addEventListener("click", (e) => {
    e.stopPropagation();
    setExplorerSubview(EXPLORER_SUB_SIMPLE);
  });
  $("btnExplorerSubviewNext")?.addEventListener("click", (e) => {
    e.stopPropagation();
    setExplorerSubview(EXPLORER_SUB_FULL);
  });

  $("btnExplorerTimelineRefresh")?.addEventListener("click", () => {
    refreshProjectList();
    commitStatus.textContent = "Refreshed vaults from web.";
  });
  $("btnExplorerTimelineFilter")?.addEventListener("click", () => {
    commitStatus.textContent = "Lane filter on Chronicle: coming soon.";
  });
  $("btnExplorerTimelineMore")?.addEventListener("click", () => {
    commitStatus.textContent = "More Chronicle actions: open the vault on the web.";
  });

  document.querySelectorAll("#layoutSidebarPanelExplorer [data-explorer-cmd]").forEach((el) => {
    el.addEventListener("click", () => {
      const cmd = el.dataset.explorerCmd;
      const R = window.ESI_COMMANDS;
      const msg = R?.explorerMessage ? R.explorerMessage(cmd) : "";
      if (cmd === "lane") {
        setLayoutSidebarOpen(false);
        openCommitPanel(false);
        setTimeout(() => $("laneKey")?.focus(), 80);
        commitStatus.textContent = msg || "Pick a lane for this design commit.";
      } else if (cmd === "compare") {
        commitStatus.textContent = msg;
        handleTileHistory();
      } else if (cmd === "refresh") {
        refreshProjectList();
        commitStatus.textContent = msg || "Refreshed vaults.";
      } else if (cmd === "commit") {
        setLayoutSidebarOpen(false);
        openCommitPanel(false);
        commitStatus.textContent = msg || "Open commit panel.";
      } else if (msg) {
        commitStatus.textContent = msg;
      }
    });
  });

  window.ESI_COMMANDS?.applyExplorerStyles?.();
}

function initTitleSearchBehavior() {
  const wrap = $("tbSearchWrap");
  const input = $("tbSearch");
  if (!wrap || !input) return;

  wrap.addEventListener("focusin", () => {
    if (!wrap.classList.contains("is-composer-mode")) wrap.classList.add("is-popped");
  });
  wrap.addEventListener("focusout", () => {
    requestAnimationFrame(() => {
      if (!wrap.contains(document.activeElement)) wrap.classList.remove("is-popped");
    });
  });
  wrap.addEventListener("mousedown", (e) => {
    if (wrap.classList.contains("is-composer-mode")) return;
    if (e.target !== input) {
      e.preventDefault();
      input.focus({ preventScroll: true });
    }
  });
  document.addEventListener(
    "mousedown",
    (e) => {
      if (!wrap.classList.contains("is-popped")) return;
      if (wrap.contains(e.target)) return;
      collapseTitleSearchPop();
    },
    true
  );
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      collapseTitleSearchPop();
    }
  });

  $("composerBody")?.addEventListener("focus", () => setTitleSearchComposerFocused(true));
  $("composerBody")?.addEventListener("blur", () => setTitleSearchComposerFocused(false));
}

/** Bind before full bindUi() so an error elsewhere never leaves window chrome dead. */
function bindWindowControls() {
  const api = window.esiDesktopApi;
  const useCapture = true;
  $("winMin")?.addEventListener(
    "click",
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof api?.windowMinimize !== "function") return;
      void api.windowMinimize();
    },
    useCapture
  );
  $("winMax")?.addEventListener(
    "click",
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof api?.windowToggleMaximize !== "function") return;
      try {
        void api.windowToggleMaximize();
        await refreshTitlebarMaximizeState();
      } catch (err) {
        console.error("[esi-desktop] windowToggleMaximize", err);
      }
    },
    useCapture
  );
  $("winClose")?.addEventListener(
    "click",
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof api?.windowClose !== "function") return;
      void api.windowClose();
    },
    useCapture
  );
  document.querySelector(".titlebar-drag")?.addEventListener("dblclick", (e) => {
    e.preventDefault();
    if (typeof api?.windowToggleMaximize !== "function") return;
    void api.windowToggleMaximize();
    void refreshTitlebarMaximizeState();
  });
}

/** Home tiles — must bind even if other controls are missing from the DOM (bindUi used to throw and skip these). */
function bindWelcomeHomeActions() {
  $("welcomeCreateProject")?.addEventListener("click", () => openCreateProjectModal());
  $("welcomeLinkFolder")?.addEventListener("click", () => void triggerFolderPicker());
  $("welcomeImportFolder")?.addEventListener("click", () => void runImportFolderScanAndStage());
  $("welcomeOpenWeb")?.addEventListener("click", () => void openWebAppEntry());
  $("welcomeNewCommit")?.addEventListener("click", handleWelcomeNewCommit);
  $("welcomeOpenSettings")?.addEventListener("click", () => {
    alert("Settings: use the web app for account details. Desktop preferences (dock side, panel) are saved automatically.");
  });
  $("welcomeOpenHelp")?.addEventListener("click", async () => {
    await openWebAppEntry();
  });

  $("btnCreateProjectCancel")?.addEventListener("click", () => closeCreateProjectModal());
  $("btnCreateProjectSubmit")?.addEventListener("click", () => void submitCreateProject());
  bindVaultQuickSetupUi();
  $("createProjectVisRow")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".cp-vis-btn[data-vis]");
    if (!btn) return;
    const vis = $("createProjectVisibility");
    if (vis) vis.value = btn.dataset.vis || "private";
    updateCreateProjectVisButtons();
  });
  $("createProjectDescription")?.addEventListener("input", () => updateCreateProjectFormState());
  $("createProjectTitleInput")?.addEventListener("input", () => updateCreateProjectFormState());
}

/** One delegated listener survives toolbar re-renders; reads project id from data-project-id. */
function bindVaultEngagementClickDelegation() {
  const mount = $("vaultEngagementToolbar");
  if (!mount || mount.dataset.vaultEngDelegation === "1") return;
  mount.dataset.vaultEngDelegation = "1";
  mount.addEventListener("click", (ev) => {
    const t = ev.target;
    if (!(t instanceof Element)) return;
    const pid = mount.dataset.projectId || "";
    if (!pid) return;
    if (t.closest("#vaultEngStarBtn")) {
      ev.preventDefault();
      ev.stopPropagation();
      closeVaultEngMenus();
      void desktopToggleVaultStar(pid);
      return;
    }
    if (t.closest("#vaultEngStarMenuBtn")) {
      ev.stopPropagation();
      const m = $("vaultEngStarMenu");
      const wasHidden = m?.classList.contains("hidden");
      closeVaultEngMenus();
      if (m && wasHidden) m.classList.remove("hidden");
      return;
    }
    if (t.closest("#vaultEngStarMenuToggle")) {
      ev.stopPropagation();
      closeVaultEngMenus();
      void desktopToggleVaultStar(pid);
    }
  });
}

function bindUi() {
  bindVaultEngagementClickDelegation();
  bindWelcomeHomeActions();
  bindVaultRepoChromeUi();

  $("btnProjectTabBindFolder")?.addEventListener("click", () => void triggerFolderPicker());
  $("btnProjectTabImportFolder")?.addEventListener("click", () => void runImportFolderScanAndStage());
  $("btnProjectTabRefreshFolder")?.addEventListener("click", async () => {
    if (!centerStage.activeProjectId) return;
    await refreshProjectFolderPreview(centerStage.activeProjectId).catch(() => null);
  });
  $("readmeEditorCancel")?.addEventListener("click", () => {
    const pid = centerStage.activeProjectId;
    if (!pid) return;
    const ui = getProjectArtifactUi(pid);
    if (!ui.readmeEditorOpen) return;
    ui.readmeEditorOpen = false;
    syncReadmeEditorShell(pid);
    renderProjectTab(pid);
  });
  $("readmeEditorCommit")?.addEventListener("click", () => void commitReadmeEditorForActiveProject());
  $("readmeEditorTabEdit")?.addEventListener("click", () => setReadmeEditorTab("edit"));
  $("readmeEditorTabPreview")?.addEventListener("click", () => setReadmeEditorTab("preview"));
  $("readmeEditorTextarea")?.addEventListener("input", () => updateReadmePreviewFromTextarea());
  $("projectMapZoomIn")?.addEventListener("click", () => adjustActiveProjectMapZoom(0.12));
  $("projectMapZoomOut")?.addEventListener("click", () => adjustActiveProjectMapZoom(-0.12));
  $("projectMapZoomFit")?.addEventListener("click", () => fitActiveProjectMap());
  $("projectMapLaneFilter")?.addEventListener("change", (e) => {
    const pid = centerStage.activeProjectId;
    if (!pid) return;
    const view = getVaultMapView(pid);
    view.laneFilter = e?.target?.value || "all";
    rerenderActiveProjectMap();
  });
  $("projectMapSearch")?.addEventListener("input", (e) => {
    const pid = centerStage.activeProjectId;
    if (!pid) return;
    getVaultMapView(pid).searchQuery = e?.target?.value || "";
    const gtf = $("vaultRepoGoToFile");
    if (gtf && document.activeElement !== gtf) gtf.value = e?.target?.value || "";
    rerenderActiveProjectMap();
  });
  $("projectMapExpandAll")?.addEventListener("click", () => {
    const pid = centerStage.activeProjectId;
    if (!pid) return;
    const openLanes = [];
    document.querySelectorAll("#projectTabFolderList .vault-lane-details").forEach((d) => {
      d.open = true;
      const lane = d.dataset?.laneKey;
      if (lane) openLanes.push(lane);
    });
    getVaultMapView(pid).openLanes = [...new Set(openLanes)];
  });
  $("projectMapCollapseAll")?.addEventListener("click", () => {
    const pid = centerStage.activeProjectId;
    if (!pid) return;
    document.querySelectorAll("#projectTabFolderList .vault-lane-details").forEach((d) => {
      d.open = false;
    });
    getVaultMapView(pid).openLanes = [];
  });
  $("projectTabFolderList")?.addEventListener(
    "toggle",
    (e) => {
      const details = e.target?.closest?.(".vault-lane-details");
      const pid = centerStage.activeProjectId;
      if (!details || !pid) return;
      const lane = details.dataset?.laneKey;
      if (!lane) return;
      const view = getVaultMapView(pid);
      const lanes = new Set(view.openLanes || []);
      if (details.open) lanes.add(lane);
      else lanes.delete(lane);
      view.openLanes = [...lanes];
    },
    true
  );
  $("projectTabFolderList")?.addEventListener(
    "wheel",
    (e) => {
      if (!centerStage.activeProjectId) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      adjustActiveProjectMapZoom(e.deltaY < 0 ? 0.08 : -0.08);
    },
    { passive: false }
  );
  $("projectTabFolderList")?.addEventListener("click", (e) => {
    const row = e.target?.closest?.(".tm-tree-row");
    if (!row || !centerStage.activeProjectId) return;
    const p = row.dataset?.nodePath || "";
    if (!p) return;
    const pid = centerStage.activeProjectId;
    vaultSelectionByProjectId[pid] = p;
    const ui = getProjectArtifactUi(pid);
    if (ui.mapContentSplit) ui.tab = "content";
    rerenderActiveProjectMap();
  });
  $("projectTabInspector")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.(".vault-related-btn");
    if (!btn || !centerStage.activeProjectId) return;
    const p = btn.dataset?.relatedPath || "";
    if (!p) return;
    vaultSelectionByProjectId[centerStage.activeProjectId] = p;
    rerenderActiveProjectMap();
  });
  $("projectTabNextToContents")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.preferSetup = false;
    ui.shellPage = "contents";
    ui.tab = "map";
    rerenderActiveProjectMap();
  });
  $("btnProjectTabFolderSetup")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.preferSetup = true;
    rerenderActiveProjectMap();
  });
  $("projectTabNavMap")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.preferSetup = false;
    ui.shellPage = "contents";
    ui.mapContentSplit = false;
    ui.tab = "map";
    rerenderActiveProjectMap();
  });
  $("projectTabNavDrawings")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.preferSetup = false;
    ui.shellPage = "contents";
    ui.mapContentSplit = false;
    ui.tab = "drawings";
    rerenderActiveProjectMap();
  });
  $("projectTabNavContent")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.preferSetup = false;
    ui.shellPage = "contents";
    ui.mapContentSplit = false;
    ui.tab = "content";
    rerenderActiveProjectMap();
  });
  $("projectTabSplitMapContent")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.mapContentSplit = !ui.mapContentSplit;
    // When split is enabled, we're viewing both; keep Content as the current tab
    // so unsplitting behaves predictably.
    if (ui.mapContentSplit) {
      ui.tab = "content";
      ui.contentSplit = false;
    }
    rerenderActiveProjectMap();
  });
  elCenterStageSplitToggle?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.mapContentSplit = !ui.mapContentSplit;
    if (ui.mapContentSplit) {
      ui.tab = "content";
      ui.contentSplit = false;
    }
    rerenderActiveProjectMap();
  });
  $("projectSplitLeftNavMap")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.mapContentSplit = true;
    ui.tab = "map";
    rerenderActiveProjectMap();
  });
  $("projectSplitRightNavContent")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.mapContentSplit = true;
    ui.tab = "content";
    rerenderActiveProjectMap();
  });
  $("projectDrawingsSplitBtn")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.split = !ui.split;
    rerenderActiveProjectMap();
  });
  $("projectContentSplitBtn")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.contentSplit = !ui.contentSplit;
    rerenderActiveProjectMap();
  });
  $("projectDrawingsList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-drawing-path]");
    if (!btn || !centerStage.activeProjectId) return;
    const p = btn.dataset?.drawingPath || "";
    if (!p) return;
    getProjectArtifactUi(centerStage.activeProjectId).selectedDrawing = p;
    rerenderActiveProjectMap();
  });
  $("projectContentList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-content-path]");
    if (!btn || !centerStage.activeProjectId) return;
    const p = btn.dataset?.contentPath || "";
    if (!p) return;
    vaultSelectionByProjectId[centerStage.activeProjectId] = p;
    rerenderActiveProjectMap();
  });
  $("btnProjectTabOpenWeb")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    void openProjectOnWeb(`/projects/${centerStage.activeProjectId}`);
  });
  $("btnProjectTabCopyAddr")?.addEventListener("click", () => {
    const text = $("projectTabAddr")?.textContent || "";
    if (!text.trim()) return;
    void navigator.clipboard.writeText(text).then(() => {
      if (commitStatus) commitStatus.textContent = "Copied to clipboard.";
    });
  });

  $("btnAccountSidebar").addEventListener("click", () => setAccountSidebar(true));
  $("btnCloseAccountSidebar").addEventListener("click", () => setAccountSidebar(false));

  initAppMenus();
  initTitleSearchBehavior();
  elTbLayout?.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    toggleLayoutSidebar();
  });
  $("tbBookHome")?.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleBottomTerminal();
  });
  document.querySelectorAll(".bottom-terminal-tab[data-terminal-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setBottomTerminalTab(btn.dataset.terminalTab || "terminal");
    });
  });
  $("btnBottomTerminalClose")?.addEventListener("click", () => setBottomTerminalOpen(false));
  $("btnBottomTerminalCollapse")?.addEventListener("click", () => setBottomTerminalOpen(false));
  $("btnBottomTerminalKill")?.addEventListener("click", async () => {
    await window.esiDesktopApi?.terminalKill?.().catch(() => null);
    terminalRunning = false;
    updateBottomProblemBadges();
    if (terminalOutputEl) terminalOutputEl.textContent = "";
    appendBottomTerminalOutput("[terminal] shell stopped.\n", "warn");
  });
  $("btnBottomTerminalNew")?.addEventListener("click", async () => {
    setBottomTerminalTab("terminal");
    await window.esiDesktopApi?.terminalKill?.().catch(() => null);
    terminalRunning = false;
    await ensureBottomTerminalRunning();
    terminalInputEl?.focus();
  });
  $("tbBookExplorer")?.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleExplorerBookSidebar();
  });
  initExplorerSidebarUi();
  $("btnLayoutSidebarClose")?.addEventListener("click", () => setLayoutSidebarOpen(false));
  elLayoutSidebarOverlay?.addEventListener("click", () => setLayoutSidebarOpen(false));

  elBtnLayoutNewCommit?.addEventListener("click", () => {
    setLayoutSidebarOpen(false);
    openCommitPanel(true);
  });

  elLayoutSidebarSearchProjects?.addEventListener("input", () => {
    const q = (elLayoutSidebarSearchProjects.value || "").trim().toLowerCase();
    elLayoutSidebarProjectsList?.querySelectorAll(".tm-item").forEach((row) => {
      const name = row.dataset.filterName || "";
      const meta = row.dataset.filterMeta || "";
      row.classList.toggle("hidden", Boolean(q) && !name.includes(q) && !meta.includes(q));
    });
  });

  document.querySelectorAll("#layoutSidebar [data-lane]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const laneKey = btn.dataset.lane;
      if (!laneKey) return;
      setLayoutSidebarOpen(false);
      setActiveLane(laneKey);
      openCommitPanel(false);
    });
  });

  document.addEventListener("mousedown", (e) => {
    if (!elLayoutSidebar?.classList.contains("open")) return;
    if (e.target.closest("#layoutSidebar")) return;
    if (e.target.closest("#tbLayout")) return;
    if (e.target.closest("#tbBookHome")) return;
    if (e.target.closest("#tbBookExplorer")) return;
    setLayoutSidebarOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if ($("bottomTerminalDock")?.classList.contains("open")) {
      setBottomTerminalOpen(false);
      return;
    }
    if (!elLayoutSidebar?.classList.contains("open")) return;
    setLayoutSidebarOpen(false);
  });
  $("tbNewCommit").addEventListener("click", () => openCommitPanel(true));
  $("btnSidebarNewCommit").addEventListener("click", () => {
    setAccountSidebar(false);
    if (!state.token) {
      void sidebarStartSignInFlow();
      return;
    }
    openCommitPanel(true);
  });

  $("btnHeaderTabAdd").addEventListener("click", () => addCommitTab());
  $("btnDockCommitSide")?.addEventListener("click", () => toggleCommitDockSide());
  $("btnTabClosePane").addEventListener("click", () => {
    saveDomToActiveTab();
    setCommitPanelOpen(false);
  });
  $("btnHeaderTabHistory").addEventListener("click", () => handleTileHistory());
  $("btnHeaderTabMore")?.addEventListener("click", () => {
    alert("More actions: coming soon (open web, settings).");
  });

  $("btnLocalScope")?.addEventListener("click", () => triggerFolderPicker());
  $("btnMicStub")?.addEventListener("click", () => {
    /* voice — future */
  });

  $("btnEchoVersions")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const panel = $("echoVersionsPanel");
    const btn = $("btnEchoVersions");
    if (!panel || !btn) return;
    panel.classList.toggle("hidden");
    btn.setAttribute("aria-expanded", String(!panel.classList.contains("hidden")));
  });
  document.addEventListener("click", (e) => {
    const panel = $("echoVersionsPanel");
    const btn = $("btnEchoVersions");
    if (!panel || panel.classList.contains("hidden")) return;
    if (e.target.closest("#btnEchoVersions") || e.target.closest("#echoVersionsPanel")) return;
    panel.classList.add("hidden");
    btn?.setAttribute("aria-expanded", "false");
  });

  $("btnComposerUndoAll")?.addEventListener("click", () => {
    const body = $("composerBody");
    if (body) body.value = "";
    saveDomToActiveTab();
    syncComposerTextareaHeight();
    $("composerBody")?.focus();
  });
  $("btnComposerKeepAll")?.addEventListener("click", () => {
    saveDomToActiveTab();
    const el = $("commitStatus");
    if (el) el.textContent = "Draft kept on this tab.";
    setTimeout(() => {
      if (el && el.textContent === "Draft kept on this tab.") el.textContent = "";
    }, 2500);
  });
  $("btnComposerReview")?.addEventListener("click", () => {
    $("composerBody")?.focus();
    const el = $("commitStatus");
    if (el) el.textContent = "Review: check lane, files, and Echo — then push ↑";
    setTimeout(() => {
      if (el && el.textContent.startsWith("Review:")) el.textContent = "";
    }, 4000);
  });

  $("btnStartSignIn").addEventListener("click", () => void handleStartSignIn());
  $("btnSidebarSignIn").addEventListener("click", () => void sidebarStartSignInFlow());
  $("btnFinishDesktopConnect").addEventListener("click", () => void handleFinishDesktopConnect());
  $("btnRefreshVersion")?.addEventListener("click", refreshDesktopInfo);
  $("btnClaimPairing").addEventListener("click", handleClaimPairing);
  $("btnCreateCommit").addEventListener("click", handleCreateCommit);
  $("btnSignOut").addEventListener("click", resetToSignIn);
  $("btnImportCancel")?.addEventListener("click", closeImportModal);
  $("btnImportRescan")?.addEventListener("click", () => void runImportFolderScanAndStage());
  $("btnImportSeal")?.addEventListener("click", () => void handleImportSeal());

  $("btnOpenWeb").addEventListener("click", async () => {
    try {
      await openWebAppEntry();
    } catch (e) {
      commitStatus.textContent = `Open web failed: ${e?.message ?? e}`;
    }
  });

  $("btnRefreshProjects")?.addEventListener("click", () => void refreshProjectList());

  $("vaultForkCancelBtn")?.addEventListener("click", () => hideVaultForkModal());
  $("vaultForkModal")?.addEventListener("click", (e) => {
    if (e.target === $("vaultForkModal")) hideVaultForkModal();
  });
  $("vaultForkSubmitBtn")?.addEventListener("click", () => void submitVaultForkModal());

  $("vaultWatchCustomCancelBtn")?.addEventListener("click", () => hideVaultWatchCustomModal());
  $("vaultWatchCustomModal")?.addEventListener("click", (e) => {
    if (e.target === $("vaultWatchCustomModal")) hideVaultWatchCustomModal();
  });
  $("vaultWatchCustomSaveBtn")?.addEventListener("click", () => void submitVaultWatchCustomModal());

  $("statusFolderHint")?.addEventListener("click", () => void triggerFolderPicker());

  $("filesCountLabel")?.addEventListener("click", () => $("btnPickPrimary")?.click());
  $("btnChooseFolder").addEventListener("click", triggerFolderPicker);
  $("folderPicker").addEventListener("change", onFolderPicked);

  $("btnPickPrimary").addEventListener("click", () => $("primaryFile").click());
  $("btnPickPreview").addEventListener("click", () => $("previewFile").click());
  $("primaryFile").addEventListener("change", updateFilesCountLabel);
  $("previewFile").addEventListener("change", updateFilesCountLabel);

  $("laneKey").addEventListener("change", () => {
    updateLaneStatus();
    saveDomToActiveTab();
  });
  $("oooVersion")?.addEventListener("change", () => {
    saveDomToActiveTab();
  });

  $("composerBody")?.addEventListener("input", () => {
    saveDomToActiveTab();
    syncComposerTextareaHeight();
  });
  $("composerBody")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      const btn = $("btnCreateCommit");
      if (btn && !btn.disabled) handleCreateCommit();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      handleComposerSlashEnter(e);
    }
  });

  $("tbSearch")?.addEventListener("input", () => {
    const q = ($("tbSearch").value || "").trim().toLowerCase();
    document.querySelectorAll("#welcomeRecentList .welcome-recent-row").forEach((row) => {
      const name = (row.dataset.filterName || "").toLowerCase();
      const meta = (row.dataset.filterMeta || "").toLowerCase();
      row.classList.toggle("hidden", Boolean(q) && !name.includes(q) && !meta.includes(q));
    });
  });

  $("accountSearchProjects")?.addEventListener("input", () => {
    const q = ($("accountSearchProjects").value || "").trim().toLowerCase();
    elProjectList.querySelectorAll(".tm-item").forEach((row) => {
      const name = row.dataset.filterName || "";
      const meta = row.dataset.filterMeta || "";
      row.classList.toggle("hidden", Boolean(q) && !name.includes(q) && !meta.includes(q));
    });
  });

  elModalSignIn.addEventListener("click", (e) => {
    if (e.target === elModalSignIn) closeSignInModal();
  });

  $("tbNavBack").addEventListener("click", () => setCommitPanelOpen(false));
  $("tbNavFwd").addEventListener("click", () => {
    if (state.token) openCommitPanel(false);
  });

  $("btnTitlebarInvite")?.addEventListener("click", handleTitlebarInvite);
  $("btnTitlebarTeamChat")?.addEventListener("click", handleTitlebarTeamChat);

  initPanelResizers();
}

// --- Init ---
loadPersistedAuth();
loadPersistedProfile();
loadPersistedTabs();
bindWindowControls();
bindUi();
bindBottomTerminalRuntime();
setBottomTerminalTab("terminal");
updateBottomProblemBadges();
void window.esiDesktopApi
  ?.getWebBaseUrl?.()
  .then((base) => {
    terminalWebBase = String(base || "").replace(/\/+$/, "");
    if (terminalActiveTab === "ports") ensureBottomTerminalUi();
  })
  .catch(() => null);
renderProjectList();
syncProjectsToolbar();
void updateAccountBackendIndicator();
updateCollabTitlebarChrome();
loadBottomTerminalPreference();
applyBottomTerminalHeightFromStorage();

if (typeof window.esiDesktopApi?.onWindowMaximized === "function") {
  window.esiDesktopApi.onWindowMaximized((max) => setTitlebarMaximized(max));
}
refreshTitlebarMaximizeState();

if (typeof window.esiDesktopApi?.onComposerDraft === "function") {
  window.esiDesktopApi.onComposerDraft((text) => {
    if (typeof text !== "string" || !text.trim()) return;
    const body = $("composerBody");
    if (body) {
      body.value = text.trim();
      saveDomToActiveTab();
    }
    openCommitPanel(false);
    setTimeout(() => $("composerBody")?.focus(), 100);
  });
}
updateLaneStatus();
updateFilesCountLabel();
updateMomentsCount();
setStatusDraftFromFolder();
renderCommitTabs();
loadActiveTabToDom();
loadCommitPanelPreference();
// Product default: open on Home without commit split.
setCenterStageView("home");
setCommitPanelOpen(false);
void (async () => {
  const el = $("composerBuildStamp");
  if (typeof window.esiDesktopApi?.getAppVersion !== "function") {
    updateCollabTitlebarChrome();
    return;
  }
  try {
    const v = await window.esiDesktopApi.getAppVersion();
    desktopAppVersion = v;
    if (el) el.textContent = `UI ${v} · chat-style composer`;
  } catch {
    desktopAppVersion = null;
    if (el) el.textContent = "chat-style composer";
  }
  updateCollabTitlebarChrome();
})();
applyCommitDockSide();
applyCommitPanelWidthFromStorage();
refreshDesktopInfo();
void (async () => {
  await refreshWebProfile();
  updateAccountChrome();
  await refreshProjectList();
  startProjectsSyncLoop();
  await refreshOpenWebTooltips();
})();

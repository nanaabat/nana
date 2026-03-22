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
const COMMIT_PANEL_W_MIN = 280;
const COMMIT_PANEL_W_MAX = 560;
const BOTTOM_TERM_H_MIN = 120;
const BOTTOM_TERM_H_MAX = 720;
const PUSH_HISTORY_CAP = 80;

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

const state = {
  deviceId: getOrCreateDeviceId(),
  exchangeKey: null,
  token: null,
  userId: null,
  projectId: null,
  folderLabel: null,
  projects: [],
  tabs: [],
  activeTabId: null,
  pushHistory: [],
  webAppVersion: null,
  webAppReleaseDate: null,
  userDisplayName: null,
  userEmail: null,
};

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

async function refreshWebProfile() {
  if (!state.token) {
    state.userDisplayName = null;
    state.userEmail = null;
    persistProfile();
    return;
  }
  try {
    const res = await window.esiDesktopApi.fetchWebProfile?.({ token: state.token });
    if (res?.ok) {
      state.userDisplayName = res.displayName?.trim() || null;
      state.userEmail = res.email?.trim() || null;
      persistProfile();
    }
  } catch {
    /* keep cached labels */
  }
}

function accountStatusLabel() {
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
    return (await window.esiDesktopApi.getWebBaseUrl()) || "";
  } catch {
    return "";
  }
}

async function apiFetch(path, init = {}) {
  const base = await getWebBase();
  const url = `${base.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = { ...(init.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  return fetch(url, { ...init, headers });
}

async function refreshProjectList() {
  if (!state.token) {
    state.projects = [];
    renderProjectList();
    renderWelcomeRecent();
    renderLayoutSidebarProjects();
    return;
  }
  try {
    const res = await apiFetch("/api/projects", { method: "GET" });
    const data = await res.json().catch(() => []);
    if (!res.ok) throw new Error(data?.error || "Failed to list projects");
    state.projects = Array.isArray(data) ? data : [];
  } catch {
    state.projects = [];
  }
  renderProjectList();
  renderWelcomeRecent();
  renderLayoutSidebarProjects();
}

function renderWelcomeRecent() {
  const list = $("welcomeRecentList");
  if (!list) return;
  list.innerHTML = "";
  if (!state.token) {
    const div = document.createElement("div");
    div.className = "welcome-recent-empty";
    div.textContent =
      "Sign in to list your web projects here. Open the account rail (left), then Start sign-in.";
    list.appendChild(div);
    return;
  }
  if (state.projects.length === 0) {
    const div = document.createElement("div");
    div.className = "welcome-recent-empty";
    div.textContent = "No projects yet. Create one in the Esi web app — it will show up after refresh.";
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
    row.innerHTML = `<span class="wrp-name">${escapeHtml(title)}</span><span class="wrp-meta">${escapeHtml(meta)}</span>`;
    row.addEventListener("click", () => selectWebProject(p.id));
    list.appendChild(row);
  }
}

function renderProjectList() {
  elProjectList.innerHTML = "";
  if (!state.token) {
    const p = document.createElement("p");
    p.className = "tm-empty";
    p.textContent =
      "Sign in to load projects from the web app. The same list appears here and on esi web.";
    elProjectList.appendChild(p);
    syncMenuDisabledStates();
    return;
  }
  if (state.projects.length === 0) {
    const p = document.createElement("p");
    p.className = "tm-empty";
    p.textContent = "No projects yet. Create one on the web, then refresh.";
    elProjectList.appendChild(p);
    syncMenuDisabledStates();
    return;
  }
  for (const p of state.projects) {
    const div = document.createElement("div");
    div.className = `tm-item${p.id === state.projectId ? " active" : ""}`;
    div.dataset.projectId = p.id;
    const title = p.title || "Untitled";
    const updated = p.updated_at ? new Date(p.updated_at).toLocaleDateString() : "";
    div.dataset.filterName = title.toLowerCase();
    div.dataset.filterMeta = `${p.id} ${updated}`.toLowerCase();
    div.innerHTML = `<span class="tm-item-title">${escapeHtml(title)}</span><span class="tm-item-meta">${escapeHtml(updated)} · ${p.state_count ?? 0} states</span>`;
    div.addEventListener("click", () => selectWebProject(p.id));
    elProjectList.appendChild(div);
  }
  syncMenuDisabledStates();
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
}

async function refreshDesktopInfo() {
  try {
    const info = await window.esiDesktopApi.getInfo();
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
  if (v === null) setCommitPanelOpen(true);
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

function updateFilesCountLabel() {
  const primaryFile = $("primaryFile").files?.[0];
  const previewFile = $("previewFile").files?.[0];
  const n = (primaryFile ? 1 : 0) + (previewFile ? 1 : 0);
  const el = $("filesCountLabelText");
  if (el) {
    el.textContent = n === 0 ? "> 0 Files" : n === 1 ? "> 1 File" : `> ${n} Files`;
  }
}

function updateLaneStatus() {
  const lane = $("laneKey")?.value || "main";
  statusLane.textContent = lane;
  const tab = getActiveTab();
  if (tab) tab.laneKey = lane;
}

function updateMomentsCount() {
  const n = commitsList.querySelectorAll("li").length;
  statusMoments.textContent = `${n} moment${n === 1 ? "" : "s"} on timeline`;
}

function setStatusDraftFromFolder() {
  const draft = state.folderLabel || "Time machine draft";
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
      ? "Select a project in TIME MACHINE or claim a pairing code."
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
}

function setAccountSidebar(open) {
  elAccountSidebar.classList.toggle("open", open);
  elContentZone?.classList.toggle("account-open", open);
  syncBookChrome();
}

async function pollForExchangeToken({ exchangeKey, intervalMs = 2000, timeoutMs = 300000 }) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await window.esiDesktopApi.exchangeAuth({ exchange_key: exchangeKey });
      if (res?.token) return res;
    } catch {
      /* waiting */
    }
    await sleep(intervalMs);
  }
  throw new Error("Timed out waiting for desktop auth exchange");
}

function openSignInModal() {
  elModalSignIn.classList.remove("hidden");
  signInStatus.textContent = "";
}

function closeSignInModal() {
  elModalSignIn.classList.add("hidden");
}

async function handleStartSignIn() {
  signInStatus.textContent = "Preparing secure handoff…";

  const exchangeKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const exchangeKey = Array.from(exchangeKeyBytes)
    .map((b) => String.fromCharCode(b))
    .join("");

  state.exchangeKey = exchangeKey;
  const exchangeKeyHash = await sha256HexString(exchangeKey);

  signInStatus.textContent = "Opening browser…";
  const { authUrl } = await window.esiDesktopApi.startAuth({
    device_id: state.deviceId,
    exchange_key_hash: exchangeKeyHash,
  });

  signInStatus.textContent = "Complete sign-in in the browser. Waiting for sync…";
  await window.open(authUrl, "_blank", "noopener,noreferrer");

  try {
    const res = await pollForExchangeToken({ exchangeKey });
    state.token = res.token;
    state.userId = res.user_id ?? null;
    persistState();
    signInStatus.textContent = "Connected. Loading profile from web…";
    await refreshWebProfile();
    signInStatus.textContent = "Connected. Loading projects from web…";
    closeSignInModal();
    await refreshProjectList();
    updateAccountChrome();
    signInStatus.textContent = "";
  } catch (e) {
    signInStatus.textContent = `Sign-in failed: ${e?.message ?? e}`;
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
    pairingStatus.textContent = "Paired with web project.";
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
  state.token = null;
  state.userId = null;
  state.userDisplayName = null;
  state.userEmail = null;
  state.projectId = null;
  state.folderLabel = null;
  state.projects = [];
  localStorage.removeItem(LS_TOKEN);
  localStorage.removeItem(LS_PROJECT);
  localStorage.removeItem(LS_PROFILE);
  localStorage.removeItem(LS_TABS);
  localStorage.removeItem(LS_ACTIVE_TAB);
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
  setCommitPanelOpen(false);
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

async function handleCreateCommit() {
  saveDomToActiveTab();
  if (!state.projectId) {
    commitStatus.textContent = "Choose a project (sidebar) or pair with a code.";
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

    commitStatus.textContent = "Committed — visible on web timeline.";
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

function triggerFolderPicker() {
  $("folderPicker").click();
}

function onFolderPicked() {
  const files = $("folderPicker").files;
  if (files && files.length > 0) {
    const rel = files[0].webkitRelativePath || files[0].name || "";
    const seg = String(rel).split("/")[0];
    state.folderLabel = seg || null;
    statusFolderHint.textContent = seg ? `Folder: ${seg}` : "Link a folder to commit files";
    setStatusDraftFromFolder();
  }
}

async function openProjectOnWeb(pathSuffix) {
  const base = await getWebBase();
  if (!base) return;
  const clean = base.replace(/\/+$/, "");
  let url = clean;
  if (pathSuffix) url += pathSuffix;
  await window.esiDesktopApi.openExternal(url);
}

/** Opens the live web app entry: sign-in when logged out, dashboard when connected (same host as API/auth). */
async function openWebAppEntry() {
  const base = await getWebBase();
  if (!base) return;
  const clean = base.replace(/\/+$/, "");
  const suffix = state.token ? "/dashboard" : "/login";
  await window.esiDesktopApi.openExternal(`${clean}${suffix}`);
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
    label.textContent = next === EXPLORER_SUB_FULL ? "Outline · timeline" : "No folder";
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
  commitStatus.textContent = "Home — open project, web, or new commit below.";
  syncBookChrome();
}

function setBottomTerminalOpen(open) {
  const dock = $("bottomTerminalDock");
  if (!dock) return;
  const on = Boolean(open);
  dock.classList.toggle("open", on);
  dock.setAttribute("aria-hidden", on ? "false" : "true");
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
    p.textContent = "Sign in to load projects.";
    list.appendChild(p);
    return;
  }

  if (state.projects.length === 0) {
    const p = document.createElement("p");
    p.className = "tm-empty";
    p.textContent = "No projects yet. Create one on the web.";
    list.appendChild(p);
    return;
  }

  for (const p of state.projects) {
    const div = document.createElement("div");
    div.className = `tm-item${p.id === state.projectId ? " active" : ""}`;
    div.dataset.projectId = p.id;
    const title = p.title || "Untitled";
    const updated = p.updated_at ? new Date(p.updated_at).toLocaleDateString() : "";
    div.dataset.filterName = title.toLowerCase();
    div.dataset.filterMeta = `${p.id} ${updated}`.toLowerCase();
    div.innerHTML = `<span class="tm-item-title">${escapeHtml(title)}</span><span class="tm-item-meta">${escapeHtml(updated)} · ${p.state_count ?? 0} states</span>`;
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
    p.textContent = state.token ? "No projects yet. Create one on the web." : "Sign in to list projects.";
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
      "Title bar: + new commit, panels, search recent projects on home.",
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
    commitStatus.textContent = "Refreshed projects from web.";
  });
  $("btnExplorerTimelineFilter")?.addEventListener("click", () => {
    commitStatus.textContent = "Lane filter on timeline: coming soon.";
  });
  $("btnExplorerTimelineMore")?.addEventListener("click", () => {
    commitStatus.textContent = "More timeline actions: open the project on the web.";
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
        commitStatus.textContent = msg || "Refreshed projects.";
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

function bindUi() {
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
  $("btnBottomTerminalClose")?.addEventListener("click", () => setBottomTerminalOpen(false));
  $("btnBottomTerminalCollapse")?.addEventListener("click", () => setBottomTerminalOpen(false));
  $("btnBottomTerminalKill")?.addEventListener("click", () => {
    commitStatus.textContent = "Terminal cleared (preview — no process yet).";
  });
  $("btnBottomTerminalNew")?.addEventListener("click", () => {
    commitStatus.textContent = "New terminal tab: coming soon.";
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
    openCommitPanel(true);
  });

  $("btnHeaderTabAdd").addEventListener("click", () => addCommitTab());
  $("btnDockCommitSide")?.addEventListener("click", () => toggleCommitDockSide());
  $("btnTabClosePane").addEventListener("click", () => {
    saveDomToActiveTab();
    setCommitPanelOpen(false);
  });
  $("btnHeaderTabHistory").addEventListener("click", () => handleTileHistory());
  $("btnHeaderTabMore").addEventListener("click", () => {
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

  $("btnStartSignIn").addEventListener("click", handleStartSignIn);
  $("btnSidebarSignIn").addEventListener("click", () => openSignInModal());
  $("btnOpenLatest").addEventListener("click", refreshDesktopInfo);
  $("btnRefreshVersion").addEventListener("click", refreshDesktopInfo);
  $("btnClaimPairing").addEventListener("click", handleClaimPairing);
  $("btnCreateCommit").addEventListener("click", handleCreateCommit);
  $("btnSignOut").addEventListener("click", resetToSignIn);

  $("btnOpenWeb").addEventListener("click", async () => {
    await openWebAppEntry();
  });

  $("filesCountLabel")?.addEventListener("click", () => $("btnPickPrimary")?.click());
  $("btnChooseFolder").addEventListener("click", triggerFolderPicker);
  $("welcomeLinkFolder")?.addEventListener("click", triggerFolderPicker);
  $("folderPicker").addEventListener("change", onFolderPicked);

  $("btnPickPrimary").addEventListener("click", () => $("primaryFile").click());
  $("btnPickPreview").addEventListener("click", () => $("previewFile").click());
  $("welcomeOpenWeb")?.addEventListener("click", handleTileHistory);
  $("welcomeNewCommit")?.addEventListener("click", () => openCommitPanel(true));
  $("welcomeOpenSettings")?.addEventListener("click", () => {
    alert("Settings: use the web app for account details. Desktop preferences (dock side, panel) are saved automatically.");
  });
  $("welcomeOpenHelp")?.addEventListener("click", async () => {
    await openWebAppEntry();
  });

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

  initPanelResizers();
}

// --- Init ---
loadPersistedAuth();
loadPersistedProfile();
loadPersistedTabs();
bindWindowControls();
bindUi();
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
void (async () => {
  const el = $("composerBuildStamp");
  if (!el || typeof window.esiDesktopApi?.getAppVersion !== "function") return;
  try {
    const v = await window.esiDesktopApi.getAppVersion();
    el.textContent = `UI ${v} · chat-style composer`;
  } catch {
    el.textContent = "chat-style composer";
  }
})();
applyCommitDockSide();
applyCommitPanelWidthFromStorage();
refreshDesktopInfo();
void (async () => {
  await refreshWebProfile();
  updateAccountChrome();
  await refreshProjectList();
  await refreshOpenWebTooltips();
})();

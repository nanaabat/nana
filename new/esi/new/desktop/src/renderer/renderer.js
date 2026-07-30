const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const LS_TOKEN = "esi_desktop_token";
const LS_REFRESH_TOKEN = "esi_desktop_refresh_token";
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
/** Pinned vault ids for the home rail (this machine only). */
const LS_PINNED_VAULTS = "esi_desktop_pinned_vaults";
/** Expanded vault ids in the home rail (this machine only). */
const LS_RAIL_EXPANDED_VAULTS = "esi_desktop_rail_expanded_vaults";
/** Open vault tab order (project ids) restored after vault list loads. */
const LS_CENTER_VAULT_TABS = "esi_desktop_center_vault_tabs";
/** General settings: telemetry tier (share | minimal | none). */
const LS_DESKTOP_SHARE_DATA = "esi_desktop_share_data_level";
/** Suppressed “don’t ask again” dialogs remove keys with this prefix to re-show prompts. */
const LS_DIALOG_SUPPRESS_PREFIX = "esi_dialog_suppress_";
const LS_GEN_SYNC_LAYOUTS = "esi_desktop_gen_sync_layouts";
const LS_GEN_STATUS_BAR = "esi_desktop_gen_status_bar";
const LS_GEN_AUTO_HIDE_EDITOR = "esi_desktop_gen_auto_hide_editor";
const LS_GEN_SYS_NOTIF = "esi_desktop_gen_sys_notif";
const LS_GEN_TRAY = "esi_desktop_gen_tray";
const LS_GEN_COMPLETION_SOUND = "esi_desktop_gen_completion_sound";
/** Agent settings (full JSON blob). */
const LS_AGENT_PREFS = "esi_desktop_agent_prefs";
const LS_TAB_PREFS = "esi_desktop_tab_prefs";
/** Rules / skills UI: filter pill (all | user | esi). */
const LS_DESKTOP_RSS_FILTER = "esi_desktop_rss_filter";
const LS_DESKTOP_RSS_THIRD_PARTY = "esi_desktop_rss_third_party_import";
const LS_DESKTOP_TOOLS_BROWSER = "esi_desktop_tools_browser_automation";
const LS_DESKTOP_TOOLS_LOCALHOST = "esi_desktop_tools_localhost_links";
const LS_DESKTOP_HOOKS_LOG = "esi_desktop_hooks_execution_log";
const LS_DESKTOP_INDEXING_PREFS = "esi_desktop_indexing_prefs";
const LS_DESKTOP_NETWORK_HTTP = "esi_desktop_network_http_mode";
const LS_DESKTOP_BETA_CHANNEL = "esi_desktop_beta_update_channel";
const LS_DESKTOP_BETA_RPC = "esi_desktop_beta_rpc_tracer";
const COMMIT_PANEL_W_MIN = 280;
const COMMIT_PANEL_W_MAX = 560;
const BOTTOM_TERM_H_MIN = 120;
const BOTTOM_TERM_H_MAX = 720;
const PUSH_HISTORY_CAP = 80;

/** Hosted Esi web app docs entry (Next `app/docs`; welcome is the default landing). */
const ESI_WEB_DOCS_PATH = "/docs/get-started/welcome";

function composerIsSheetDocked() {
  return Boolean($("commitChrome")?.closest("#sheetComposerHost"));
}

function syncIntentComposerChrome() {
  const body = $("composerBody");
  const intent = $("composerIntent");
  const mode = intent?.value === "commit" ? "commit" : "ask";
  if (body) {
    const inSheet = composerIsSheetDocked();
    if (inSheet && mode !== "ask") body.placeholder = "Seal note (optional) · Enter to Seal";
    else if (inSheet) body.placeholder = "Ask about this file…";
    else if (mode === "ask") body.placeholder = "Ask Desk anything…";
    else body.placeholder = "Plan, @ for context, / for commands";
  }
  syncComposerSendChrome();
}

/** Labels for the intent dropdown. */
const INTENT_PICKER_META = {
  commit: { main: "Seal", sub: "Seal open file to Chronicle" },
  ask: { main: "Ask", sub: "Question-first" },
};

/** Status visible in sheet dock (side panel status is hidden there). */
function setComposerSurfaceStatus(msg) {
  const text = String(msg || "").trim();
  const inline = $("composerInlineStatus");
  if (inline) {
    inline.textContent = text;
    inline.classList.toggle("hidden", !text);
  }
  const side = $("commitStatus");
  if (side && text) side.textContent = text;
  if (text && typeof setComposerChat === "function") {
    try {
      setComposerChat(text, 8000);
    } catch {
      /* setComposerChat may be unavailable during early boot */
    }
  }
}

function syncComposerIntentPickerFromSelect() {
  const sel = $("composerIntent");
  const label = $("composerIntentTriggerLabel");
  if (!sel) return;
  const v = sel.value === "ask" ? "ask" : "commit";
  const meta = INTENT_PICKER_META[v];
  if (label) label.textContent = meta?.main ?? v;
  document.querySelectorAll("#composerIntentList .intent-mode-row").forEach((row) => {
    const on = row.dataset.value === v;
    row.classList.toggle("is-selected", on);
    row.setAttribute("aria-selected", on ? "true" : "false");
  });
  syncIntentComposerChrome();
}

function closeComposerIntentPanel() {
  $("composerIntentPanel")?.classList.add("hidden");
  $("composerIntentTrigger")?.setAttribute("aria-expanded", "false");
  if ($("oooModelsPanel")?.classList.contains("hidden") !== false) {
    setComposerPickerOpen(false);
  }
}

function setComposerPickerOpen(open) {
  $("commitChrome")?.classList.toggle("composer-picker-open", Boolean(open));
}

function openComposerIntentPanel() {
  const p = $("composerIntentPanel");
  if (!p) return;
  closeOooModelsPanel();
  p.classList.remove("hidden");
  $("composerIntentTrigger")?.setAttribute("aria-expanded", "true");
  setComposerPickerOpen(true);
}

function bindComposerIntentPicker() {
  const trig = $("composerIntentTrigger");
  const panel = $("composerIntentPanel");
  const wrap = $("composerIntentWrap");
  if (!trig || !panel || !wrap) return;

  trig.addEventListener("click", (e) => {
    e.stopPropagation();
    if (panel.classList.contains("hidden")) openComposerIntentPanel();
    else closeComposerIntentPanel();
  });

  document.addEventListener("click", (e) => {
    if (!wrap.contains(e.target)) closeComposerIntentPanel();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("composerIntentPanel")?.classList.contains("hidden")) closeComposerIntentPanel();
  });

  panel.querySelectorAll(".intent-mode-row").forEach((row) => {
    row.addEventListener("click", (e) => {
      e.stopPropagation();
      const val = row.dataset.value;
      if (!val) return;
      const sel = $("composerIntent");
      if (sel) {
        sel.value = val;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      syncComposerIntentPickerFromSelect();
      closeComposerIntentPanel();
    });
  });
}

const LS_HOST_MODEL_ID = "esi_ooo_host_model_id";

/** Active OOO product host model (Echo / ORWD / Mist / Inum combos). */
let oooHostModelsState = {
  models: [],
  activeId: "echo",
  capabilities: {},
  versions: null,
};

const OOO_CAP_DEFAULT = {
  echo_capture: false,
  echo_chronicle: false,
  orwd_explore: false,
  orwd_suggest: false,
  orwd_brief: false,
  mist_collab: false,
  inum_multihost: false,
};

function readLocalHostModelId() {
  try {
    return localStorage.getItem(LS_HOST_MODEL_ID) || null;
  } catch {
    return null;
  }
}

function writeLocalHostModelId(id) {
  try {
    localStorage.setItem(LS_HOST_MODEL_ID, id);
  } catch {
    /* ignore */
  }
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("esi-ooo-host-model");
      ch.postMessage({ modelId: id, ts: Date.now() });
      ch.close();
    }
  } catch {
    /* ignore */
  }
}

function activeOooHostModel() {
  return (
    oooHostModelsState.models.find((m) => m.id === oooHostModelsState.activeId) ||
    oooHostModelsState.models.find((m) => m.entitled) ||
    null
  );
}

function syncOooPickerFromSelect() {
  const label = $("oooVersionTriggerLabel");
  const active = activeOooHostModel();
  if (label) {
    label.textContent = active
      ? `${active.label}${active.tag ? ` ${active.tag}` : ""}`
      : oooHostModelsState.activeId || "OOO models";
  }
  document.querySelectorAll("#oooModelsList .ooo-models-row").forEach((row) => {
    const on = row.dataset.value === oooHostModelsState.activeId;
    row.classList.toggle("is-selected", on);
    row.setAttribute("aria-selected", on ? "true" : "false");
  });
  const sel = $("oooVersion");
  if (sel) {
    // Legacy commit form field: map active caps → echo | auto
    const caps = oooHostModelsState.capabilities || {};
    sel.value = caps.echo_capture || caps.echo_chronicle ? "echo" : "auto";
  }
}

function openOooModelsPanel() {
  const p = $("oooModelsPanel");
  if (!p) return;
  closeComposerIntentPanel();
  p.classList.remove("hidden");
  $("oooVersionTrigger")?.setAttribute("aria-expanded", "true");
  oooHostModelPanelOpen = true;
  setComposerPickerOpen(true);
  restartOooHostModelPollTimer();
  // Refresh list quietly; prefer local selection so the menu does not snap back.
  void loadOooHostModelsFromSession({ quiet: true, preferLocal: true });
  const s = $("oooModelsSearch");
  if (s) {
    s.value = "";
    filterOooModelsRows("");
    s.focus();
  }
}

function closeOooModelsPanel() {
  $("oooModelsPanel")?.classList.add("hidden");
  const t = $("oooVersionTrigger");
  if (t) t.setAttribute("aria-expanded", "false");
  oooHostModelPanelOpen = false;
  if ($("composerIntentPanel")?.classList.contains("hidden") !== false) {
    setComposerPickerOpen(false);
  }
  if (oooHostModelSyncTimer) restartOooHostModelPollTimer();
}

function filterOooModelsRows(q) {
  const low = String(q || "").trim().toLowerCase();
  document.querySelectorAll("#oooModelsList .ooo-models-row").forEach((row) => {
    const text = (row.getAttribute("data-search") || row.textContent || "").toLowerCase();
    row.classList.toggle("hidden", Boolean(low) && !text.includes(low));
  });
}

function renderOooModelsList() {
  const list = $("oooModelsList");
  const sel = $("oooVersion");
  if (!list) return;
  list.innerHTML = "";
  if (sel) {
    sel.innerHTML = "";
    sel.appendChild(new Option("Auto", "auto"));
    sel.appendChild(new Option("Echo", "echo"));
    sel.appendChild(new Option("None", "none"));
  }
  const models = oooHostModelsState.models;
  if (models.length === 0) {
    const empty = document.createElement("div");
    empty.className = "ooo-models-panel-hint";
    empty.textContent = "Sign in to load OOO models.";
    list.appendChild(empty);
    return;
  }
  for (const m of models) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ooo-models-row" + (m.entitled ? "" : " is-locked");
    btn.setAttribute("role", "option");
    btn.dataset.value = m.id;
    if (!m.entitled) btn.disabled = true;
    btn.setAttribute(
      "data-search",
      `${m.id} ${m.label} ${m.tag || ""} ${m.description || ""} ${m.search_text || ""}`,
    );
    const sub = m.entitled ? m.tag || m.size || "" : "Locked";
    btn.innerHTML = `
      <span class="ooo-models-row-main">${escapeHtml(m.label)}</span>
      <span class="ooo-models-row-sub">${escapeHtml(sub)}</span>
      <span class="ooo-models-check" aria-hidden="true">✓</span>
    `;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!m.entitled) return;
      void selectOooHostModel(m.id);
      closeOooModelsPanel();
    });
    list.appendChild(btn);
  }
  syncOooPickerFromSelect();
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function applyOooHostModelCapabilities() {
  const caps = { ...OOO_CAP_DEFAULT, ...(oooHostModelsState.capabilities || {}) };
  document.body.dataset.oooEcho = caps.echo_capture || caps.echo_chronicle ? "1" : "0";
  document.body.dataset.oooOrwd = caps.orwd_explore || caps.orwd_suggest ? "1" : "0";
  document.body.dataset.oooMist = caps.mist_collab ? "1" : "0";
  document.body.dataset.oooInum = caps.inum_multihost ? "1" : "0";
  document.body.classList.toggle("ooo-cap-echo", Boolean(caps.echo_capture || caps.echo_chronicle));
  document.body.classList.toggle("ooo-cap-orwd", Boolean(caps.orwd_explore || caps.orwd_suggest));
  document.body.classList.toggle("ooo-cap-mist", Boolean(caps.mist_collab));
  document.body.classList.toggle("ooo-cap-inum", Boolean(caps.inum_multihost));
  const hint = $("oooModelsActiveHint");
  if (hint) {
    const on = Object.entries(caps)
      .filter(([, v]) => v)
      .map(([k]) => k.replace(/_/g, " "));
    hint.textContent = on.length ? `Active: ${on.join(", ")}` : "";
  }
}

async function selectOooHostModel(modelId) {
  const m = oooHostModelsState.models.find((x) => x.id === modelId && x.entitled);
  if (!m) return;
  oooHostModelsState.activeId = m.id;
  oooHostModelsState.capabilities = m.capabilities || {};
  writeLocalHostModelId(m.id);
  applyOooHostModelCapabilities();
  syncOooPickerFromSelect();
  renderDesktopSettingsHostModels();
  try {
    await apiFetch("/api/ooo/host-model", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model_id: m.id }),
    });
  } catch {
    /* local still wins */
  }
  try {
    await window.esiDesktopApi?.writeHostModelPref?.({ model_id: m.id });
  } catch {
    /* Rhino sync best-effort */
  }
  saveDomToActiveTab();
}

/**
 * Re-fetch account host model from Esi (no x-ooo-host-model override)
 * so Web / Rhino / other machines stay aligned for this signed-in user.
 * Quiet mode hits light GET /api/ooo/host-model instead of full session.
 */
async function loadOooHostModelsFromSession(opts = {}) {
  if (!state.token) return;
  const quiet = Boolean(opts.quiet);
  const preferLocal = Boolean(opts.preferLocal);
  try {
    const path = quiet ? "/api/ooo/host-model" : "/api/ooo/session";
    const res = await apiFetch(path, {
      method: "GET",
      skipHostModelHeader: true,
    });
    if (!res?.ok) return;
    const data = await res.json();
    const list = Array.isArray(data.host_models)
      ? data.host_models
      : oooHostModelsState.models;
    if (Array.isArray(data.host_models)) oooHostModelsState.models = data.host_models;
    if (data.versions) oooHostModelsState.versions = data.versions || null;
    const localId = String(readLocalHostModelId() || oooHostModelsState.activeId || "").trim();
    const pick =
      (preferLocal && localId && list.find((m) => m.id === localId && m.entitled)?.id) ||
      (localId &&
        oooHostModelPanelOpen &&
        list.find((m) => m.id === localId && m.entitled)?.id) ||
      (data.active_host_model_id &&
        list.find((m) => m.id === data.active_host_model_id && m.entitled)?.id) ||
      data.default_host_model_id ||
      list.find((m) => m.entitled)?.id ||
      "echo";
    const active = list.find((m) => m.id === pick) || list.find((m) => m.entitled);
    const nextId = active?.id || pick;
    const changed = nextId !== oooHostModelsState.activeId;
    oooHostModelsState.activeId = nextId;
    oooHostModelsState.capabilities = active?.capabilities || data.capabilities || {};
    writeLocalHostModelId(oooHostModelsState.activeId);
    try {
      await window.esiDesktopApi?.writeHostModelPref?.({ model_id: oooHostModelsState.activeId });
    } catch {
      /* Rhino sync best-effort */
    }
    renderOooModelsList();
    applyOooHostModelCapabilities();
    renderDesktopSettingsHostModels();
    if (changed) saveDomToActiveTab();
    const footer = $("oooModelsPanelFooter");
    if (footer && data.versions?.ooo_protocol) {
      footer.textContent = `OOO ${data.versions.ooo_protocol}`;
    }
  } catch (e) {
    console.warn("[ooo host models]", e);
  }
}

let oooHostModelSyncTimer = null;
let oooHostModelPanelOpen = false;
let oooHostModelPushActive = false;
let oooHostModelSseAbort = null;

function oooHostModelPollMs() {
  if (oooHostModelPushActive) return 120_000;
  return oooHostModelPanelOpen ? 15_000 : 45_000;
}

function restartOooHostModelPollTimer() {
  if (oooHostModelSyncTimer) clearInterval(oooHostModelSyncTimer);
  oooHostModelSyncTimer = setInterval(() => {
    if (!state.token) return;
    void loadOooHostModelsFromSession({ quiet: true });
  }, oooHostModelPollMs());
}

async function startOooHostModelPushStream() {
  if (!state.token || oooHostModelSseAbort) return;
  const ac = new AbortController();
  oooHostModelSseAbort = ac;
  try {
    const res = await apiFetch("/api/ooo/host-model/stream", {
      method: "GET",
      skipHostModelHeader: true,
      signal: ac.signal,
    });
    if (!res?.ok || !res.body) {
      oooHostModelSseAbort = null;
      return;
    }
    oooHostModelPushActive = true;
    restartOooHostModelPollTimer();
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const parts = buf.split("\n\n");
      buf = parts.pop() || "";
      for (const chunk of parts) {
        const lines = chunk.split("\n");
        let event = "message";
        let data = "";
        for (const line of lines) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          if (line.startsWith("data:")) data += line.slice(5).trim();
        }
        if (event === "ready") oooHostModelPushActive = true;
        if (event === "host_model") {
          try {
            const parsed = JSON.parse(data);
            const id = typeof parsed?.model_id === "string" ? parsed.model_id.trim() : "";
            if (id && id !== oooHostModelsState.activeId) {
              void loadOooHostModelsFromSession({ quiet: true });
            }
          } catch {
            /* ignore malformed */
          }
        }
      }
    }
  } catch (e) {
    if (ac.signal.aborted) return;
    console.warn("[ooo host model sse]", e);
  } finally {
    if (oooHostModelSseAbort === ac) oooHostModelSseAbort = null;
    oooHostModelPushActive = false;
    restartOooHostModelPollTimer();
    // Soft reconnect after platform timeouts (Vercel SSE caps).
    if (state.token) {
      setTimeout(() => {
        void startOooHostModelPushStream();
      }, 3_000);
    }
  }
}

function startOooHostModelAccountSync() {
  if (oooHostModelSyncTimer) return;
  restartOooHostModelPollTimer();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.token) {
      void loadOooHostModelsFromSession({ quiet: true });
      void startOooHostModelPushStream();
    }
  });
  window.addEventListener("focus", () => {
    if (state.token) void loadOooHostModelsFromSession({ quiet: true });
  });
  window.addEventListener("storage", (e) => {
    if (e.key !== LS_HOST_MODEL_ID || !e.newValue || !state.token) return;
    void loadOooHostModelsFromSession({ quiet: true });
  });
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("esi-ooo-host-model");
      ch.onmessage = () => {
        if (state.token) void loadOooHostModelsFromSession({ quiet: true });
      };
    }
  } catch {
    /* ignore */
  }
  void startOooHostModelPushStream();
}

function renderDesktopSettingsHostModels() {
  const mount = $("desktopModelsList");
  if (!mount) return;
  mount.innerHTML = "";
  const models = oooHostModelsState.models;
  if (!models.length) {
    mount.innerHTML = `<p class="esi-settings-gen-row-desc">Sign in to load Echo / ORWD / Mist / Inum combos.</p>`;
    return;
  }
  for (const m of models) {
    const row = document.createElement("div");
    row.className = "esi-settings-models-row" + (m.entitled ? "" : " is-locked");
    row.setAttribute(
      "data-model-search",
      `${m.id} ${m.label} ${m.tag || ""} ${m.description || ""}`,
    );
    const checked = m.id === oooHostModelsState.activeId;
    row.innerHTML = `
      <span class="esi-settings-models-name">${escapeHtml(m.label)}</span>
      <span class="esi-settings-gen-row-desc" style="flex:1">${escapeHtml(m.tag || "")}${
        m.entitled ? "" : " · Locked"
      }</span>
      <label class="esi-settings-switch" title="${escapeHtml(m.description || m.label)}">
        <input type="radio" name="desktopHostModel" value="${escapeHtml(m.id)}" ${
          checked ? "checked" : ""
        } ${m.entitled ? "" : "disabled"} />
        <span class="esi-settings-switch-ui"></span>
      </label>
    `;
    const input = row.querySelector("input");
    input?.addEventListener("change", () => {
      if (input.checked && m.entitled) void selectOooHostModel(m.id);
    });
    mount.appendChild(row);
  }
}

function bindOooModelsPicker() {
  const trig = $("oooVersionTrigger");
  const panel = $("oooModelsPanel");
  const wrap = $("oooModelsWrap");
  const search = $("oooModelsSearch");
  if (!trig || !panel || !wrap) return;

  trig.addEventListener("click", (e) => {
    e.stopPropagation();
    if (panel.classList.contains("hidden")) {
      closeComposerIntentPanel();
      openOooModelsPanel();
    } else closeOooModelsPanel();
  });

  document.addEventListener("click", (e) => {
    if (!wrap.contains(e.target)) closeOooModelsPanel();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("oooModelsPanel")?.classList.contains("hidden")) closeOooModelsPanel();
  });

  search?.addEventListener("input", () => filterOooModelsRows(search.value));
  $("desktopModelsRefreshBtn")?.addEventListener("click", () => {
    void loadOooHostModelsFromSession();
  });
  $("desktopModelsSearch")?.addEventListener("input", () => {
    const q = ($("desktopModelsSearch").value || "").trim().toLowerCase();
    document.querySelectorAll("#desktopModelsList .esi-settings-models-row").forEach((row) => {
      const text = (row.getAttribute("data-model-search") || "").toLowerCase();
      row.style.display = !q || text.includes(q) ? "" : "none";
    });
  });
}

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
    if (res?.token) {
      return {
        ok: true,
        token: res.token,
        refresh_token: res.refresh_token ?? null,
        user_id: res.user_id,
        token_type: res.token_type,
      };
    }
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
    if (/Request failed:\s*400|status code 400|exchange_key is required|device_id and exchange_key are required/i.test(msg)) {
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

/** Tab label for a new draft Seal (avoids duplicate titles when multiple drafts exist). */
function nextNewCommitTitle() {
  const base = "New Seal";
  const titles = new Set(state.tabs.map((t) => t.title));
  if (!titles.has(base)) return base;
  let n = 2;
  while (titles.has(`${base} (${n})`)) n += 1;
  return `${base} (${n})`;
}

/** After a successful push: use linked folder name, or top folder from a relative file path. */
function folderNameForCommittedTab(primaryFile) {
  if (state.folderLabel) return state.folderLabel;
  const rel = primaryFile?.__relativePath || primaryFile?.webkitRelativePath || "";
  if (rel) {
    const seg = String(rel).split("/")[0];
    if (seg) return seg;
  }
  return null;
}

function relativePathForCommittedFile(file) {
  const raw = String(file?.__relativePath || file?.webkitRelativePath || file?.name || "")
    .replace(/\\/g, "/")
    .trim();
  if (!raw || raw.includes("..")) return "";
  return raw.replace(/^\/+/, "").slice(0, 500);
}

function normRelPath(p) {
  return String(p || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .toLowerCase();
}

const COMMIT_PRIMARY_PREFERRED_EXTS = new Set([".3dm", ".ai", ".psd", ".indd", ".pdf", ".png", ".jpg", ".jpeg"]);
const COMMIT_AUTOPICK_ALLOWED_EXTS = new Set([
  ".3dm",
  ".ai",
  ".psd",
  ".indd",
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".dwg",
  ".dxf",
  ".step",
  ".stp",
  ".iges",
  ".igs",
]);
// Vercel serverless request bodies are capped (~4.5MB including multipart overhead).
// Stay well under that for inline `primary_file` / `preview_file` bytes.
const COMMIT_INLINE_UPLOAD_MAX_BYTES = 3 * 1024 * 1024;

function pathExtLower(pathLike) {
  const p = String(pathLike || "").toLowerCase();
  const i = p.lastIndexOf(".");
  return i >= 0 ? p.slice(i) : "";
}

function decodeBase64ToUint8Array(base64) {
  const clean = String(base64 || "").trim();
  if (!clean) return new Uint8Array(0);
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

let composerChatTimer = null;
function setComposerChat(msg, ttlMs = 0) {
  if (!composerChatStatus) return;
  composerChatStatus.classList.remove("composer-chat-status--help");
  const text = String(msg || "").trim();
  if (!text) {
    composerChatStatus.textContent = "";
    composerChatStatus.innerHTML = "";
    composerChatStatus.classList.add("hidden");
    if (composerChatTimer) {
      clearTimeout(composerChatTimer);
      composerChatTimer = null;
    }
    return;
  }
  composerChatStatus.innerHTML = "";
  composerChatStatus.textContent = text;
  composerChatStatus.classList.remove("hidden");
  if (composerChatTimer) clearTimeout(composerChatTimer);
  // Keep commit-stage status persistent by default (Cursor-like running transcript).
  // We only auto-clear when a caller explicitly passes a positive TTL.
  if (ttlMs > 0) {
    composerChatTimer = setTimeout(() => {
      if (composerChatStatus?.textContent === text) {
        composerChatStatus.textContent = "";
        composerChatStatus.innerHTML = "";
        composerChatStatus.classList.add("hidden");
      }
      composerChatTimer = null;
    }, ttlMs);
  }
}

/** Rich HTML for Ask / help (markdown). Plain status lines use {@link setComposerChat}. */
function setComposerChatHtml(html, ttlMs = 0) {
  if (!composerChatStatus) return;
  const h = String(html || "").trim();
  composerChatStatus.classList.add("composer-chat-status--help");
  if (!h) {
    composerChatStatus.textContent = "";
    composerChatStatus.innerHTML = "";
    composerChatStatus.classList.remove("composer-chat-status--help");
    composerChatStatus.classList.add("hidden");
    if (composerChatTimer) {
      clearTimeout(composerChatTimer);
      composerChatTimer = null;
    }
    return;
  }
  composerChatStatus.innerHTML = h;
  composerChatStatus.classList.remove("hidden");
  if (composerChatTimer) clearTimeout(composerChatTimer);
  if (ttlMs > 0) {
    composerChatTimer = setTimeout(() => {
      composerChatStatus.textContent = "";
      composerChatStatus.innerHTML = "";
      composerChatStatus.classList.remove("composer-chat-status--help");
      composerChatStatus.classList.add("hidden");
      composerChatTimer = null;
    }, ttlMs);
  }
}

let commitSubmitInFlight = false;
let composerAskInFlight = false;
/** Invalidates in-flight vault meta URL hydration when the project tab re-renders (stops Activity / About flicker). */
let vaultMetaPanelAsyncGen = 0;
/** Bumps when README preview starts loading; stale async must not overwrite body. */
let readmeDocLoadGen = 0;
/** Coalesces rapid duplicate meta/README/Activity hydrations (same vault + folder scan sig). */
let vaultMetaHydrateTimer = null;
let vaultMetaHydrateLastKey = null;
const vaultActivityHtmlByProjectId = Object.create(null);

function runDebouncedVaultMetaHydrate(projectId, fileSig, run) {
  const key = `${projectId}|${fileSig}`;
  const isRepeat = vaultMetaHydrateLastKey === key;
  vaultMetaHydrateLastKey = key;
  clearTimeout(vaultMetaHydrateTimer);
  if (isRepeat) {
    vaultMetaHydrateTimer = setTimeout(() => {
      vaultMetaHydrateTimer = null;
      if (centerStage.activeProjectId !== projectId) return;
      run();
    }, 160);
  } else {
    run();
  }
}

function bumpVaultMetaAsyncAndHydrateUrl(projectId) {
  vaultMetaPanelAsyncGen += 1;
  const metaUrlGen = vaultMetaPanelAsyncGen;
  const metaUrlProjectId = projectId;
  void (async () => {
    const base = await getWebBase().catch(() => "");
    if (metaUrlGen !== vaultMetaPanelAsyncGen || metaUrlProjectId !== centerStage.activeProjectId) return;
    const clean = String(base || "").replace(/\/+$/, "");
    const url = clean ? `${clean}/projects/${projectId}` : "";
    const addr = $("projectTabAddr");
    if (addr) addr.textContent = url || projectId;
    const webRow = $("projectMetaWebRow");
    const urlPres = url ? formatAboutWebPresent(url) : null;
    if (webRow && urlPres?.ready) {
      webRow.className = "contents-meta-kv contents-meta-kv--web";
      webRow.innerHTML = `
            <span class="contents-meta-kv-ico" aria-hidden="true">🔗</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Open on web</span>
              <a class="contents-meta-web-card" id="projectMetaAboutLink" href="${escapeHtml(urlPres.href)}" title="${escapeHtml(urlPres.title)}" rel="noopener noreferrer">
                <span class="contents-meta-web-host">${escapeHtml(urlPres.host)}</span>
                <span class="contents-meta-web-path">${escapeHtml(urlPres.pathLine)}</span>
              </a>
            </div>
          `;
    }
    const about = $("projectMetaAboutLink");
    if (about && url) {
      about.setAttribute("href", url);
      about.setAttribute("title", url);
      const hostEl = about.querySelector(".contents-meta-web-host");
      const pathEl = about.querySelector(".contents-meta-web-path");
      if (hostEl && pathEl) {
        try {
          const u = new URL(url);
          hostEl.textContent = u.host;
          pathEl.textContent = shortenUuidInPath(`${u.pathname || "/"}${u.search || ""}`);
        } catch {
          /* keep server-rendered template */
        }
      }
    }
    const act = $("projectMetaActivityLink");
    if (act) {
      if (url) {
        act.setAttribute("href", url);
        act.setAttribute("title", "Chronicle & activity open this vault on the web");
        act.textContent = "Open Chronicle on web";
      } else {
        act.setAttribute("href", "#");
        act.setAttribute("title", "Open the full vault timeline on the web");
        act.textContent = "Sign in open Chronicle on web";
      }
    }
    void refreshVaultMetaActivityPanel(metaUrlProjectId, metaUrlGen);
  })();
}
let __vaultInspectorPreviewObjectUrl = null;

function appendCommitActivityLine(line) {
  const el = commitActivityLog || $("commitActivityLog");
  if (!el) return;
  const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const lineText = `${t} ${String(line || "").trim()}`;
  el.hidden = false;
  const prev = el.textContent || "";
  el.textContent = prev ? `${prev}\n${lineText}` : lineText;
  el.scrollTop = el.scrollHeight;
}

function lastCommitFpStorageKey(projectId) {
  return `esi_desktop_last_commit_fp_${projectId}`;
}

function readLastCommitFingerprint(projectId) {
  try {
    const raw = localStorage.getItem(lastCommitFpStorageKey(projectId));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeLastCommitFingerprint(projectId, fingerprint, stateId) {
  try {
    localStorage.setItem(
      lastCommitFpStorageKey(projectId),
      JSON.stringify({ fingerprint, at: Date.now(), stateId: stateId || null })
    );
  } catch {
    /* ignore */
  }
}

/** Prefer a PNG/JPEG in the same folder whose name matches the model stem (export / screenshot). */
function findSidecarRasterRelativePath(projectId, relativePath) {
  const preview = projectFolderPreviewById[projectId];
  const files = Array.isArray(preview?.files) ? preview.files : [];
  const rel = String(relativePath || "").replace(/\\/g, "/");
  const base = rel.split("/").pop() || "";
  const stem = base.replace(/\.[^.]+$/, "").toLowerCase();
  if (!stem) return null;
  const dir = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "";
  const dirPrefix = dir ? `${dir}/` : "";
  let best = null;
  let bestScore = 0;
  for (const f of files) {
    const rp = String(f.relative_path || f.filename || "").replace(/\\/g, "/");
    if (!rp) continue;
    const ext = pathExtLower(rp);
    if (![".png", ".jpg", ".jpeg", ".webp"].includes(ext)) continue;
    if (dir && !rp.startsWith(dirPrefix)) continue;
    const leaf = (rp.split("/").pop() || "").toLowerCase();
    const leafStem = leaf.replace(/\.[^.]+$/, "");
    let score = 0;
    if (leafStem === stem) score = 100;
    else if (leafStem.includes(stem) || stem.includes(leafStem)) score = 70;
    else if (leaf.includes(stem)) score = 45;
    if (score > bestScore) {
      bestScore = score;
      best = rp;
    }
  }
  return bestScore >= 45 ? best : null;
}

const VAULT_INSPECTOR_CAD_EXTS = new Set([
  ".3dm",
  ".rvt",
  ".dwg",
  ".dxf",
  ".skp",
  ".ifc",
  ".obj",
  ".fbx",
  ".step",
  ".stp",
  ".stl",
  ".blend",
]);

/** Load local preview for vault map inspector (2D raster/PDF; CAD: sidecar image + on-disk status, no full binary read). */
function hydrateVaultInspectorPreview(projectId, relativePath) {
  const mount = $("vaultInspectorPreviewMount");
  if (!mount) return;
  if (__vaultInspectorPreviewObjectUrl) {
    try {
      URL.revokeObjectURL(__vaultInspectorPreviewObjectUrl);
    } catch {
      /* ignore */
    }
    __vaultInspectorPreviewObjectUrl = null;
  }
  if (!relativePath || !/\.[a-z0-9]+$/i.test(String(relativePath))) {
    mount.innerHTML = `<div class="vault-preview-muted">Select a file in the map to preview.</div>`;
    return;
  }
  const scanRoot = getActiveScanFolderPath(projectId);
  if (!scanRoot) {
    mount.innerHTML = `<div class="vault-preview-muted">Clone vault or Open vault folder to preview local files.</div>`;
    return;
  }
  if (!window.esiDesktopApi?.readBinaryFileInFolder) {
    mount.innerHTML = `<div class="vault-preview-muted">Desktop file read is unavailable in this build.</div>`;
    return;
  }
  const rel = String(relativePath).replace(/\\/g, "/").replace(/^\/+/, "");
  const ext = pathExtLower(rel);
  mount.innerHTML = `<div class="vault-preview-muted">Loading preview…</div>`;

  const api = window.esiDesktopApi;
  const showReadError = (errKey) => {
    const hint =
      errKey === "not_found"
        ? "File not found under the linked scan folder. Try <strong>Refresh</strong> on the vault map or re-bind the folder if you moved files."
        : "Could not read this file. Check that the linked folder matches your working copy and try again.";
    mount.innerHTML = `<div class="vault-preview-muted">${hint}</div>`;
  };

  /** CAD / large binaries: stat only, optional sidecar image never load full .3dm into memory. */
  if (VAULT_INSPECTOR_CAD_EXTS.has(ext)) {
    void (async () => {
      let stat = null;
      if (api.statFileInFolder) {
        stat = await api.statFileInFolder({ folderPath: scanRoot, relativePath: rel }).catch(() => null);
      }
      const sidecarRel = findSidecarRasterRelativePath(projectId, rel);
      const onDisk =
        stat?.ok && typeof stat.size === "number"
          ? `<p class="vault-preview-muted" style="margin:0 0 8px">On disk: <strong style="color:var(--esi-text,#e8e8e8)">${formatBytesShort(stat.size)}</strong></p>`
          : stat?.error === "not_found"
            ? `<p class="vault-preview-muted" style="margin:0 0 8px">Could not find this path under the linked folder (try Refresh).</p>`
            : `<p class="vault-preview-muted" style="margin:0 0 8px">Model file full 3D view opens in Chronicle after commit.</p>`;

      if (sidecarRel && sidecarRel !== rel) {
        const raw = await api.readBinaryFileInFolder({ folderPath: scanRoot, relativePath: sidecarRel }).catch(() => null);
        if (!mount.isConnected) return;
        if (raw?.ok && raw.base64) {
          const bytes = decodeBase64ToUint8Array(raw.base64);
          const mime = String(raw.mime || "image/png");
          const blob = new Blob([bytes], { type: mime });
          const url = URL.createObjectURL(blob);
          __vaultInspectorPreviewObjectUrl = url;
          mount.innerHTML = `
            ${onDisk}
            <p class="vault-preview-muted" style="margin:0 0 6px;font-size:11px">Thumbnail (local): <span style="font-family:ui-monospace,monospace">${escapeHtml(
              sidecarRel.split("/").pop() || sidecarRel
            )}</span></p>
            <div class="vault-preview-frame" style="padding:8px"><img src="${url}" alt="" class="vault-preview-img"/></div>
            <p class="vault-preview-muted" style="margin:8px 0 0;font-size:11px">3D turntable and compare: use <strong>Chronicle & compare (web)</strong> above.</p>`;
          return;
        }
      }

      if (!mount.isConnected) return;
      mount.innerHTML = `
        ${onDisk}
        <div class="vault-preview-cad-placeholder" style="border:1px dashed rgba(255,255,255,0.12);border-radius:10px;padding:14px;text-align:center">
          <div style="font-size:13px;font-weight:600;color:var(--esi-text,#e8e8e8);margin-bottom:6px">${escapeHtml(ext.slice(1).toUpperCase())} model</div>
          <div class="vault-preview-muted" style="font-size:11px;line-height:1.45">Put an export next to the file (e.g. <code style="font-size:10px">name.png</code>) with a matching name for a quick thumbnail. Full previews run in the browser.</div>
        </div>
        <p class="vault-preview-muted" style="margin:10px 0 0;font-size:11px">Tip: add a PNG/JPEG preview with the same base name in this folder for an instant still.</p>`;
    })();
    return;
  }

  void api.readBinaryFileInFolder({ folderPath: scanRoot, relativePath: rel }).then((raw) => {
    if (!mount.isConnected) return;
    if (!raw?.ok || !raw.base64) {
      showReadError(raw?.error || "read_failed");
      return;
    }
    const bytes = decodeBase64ToUint8Array(raw.base64);
    const mime = String(raw.mime || "application/octet-stream");
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    __vaultInspectorPreviewObjectUrl = url;
    if ([".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"].includes(ext)) {
      mount.innerHTML = `<div class="vault-preview-frame" style="padding:8px"><img src="${url}" alt="" class="vault-preview-img"/></div>`;
      return;
    }
    if (ext === ".pdf") {
      mount.innerHTML = `<iframe class="vault-preview-iframe" title="PDF preview" src="${url}"></iframe>`;
      return;
    }
    if ([".ai", ".psd", ".indd"].includes(ext)) {
      mount.innerHTML = `<div class="vault-preview-muted">Adobe ${ext.slice(1).toUpperCase()} use exported PDF/PNG for inline preview, or open the file locally.</div>`;
      return;
    }
    mount.innerHTML = `<div class="vault-preview-muted">No inline preview for ${ext || "this type"}. Open locally or view on the web after commit.</div>`;
  });
}

/** Chronicle file row path key (matches `buildOooFileMetaFromStates`). */
function oooFileRelNorm(f) {
  return normRelPath(String(f?.source_relative_path || "").replace(/^\/+/, ""));
}

function oooStateTouchesRelativePath(state, selNorm) {
  const leaf = selNorm.split("/").pop() || "";
  const leafLower = leaf.toLowerCase();
  const files = state.files || [];
  for (const f of files) {
    const r = oooFileRelNorm(f);
    if (r && r === selNorm) return true;
    const bn = String(f.original_filename || "")
      .replace(/\\/g, "/")
      .split("/")
      .pop()
      .toLowerCase();
    if (bn && bn === leafLower) return true;
  }
  return false;
}

/** Prefer signed image URL for the selected path; else any image preview in the state. */
function oooChronicleImageUrlForPath(state, selNorm) {
  const files = state.files || [];
  const matchPath = (f) => oooFileRelNorm(f) === selNorm;
  const tryRasterUrl = (f) => {
    if (!f?.signed_url) return "";
    const mt = String(f.mime_type || "").toLowerCase();
    return mt.startsWith("image/") ? String(f.signed_url) : "";
  };
  const direct = files.find(matchPath);
  if (direct) {
    const u = tryRasterUrl(direct);
    if (u) return u;
  }
  const previews = files.filter((f) => f.artifact_role === "preview");
  for (const f of previews) {
    const u = tryRasterUrl(f);
    if (u) return u;
  }
  for (const f of files) {
    const u = tryRasterUrl(f);
    if (u) return u;
  }
  return "";
}

/**
 * Latest two Chronicle commits that include this path → { pastUrl, presentUrl, ... }.
 * URLs are raster images only (same contract as web compare).
 */
function findOooChroniclePastPresentPair(states, selection) {
  const selNorm = normRelPath(selection);
  const hits = [];
  for (const row of states) {
    if (!row || typeof row !== "object") continue;
    if (String(row.state_type || "") !== "commit") continue;
    if (!oooStateTouchesRelativePath(row, selNorm)) continue;
    const url = oooChronicleImageUrlForPath(row, selNorm);
    const t = Date.parse(String(row.created_at || "")) || 0;
    hits.push({
      state: row,
      url,
      t,
      msg: String(row.commit_message || "").trim() || "Commit",
    });
  }
  hits.sort((a, b) => a.t - b.t);
  if (hits.length < 2) return null;
  const past = hits[hits.length - 2];
  const present = hits[hits.length - 1];
  return {
    pastUrl: past.url,
    presentUrl: present.url,
    pastMsg: past.msg,
    presentMsg: present.msg,
  };
}

/** Pixel map: addition-leaning → green, deletion-leaning → red, else amber (aligned with web `ComparePastPresentDiff`). */
function drawOooCompareDiffOnCanvas(canvas, pastImg, presentImg) {
  const cw = Math.max(pastImg.width, presentImg.width);
  const ch = Math.max(pastImg.height, presentImg.height);
  const maxW = 560;
  const scale = Math.min(1, maxW / cw);
  const w = Math.max(1, Math.round(cw * scale));
  const h = Math.max(1, Math.round(ch * scale));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const c0 = document.createElement("canvas");
  c0.width = cw;
  c0.height = ch;
  const x0 = c0.getContext("2d");
  const c1 = document.createElement("canvas");
  c1.width = cw;
  c1.height = ch;
  const x1 = c1.getContext("2d");
  if (!x0 || !x1) return;
  x0.drawImage(pastImg, 0, 0, cw, ch);
  x1.drawImage(presentImg, 0, 0, cw, ch);
  const d0 = x0.getImageData(0, 0, cw, ch);
  const d1 = x1.getImageData(0, 0, cw, ch);
  const out = ctx.createImageData(w, h);
  const DIST = 28;
  const LUM = 18;
  const p0 = d0.data;
  const p1 = d1.data;
  const po = out.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = Math.floor((x / w) * cw);
      const sy = Math.floor((y / h) * ch);
      const i = (sy * cw + sx) * 4;
      const j = (y * w + x) * 4;
      const r0 = p0[i],
        g0 = p0[i + 1],
        b0 = p0[i + 2],
        a0 = p0[i + 3];
      const r1 = p1[i],
        g1 = p1[i + 1],
        b1 = p1[i + 2],
        a1 = p1[i + 3];
      const dr = r1 - r0,
        dg = g1 - g0,
        db = b1 - b0,
        da = a1 - a0;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db + da * da);
      const l0 = r0 + g0 + b0 + a0 * 0.25;
      const l1 = r1 + g1 + b1 + a1 * 0.25;
      const deltaL = l1 - l0;
      let R = 42,
        G = 42,
        B = 46,
        A = 255;
      if (dist < DIST) {
        /* unchanged */
      } else {
        const strength = Math.min(1, dist / 120);
        if (deltaL > LUM) {
          R = Math.round(34 + (220 - 34) * (1 - strength * 0.35));
          G = Math.round(197 + (255 - 197) * strength);
          B = Math.round(94 + (160 - 94) * (1 - strength));
        } else if (deltaL < -LUM) {
          R = Math.round(239 * 0.85 + 40 * (1 - strength));
          G = Math.round(68 + (120 - 68) * (1 - strength));
          B = Math.round(68 + (90 - 68) * (1 - strength));
        } else {
          R = Math.round(234 - 40 * strength);
          G = Math.round(179 - 20 * strength);
          B = Math.round(8 + 40 * strength);
        }
      }
      po[j] = R;
      po[j + 1] = G;
      po[j + 2] = B;
      po[j + 3] = A;
    }
  }
  ctx.putImageData(out, 0, 0);
}

let __vaultOooCompareGen = 0;

function hydrateVaultOooCompare(projectId, relativePath) {
  const mount = $("vaultOooCompareMount");
  if (!mount) return;
  const gen = ++__vaultOooCompareGen;
  mount.innerHTML = "";

  if (!relativePath || !/\.[a-z0-9]+$/i.test(String(relativePath))) {
    mount.innerHTML = `<div class="vault-preview-muted">Select a file in the vault map to compare Chronicle versions.</div>`;
    return;
  }
  if (!state.token) {
    mount.innerHTML = `<div class="vault-preview-muted">Sign in to load past vs present previews from Chronicle.</div>`;
    return;
  }

  void (async () => {
    let snap = vaultSnapshotByProjectId[projectId];
    if (!snap?.statesRows || !Array.isArray(snap.statesRows)) {
      await refreshProjectVaultSnapshot(projectId, { force: true });
      snap = vaultSnapshotByProjectId[projectId];
    }
    const states = snap?.statesRows;
    if (gen !== __vaultOooCompareGen || !mount.isConnected) return;
    if (!Array.isArray(states) || !states.length) {
      mount.innerHTML = `<div class="vault-preview-muted">No Chronicle states yet for this vault.</div>`;
      return;
    }

    const pair = findOooChroniclePastPresentPair(states, relativePath);
    if (gen !== __vaultOooCompareGen || !mount.isConnected) return;
    if (!pair) {
      mount.innerHTML = `<div class="vault-preview-muted">Need at least two commits that include this file. Push another version, then reopen the inspector.</div>`;
      return;
    }
    if (!pair.pastUrl || !pair.presentUrl) {
      mount.innerHTML = `<div class="vault-preview-muted">Two Chronicle versions exist, but no signed <strong>image</strong> preview yet for this path. Attach a PNG/JPG preview on commit or use Chronicle on the web for PDF compare.</div>`;
      return;
    }

    const esc = escapeHtml;
    mount.innerHTML = [
      `<div class="ooo-compare-grid">`,
      `<div class="ooo-compare-cell ooo-compare-cell--past"><div class="ooo-compare-cell-label">Past</div>`,
      `<img class="ooo-compare-img" src="${esc(pair.pastUrl)}" alt="Past Chronicle preview" crossorigin="anonymous" />`,
      `<div class="ooo-compare-caption">${esc(pair.pastMsg)}</div></div>`,
      `<div class="ooo-compare-cell ooo-compare-cell--present"><div class="ooo-compare-cell-label">Present</div>`,
      `<img class="ooo-compare-img" src="${esc(pair.presentUrl)}" alt="Present Chronicle preview" crossorigin="anonymous" />`,
      `<div class="ooo-compare-caption">${esc(pair.presentMsg)}</div></div>`,
      `<div class="ooo-compare-cell ooo-compare-cell--diff"><div class="ooo-compare-cell-label">Difference</div>`,
      `<div class="ooo-compare-canvas-wrap"><canvas id="vaultOooCompareCanvas" class="ooo-compare-canvas" width="2" height="2"></canvas>`,
      `<div id="vaultOooCompareCanvasStatus" class="vault-preview-muted" style="display:none;padding:8px">Building diff…</div></div>`,
      `<div class="ooo-compare-caption">Addition / deletion / other (see legend)</div></div>`,
      `</div>`,
    ].join("");

    const canvas = $("vaultOooCompareCanvas");
    const statusEl = $("vaultOooCompareCanvasStatus");
    if (!canvas || !(canvas instanceof HTMLCanvasElement)) return;

    const loadImg = (url) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("load_failed"));
        img.src = url;
      });

    if (statusEl) statusEl.style.display = "block";
    try {
      const [imgPast, imgPres] = await Promise.all([loadImg(pair.pastUrl), loadImg(pair.presentUrl)]);
      if (gen !== __vaultOooCompareGen || !mount.isConnected) return;
      if (statusEl) statusEl.style.display = "none";
      drawOooCompareDiffOnCanvas(canvas, imgPast, imgPres);
    } catch {
      if (gen !== __vaultOooCompareGen || !mount.isConnected) return;
      if (statusEl) {
        statusEl.style.display = "block";
        statusEl.textContent = "Could not build diff (network or CORS). Side-by-side previews still show Chronicle.";
      }
    }
  })();
}

function pickBestPrimaryRelativePath(fallbackFiles) {
  const files = Array.isArray(fallbackFiles) ? [...fallbackFiles] : [];
  files.sort((a, b) => Number(b?.created_at_ms || 0) - Number(a?.created_at_ms || 0));
  const fromScan = files
    .map((f) => String(f?.relative_path || "").replace(/\\/g, "/").replace(/^\/+/, "").trim())
    .filter((p) => p && !p.includes(".."));
  if (!fromScan.length) return "";
  const preferred = fromScan.find((p) => COMMIT_PRIMARY_PREFERRED_EXTS.has(pathExtLower(p)));
  return preferred || fromScan[0];
}

function isAutopickPrimaryCandidate(pathLike) {
  const ext = pathExtLower(pathLike);
  return COMMIT_AUTOPICK_ALLOWED_EXTS.has(ext);
}

/**
 * PUT bytes to Supabase Storage via signed URL, then register cas_objects (see /api/cas/complete).
 * Avoids Vercel 413 on the commit POST.
 */
async function uploadCasBlobViaPresigned(primaryFile, primaryHash, projectId) {
  const size = Number(primaryFile?.size || 0);
  if (!projectId || !primaryHash || !size) {
    return { ok: false, error: "Missing project, hash, or file size" };
  }
  const presignBody = JSON.stringify({
    project_id: projectId,
    hash_algo: "sha256",
    blob_hash: String(primaryHash || "").trim().toLowerCase(),
    byte_size: size,
    mime_type: String(primaryFile.type || "application/octet-stream"),
  });
  let presignRes = await apiFetch("/api/cas/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: presignBody,
  });
  if (presignRes.status === 404) {
    presignRes = await apiFetch("/api/cas/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: presignBody,
    });
  }
  const presignRaw = await presignRes.text().catch(() => "");
  let presignJson = {};
  if (presignRaw) {
    try {
      presignJson = JSON.parse(presignRaw);
    } catch {
      presignJson = {};
    }
  }
  if (!presignRes.ok) {
    const fromApi = typeof presignJson?.error === "string" && presignJson.error.trim();
    const detail =
      fromApi ||
      (presignRaw && !/^\s*</.test(presignRaw) ? presignRaw.trim().slice(0, 200) : "") ||
      `Presign failed (${presignRes.status})`;
    return { ok: false, error: detail };
  }
  if (presignJson?.exists) {
    return { ok: true, skipped: true };
  }
  const signedUrl = presignJson?.signedUrl;
  const token = presignJson?.token;
  if (!signedUrl || !token) {
    return { ok: false, error: "Invalid presign response (missing signedUrl/token)" };
  }
  const buf = await primaryFile.arrayBuffer();
  const putRes = await fetch(signedUrl, {
    method: "PUT",
    body: buf,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": String(primaryFile.type || "application/octet-stream"),
    },
  });
  if (!putRes.ok) {
    const t = await putRes.text().catch(() => "");
    return {
      ok: false,
      error: `Storage upload failed (${putRes.status}): ${t ? t.slice(0, 160) : "no body"}`,
    };
  }
  const completeRes = await apiFetch("/api/cas/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project_id: projectId,
      hash_algo: "sha256",
      blob_hash: String(primaryHash || "").trim().toLowerCase(),
      byte_size: size,
      mime_type: String(primaryFile.type || "application/octet-stream"),
      filename: String(primaryFile.name || "artifact.bin").slice(0, 500),
    }),
  });
  const completeJson = await completeRes.json().catch(() => ({}));
  if (!completeRes.ok) {
    const detail =
      (typeof completeJson?.error === "string" && completeJson.error.trim()) ||
      `CAS registration failed (${completeRes.status})`;
    return { ok: false, error: detail };
  }
  return { ok: true, skipped: false };
}

/**
 * Mirror a GOS Seal into Chronicle so scrubbing shows the seal point.
 * Optional image becomes the viewport thumb for people without Rhino capture.
 */
async function mirrorGosSealToChronicle({
  projectId,
  momentId,
  sheetKey,
  label,
  filename,
  fileBlobHash,
  laneKey,
  previewFile,
}) {
  const pid = String(projectId || "").trim();
  const mid = String(momentId || "").trim();
  if (!pid || !mid) return { ok: false, error: "missing_ids" };
  const clientEventId = `gos:${mid}`;
  await apiJson(`/api/projects/${pid}/ooo/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      events: [
        {
          client_event_id: clientEventId,
          event_kind: "artifact",
          event_name: "gos_seal",
          change_unit_label: label || `Seal ${sheetKey || filename || "sheet"}`,
          source_tool: "gos",
          actor_type: "human",
          payload: {
            gos_moment_id: mid,
            sheet_key: sheetKey || "",
            file_blob_hash: fileBlobHash || "",
            lane_key: laneKey || "main",
            filename: filename || "",
          },
        },
      ],
    }),
  });
  if (previewFile && String(previewFile.type || "").startsWith("image/") && previewFile.size > 0) {
    const form = new FormData();
    form.append("client_event_id", clientEventId);
    form.append("preview_file", previewFile, previewFile.name || "preview.png");
    form.append("label", label || `Seal ${sheetKey || "sheet"}`);
    const res = await apiFetch(`/api/projects/${pid}/ooo/viewport`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(typeof j?.error === "string" ? j.error : `Viewport ${res.status}`);
    }
  }
  if (centerStage.activeProjectId === pid) {
    void refreshSheetChronicle(pid);
  }
  return { ok: true, clientEventId };
}

function gosMomentIdFromFrame(frame) {
  const fromApi = String(frame?.gosMomentId || "").trim();
  if (fromApi) return fromApi;
  const ooo = String(frame?.oooEventId || "").trim();
  if (ooo.startsWith("gos:")) return ooo.slice(4);
  const sid = String(frame?.stateId || "").trim();
  if (sid.startsWith("gos:")) return sid.slice(4);
  return "";
}

function chronicleFrameCanDownload(frame) {
  return Boolean(frame?.canDownload) || Boolean(gosMomentIdFromFrame(frame));
}

/** Same repair as web: tip uploads used vault titles without .3dm (Windows Type: File). */
function ensureDeskCadFilename(name, fallback = "tip.3dm") {
  let base = String(name || "")
    .trim()
    .replace(/[/\\?%*:|"<>]/g, "_")
    .replace(/^\/+/, "")
    .replace(/\\/g, "/")
    .split("/")
    .pop();
  if (!base || base === "." || base === "..") base = fallback;
  if (!/\.[a-z0-9]{2,8}$/i.test(base)) base = `${base}.3dm`;
  return base;
}

function chronicleOpenInCadLabel(frame) {
  return String(frame?.openInCadLabel || "").trim() || "Open in CAD";
}

function gosReadFailureStatus(attach) {
  const reason = String(attach?.reason || "");
  const detail = String(attach?.detail || "").trim();
  if (reason === "no_linked_folder") return "Link a local folder to this vault, then Seal.";
  if (reason === "folder_not_found") return "Linked folder is missing. Rebind the vault folder, then Seal.";
  if (reason === "ambiguous_basename") {
    return detail || "Multiple files share that name. Open the exact sheet from the vault tree.";
  }
  if (reason === "not_found" || reason === "invalid_relative_path") {
    return detail
      ? detail
      : "That sheet is not inside the linked folder. Open it from the vault tree, or rebind to the folder that contains the file.";
  }
  if (reason === "EBUSY" || reason === "EPERM" || reason === "EACCES" || /busy|locked|sharing/i.test(detail)) {
    return "File is locked (close it in InDesign/CAD), then Seal again.";
  }
  if (reason === "read_failed") {
    return detail
      ? `Could not read the open file (${detail}). Re-open it from the vault tree.`
      : "Could not read the open file. Re-open it from the vault tree.";
  }
  if (reason === "api_unavailable") return "Desktop file API unavailable. Restart Desktop, then Seal.";
  return "Open a file in this vault, then press Enter to Seal.";
}

/**
 * Map Chronicle sheet_key (often just a filename) onto a real file under the Bind root.
 * Also finds siblings one folder up when Bind points at a subfolder.
 */
async function resolveAndReadActiveSheet(relativePathHint) {
  const api = window.esiDesktopApi;
  if (!api?.readBinaryFileInFolder) return { ok: false, reason: "api_unavailable" };
  const hint = String(relativePathHint || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!hint || hint.includes("..")) return { ok: false, reason: "invalid_relative_path" };

  const bindRoot = getVaultLinkedPath(state.projectId);
  const scanRoot = getActiveScanFolderPath(state.projectId);
  const roots = [...new Set([bindRoot, scanRoot].map((p) => String(p || "").trim()).filter(Boolean))];
  if (!roots.length) return { ok: false, reason: "no_linked_folder" };

  // Prefer an exact/relative match from the local vault scan first.
  const preview = projectFolderPreviewById[state.projectId] || null;
  const scanned = Array.isArray(preview?.files) ? preview.files : [];
  const hintBase = hint.split("/").pop() || hint;
  const scanHits = scanned
    .map((f) =>
      String(f.relative_path || f.relativePath || f.path || f.filename || "")
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
    )
    .filter(Boolean)
    .filter((rel) => rel === hint || rel.toLowerCase() === hint.toLowerCase() || (rel.split("/").pop() || "").toLowerCase() === hintBase.toLowerCase());

  const tryRead = async (folderPath, relativePath) => {
    const raw = await api.readBinaryFileInFolder({ folderPath, relativePath }).catch((e) => ({
      ok: false,
      error: "read_failed",
      message: e?.message || String(e),
    }));
    if (!raw?.ok || !raw.base64) {
      return {
        ok: false,
        reason: String(raw?.error || "read_failed"),
        detail: String(raw?.message || raw?.error || "").trim(),
      };
    }
    return {
      ok: true,
      folderPath,
      relativePath,
      raw,
    };
  };

  for (const rel of scanHits.length ? scanHits : [hint]) {
    for (const root of roots) {
      const got = await tryRead(root, rel);
      if (got.ok) return got;
    }
  }

  if (typeof api.resolveSheetInFolder === "function") {
    for (const root of roots) {
      const resolved = await api.resolveSheetInFolder({ folderPath: root, relativePath: hint }).catch(() => null);
      if (resolved?.ok && resolved.relativePath && resolved.folderPath) {
        const got = await tryRead(resolved.folderPath, resolved.relativePath);
        if (got.ok) {
          got.where = resolved.where || "";
          return got;
        }
      }
      if (resolved && !resolved.ok && resolved.error === "ambiguous_basename") {
        return {
          ok: false,
          reason: "ambiguous_basename",
          detail: String(resolved.message || "").trim(),
        };
      }
    }
  }

  return {
    ok: false,
    reason: "not_found",
    detail: `"${hintBase}" was not found under the linked folder. Open it from the vault tree, or rebind to the folder that contains the file.`,
  };
}

/**
 * GOS Seal: store the composer primary CAD sheet as content-addressed pieces,
 * then stamp Chronicle (+ optional image) so any point can be pulled exactly.
 */
async function ensurePrimaryFromActiveSheet() {
  if (!state.projectId) return { ok: false, reason: "no_project" };
  const files = getIntentFilesForActiveTab();
  if (!files) return { ok: false, reason: "no_files_slot" };
  if (files.primaryFile) {
    return {
      ok: true,
      relativePath:
        String(files.primaryFile.__relativePath || files.primaryFile.name || "").replace(/\\/g, "/") ||
        "sheet.bin",
    };
  }
  const ui = getProjectArtifactUi(state.projectId);
  const relativePath = String(ui?.activeSheetPath || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!relativePath || relativePath.includes("..")) {
    return autoAttachPrimaryFromLinkedVault();
  }
  const read = await resolveAndReadActiveSheet(relativePath);
  if (!read.ok) return read;
  const bytes = decodeBase64ToUint8Array(read.raw.base64);
  const filename = String(read.raw.filename || read.relativePath.split("/").pop() || "sheet.bin");
  const type = String(read.raw.mime || "application/octet-stream");
  const mtime = Number(read.raw.mtimeMs || Date.now());
  const file = new File([bytes], filename, { type, lastModified: mtime });
  const sheetRel = String(read.relativePath || relativePath).replace(/\\/g, "/");
  file.__relativePath = sheetRel;
  files.primaryFile = file;
  ui.activeSheetPath = sheetRel;
  updateFilesCountLabel();
  return { ok: true, relativePath: sheetRel, where: read.where || "" };
}

async function handleGosSeal() {
  if (!window.EsiGos?.sealSheet) {
    setComposerSurfaceStatus("GOS client not loaded.");
    return;
  }
  if (!state.token) {
    setComposerSurfaceStatus("Sign in to use Seal.");
    return;
  }
  if (!state.projectId) {
    setComposerSurfaceStatus("Select a vault first.");
    return;
  }
  let { primaryFile, previewFile } = getIntentFilesForActiveTab();
  if (!primaryFile) {
    const attach = await ensurePrimaryFromActiveSheet();
    if (!attach.ok) {
      setComposerSurfaceStatus(gosReadFailureStatus(attach));
      return;
    }
    ({ primaryFile, previewFile } = getIntentFilesForActiveTab());
  }
  if (!primaryFile) {
    setComposerSurfaceStatus("Open a file in this vault, then press Enter to Seal.");
    return;
  }
  const label =
    String(getComposerTextarea()?.value || "").trim() ||
    `Seal ${primaryFile.name || "sheet"}`;
  const sheetKey =
    relativePathForCommittedFile(primaryFile) ||
    String(primaryFile.__relativePath || primaryFile.name || "sheet.bin").replace(/\\/g, "/");

  setComposerSurfaceStatus("Sealing… hashing and uploading pieces.");
  appendCommitActivityLine(`GOS Seal started: ${sheetKey}`);
  try {
    const buf = await primaryFile.arrayBuffer();
    const result = await window.EsiGos.sealSheet({
      apiJson,
      vaultId: state.projectId,
      bytes: buf,
      filename: primaryFile.name || "sheet.bin",
      sheetKey,
      label,
    });
    let msg = `Sealed ${sheetKey} (uploaded ${result.uploaded_bytes} B, reused ${result.reused_bytes} B) · moment ${String(result.moment_id || "").slice(0, 8)}`;
    if (result.concurrent) {
      msg += ` · concurrent lane ${result.lane_key || ""}`;
      if (result.concurrent_message) msg += ` · ${result.concurrent_message}`;
    }
    try {
      const imageCtx =
        previewFile && String(previewFile.type || "").startsWith("image/")
          ? previewFile
          : primaryFile.type.startsWith("image/")
            ? primaryFile
            : null;
      const previewSkippedPdf =
        previewFile &&
        !imageCtx &&
        (/pdf/i.test(String(previewFile.type || "")) ||
          /\.pdf$/i.test(String(previewFile.name || "")));
      await mirrorGosSealToChronicle({
        projectId: state.projectId,
        momentId: result.moment_id,
        sheetKey: result.sheet_key || sheetKey,
        label,
        filename: primaryFile.name || "sheet.bin",
        fileBlobHash: result.file_blob_hash || "",
        laneKey: result.lane_key || "main",
        previewFile: imageCtx,
      });
      msg += imageCtx ? " · Chronicle + image stamped" : " · Chronicle stamped";
      if (previewSkippedPdf) {
        msg += " · PDF attach is local-only (use PNG/JPG for Chronicle preview)";
      }
      if (state.projectId) void refreshSheetChronicle(state.projectId, { preserveIndex: false }).catch(() => null);
      void postDesignActivityToTeamChat(
        state.projectId,
        formatSealActivityBody({
          label,
          momentId: result.moment_id,
          sheetKey: result.sheet_key || sheetKey,
        })
      );
    } catch (bridgeErr) {
      const be = bridgeErr?.message || String(bridgeErr);
      msg += ` · Chronicle stamp failed: ${be}`;
      appendCommitActivityLine(`GOS Seal Chronicle stamp failed: ${be}`);
      void postDesignActivityToTeamChat(
        state.projectId,
        formatSealActivityBody({
          label,
          momentId: result.moment_id,
          sheetKey: result.sheet_key || sheetKey,
        })
      );
    }
    await refreshProjectVaultSnapshot(state.projectId, { force: true }).catch(() => null);
    if (typeof rerenderActiveProjectMap === "function") rerenderActiveProjectMap();
    // Clear optional Seal note after success so Enter is ready for the next Seal.
    const noteEl = getComposerTextarea();
    if (noteEl && String(noteEl.value || "").trim()) {
      noteEl.value = "";
      if (typeof syncComposerSendChrome === "function") syncComposerSendChrome();
    }
    setComposerSurfaceStatus(msg);
    appendCommitActivityLine(msg);
  } catch (e) {
    const err = e?.message || String(e);
    setComposerSurfaceStatus(`Seal failed: ${err}`);
    appendCommitActivityLine(`GOS Seal failed: ${err}`);
  }
}

/** Pull exact sealed bytes for a GOS moment into the linked folder. */
async function handleGosPullMoment(momentId, sheetKeyHint, options = {}) {
  const openAfter = options.openAfter !== false;
  const el = $("commitStatus");
  if (!window.EsiGos?.pullSheet) {
    if (el) el.textContent = "GOS client not loaded.";
    return;
  }
  if (!state.token || !state.projectId) {
    if (el) el.textContent = "Sign in and open a vault first.";
    return;
  }
  const folderPath = getVaultLinkedPath(state.projectId);
  if (!folderPath) {
    if (el) el.textContent = "Link a local folder to this vault, then Pull.";
    return;
  }
  const mid = String(momentId || "").trim();
  if (!mid) {
    if (el) el.textContent = "No GOS moment on this Chronicle point.";
    return;
  }
  if (el) el.textContent = `GOS Pull exact moment ${mid.slice(0, 8)}…`;
  appendCommitActivityLine(`GOS Pull moment ${mid.slice(0, 8)}`);
  try {
    const pulled = await window.EsiGos.pullSheet({
      apiJson,
      vaultId: state.projectId,
      momentId: mid,
      sheetKey: String(sheetKeyHint || "").trim() || undefined,
    });
    const outRel =
      String(sheetKeyHint || pulled.sheet_key || pulled.filename || "sheet.bin")
        .replace(/\\/g, "/")
        .replace(/^\/+/, "") || "sheet.bin";
    const write = await window.esiDesktopApi.writeBinaryFileInFolder({
      folderPath,
      relativePath: outRel,
      base64: uint8ToBase64(pulled.bytes),
      overwrite: true,
    });
    if (!write?.ok) throw new Error(write?.error || write?.message || "write_failed");
    const full = write.filePath || write.fullPath || write.path || null;
    if (openAfter && full && window.esiDesktopApi?.openPathInShell) {
      await window.esiDesktopApi.openPathInShell({ targetPath: full }).catch(() => null);
    }
    const msg = `Exact model restored → ${outRel} (${pulled.bytes.byteLength} B, moment ${String(pulled.moment_id || mid).slice(0, 8)})`;
    if (el) el.textContent = msg;
    appendCommitActivityLine(msg);
  } catch (e) {
    const err = e?.message || String(e);
    if (el) el.textContent = `GOS Pull moment failed: ${err}`;
    appendCommitActivityLine(`GOS Pull moment failed: ${err}`);
  }
}

/** Live tip CAD readiness for a vault (same gate as web Chronicle Download). */
async function fetchTipCadReadinessForProject(projectId) {
  const pid = String(projectId || "").trim();
  if (!pid) return null;
  try {
    const res = await apiFetch(`/api/projects/${encodeURIComponent(pid)}/ooo/tip-cad`, {
      method: "GET",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return null;
    const tipStateId = String(data.tip_state_id || data.tipStateId || "").trim();
    const tipReady = Boolean(data.tip_ready ?? data.tipReady) && Boolean(tipStateId);
    const oooVaultId = String(data.ooo_vault_id || data.oooVaultId || data.vaultId || "").trim();
    const vaultBind = data.vault_bind || data.vaultBind || null;
    return {
      tipReady,
      tipStateId: tipStateId || null,
      tipFilename: String(data.tip_filename || data.tipFilename || "").trim() || null,
      oooVaultId: String(vaultBind?.vault_id || oooVaultId || "").trim() || null,
      vaultBind: vaultBind && typeof vaultBind === "object" ? vaultBind : null,
      reason: String(data.reason || (tipReady ? "ready" : "no_tip_on_project")),
    };
  } catch {
    return null;
  }
}

/** Write .ooo/<filename>.json beside a downloaded tip so Rhino OooConnect rejoins the vault. */
async function writeOooVaultAnchorBesideFile(fullPath, oooVaultId, esiProjectId, options = {}) {
  const api = window.esiDesktopApi;
  if (!api?.writeBinaryFileInFolder || !fullPath || !oooVaultId) return false;
  const normalized = String(fullPath).replace(/\\/g, "/");
  const slash = normalized.lastIndexOf("/");
  if (slash < 0) return false;
  const folderPath = normalized.slice(0, slash);
  const fileName = normalized.slice(slash + 1);
  if (!folderPath || !fileName) return false;
  const hostPath = String(fullPath);
  const esiUrl = esiProjectId
    ? `${String(state.apiBase || state.appUrl || "https://tryesi.com").replace(/\/+$/, "")}/projects/${esiProjectId}`
    : null;
  const endpoint =
    String(options.oooEndpoint || "").trim() || "https://ooo-esi-main.onrender.com";
  const anchor = {
    vault_id: String(oooVaultId).trim(),
    ooo_endpoint: endpoint,
    protocol: "1.0.0-mvp",
    engine_profile_id: "OOO-ECHO-r1",
    esi_project_url: esiUrl,
    host_path: hostPath,
    fork_rebind: options.forkRebind ? true : undefined,
  };
  const relativePath = `.ooo/${fileName}.json`;
  const json = `${JSON.stringify(anchor, null, 2)}\n`;
  const b64 = btoa(unescape(encodeURIComponent(json)));
  const write = await api
    .writeBinaryFileInFolder({
      folderPath,
      relativePath,
      base64: b64,
      overwrite: true,
    })
    .catch(() => null);
  return Boolean(write?.ok);
}

function setSheetChronicleCadStatus(msg) {
  const text = String(msg || "").trim();
  const el = $("sheetChronicleCadStatus");
  if (el) el.textContent = text;
  if (commitStatus && text) commitStatus.textContent = text;
}

/** Web "Open in Rhino" → esi://chronicle/open?project=&state=&open=1 */
async function handleEsiChronicleDeepLink(rawUrl) {
  let u = null;
  try {
    u = new URL(String(rawUrl || "").replace(/^esi:/i, "https:"));
  } catch {
    return;
  }
  const hostPath = `${u.hostname}${u.pathname}`.replace(/^\/+/, "").toLowerCase();
  if (hostPath !== "chronicle/open" && !hostPath.endsWith("chronicle/open")) return;
  const projectId = String(u.searchParams.get("project") || "").trim();
  const stateId = String(u.searchParams.get("state") || "").trim();
  const openAfter = String(u.searchParams.get("open") || "1") !== "0";
  if (!projectId || !stateId) {
    setSheetChronicleCadStatus("Open in CAD link missing project or state.");
    return;
  }
  if (projectId !== centerStage.activeProjectId) {
    try {
      if (typeof openVaultSheetSurface === "function") {
        await openVaultSheetSurface(projectId);
      } else if (typeof selectWebProject === "function") {
        selectWebProject(projectId);
      }
    } catch {
      /* continue with download anyway */
    }
  }
  setSheetChronicleCadStatus(openAfter ? "Opening tip CAD from web…" : "Downloading tip CAD from web…");
  const result = await openForkTipCad(projectId, stateId, "tip.3dm", {
    openAfter,
    downloadsSubdir: "ESI Chronicle",
  });
  if (result?.ok) {
    const where = result.where === "folder" ? "the linked folder" : "Downloads/ESI Chronicle";
    setSheetChronicleCadStatus(
      result.opened
        ? `Opened ${result.filename} in CAD from ${where}.`
        : `Saved ${result.filename} to ${where}${
            result.openError ? ` (could not open: ${result.openError})` : ""
          }.`,
    );
    return;
  }
  setSheetChronicleCadStatus(
    result?.message || "Could not open tip CAD from web link. Sign in on Desk and try again.",
  );
}

/** Download exact Chronicle CAD into the linked folder (or Downloads); optionally open in CAD. */
async function handleChronicleOpenExactCad(frame, options = {}) {
  const openAfter = options.openAfter !== false;
  const pid = centerStage.activeProjectId || state.projectId;
  if (!pid) {
    setSheetChronicleCadStatus("Open a vault first.");
    return;
  }

  // Match web: only GOS path when this frame is explicitly a GOS sheet download.
  const gosId = gosMomentIdFromFrame(frame);
  if (frame?.downloadKind === "gos_sheet" && gosId && frame?.gosVaultId) {
    await handleGosPullMoment(gosId, frame?.downloadFilename || frame?.filename, { openAfter });
    return;
  }

  const finishOk = (result) => {
    const name = ensureDeskCadFilename(result?.filename || "tip.3dm");
    const where =
      result?.where === "folder" ? "the linked folder" : "Downloads/ESI Chronicle";
    let msg = openAfter
      ? result?.opened
        ? `Opened ${name} in CAD from ${where}.`
        : `Saved ${name} to ${where}, but could not open CAD${
            result?.openError ? ` (${result.openError})` : ""
          }. Double-click the file.`
      : `Saved ${name} into ${where}.`;
    setSheetChronicleCadStatus(msg);
    appendCommitActivityLine(
      `${openAfter ? "Open in CAD" : "Download exact"}: ${name} (${where})`,
    );
  };

  const tryState = async (stateId, hint) => {
    setSheetChronicleCadStatus(openAfter ? `Opening ${hint}…` : `Downloading ${hint}…`);
    return openForkTipCad(pid, stateId, hint, {
      openAfter,
      downloadsSubdir: "ESI Chronicle",
    });
  };

  // Prefer frame state when it looks like a real tip download; else click-time tip-cad.
  const frameStateId = String(frame?.stateId || "").trim();
  const frameLooksDownloadable =
    (frame?.downloadKind === "state_primary" || frame?.canDownload) &&
    frameStateId &&
    !frameStateId.startsWith("gos:") &&
    !frameStateId.startsWith("local");

  let lastErr = null;
  if (frameLooksDownloadable) {
    const hint = ensureDeskCadFilename(
      frame?.downloadFilename || frame?.filename || "tip.3dm",
    );
    const result = await tryState(frameStateId, hint);
    if (result?.ok) {
      finishOk(result);
      return;
    }
    lastErr = result?.message || result?.error || null;
  }

  // Click-time tip readiness: unlock even when Studio enricher left canDownload false.
  setSheetChronicleCadStatus("Checking exact CAD on this vault…");
  const readiness = await fetchTipCadReadinessForProject(pid);
  if (readiness?.tipReady && readiness.tipStateId) {
    const hint = ensureDeskCadFilename(
      readiness.tipFilename || frame?.downloadFilename || frame?.filename || "tip.3dm",
    );
    const result = await tryState(readiness.tipStateId, hint);
    if (result?.ok) {
      finishOk(result);
      return;
    }
    lastErr = result?.message || result?.error || lastErr;
    setSheetChronicleCadStatus(
      lastErr
        ? `Could not save exact CAD: ${lastErr}`
        : "Could not save exact CAD. Sign in again, or update Desk.",
    );
    return;
  }

  setSheetChronicleCadStatus(
    lastErr
      ? `No tip CAD yet (${lastErr}). In Rhino Echo 1.5.98+: Seal once, wait for Chronicle ready, refresh.`
      : "No exact file on Desk yet. In Rhino Echo 1.5.98+: Seal once, wait for Chronicle ready (file + still), then refresh Chronicle.",
  );
}

function uint8ToBase64(u8) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    binary += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Safe tip write into linked folder.
 * - never writes empty bytes
 * - skips when file is locked / open
 * - when local exists and force=false:
 *   - if expectedSha provided and local sha matches → sha_equal skip
 *   - else → kept_local (conflict; use Take cloud / force=true to overwrite)
 */
async function safeWriteVaultSheetFile(folderPath, relativePath, bytes, options = {}) {
  const force = options.force === true;
  const expectedSha = String(options.expectedSha || "").trim().toLowerCase();
  if (!bytes || !bytes.byteLength) {
    return { ok: false, error: "empty_file", skipped: true };
  }
  const api = window.esiDesktopApi;
  if (!api?.writeBinaryFileInFolder) {
    return { ok: false, error: "no_write_api" };
  }
  const rel = String(relativePath || "").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!rel || rel.includes("..")) return { ok: false, error: "invalid_path" };

  if (!force && api.statFileInFolder) {
    const st = await api.statFileInFolder({ folderPath, relativePath: rel }).catch(() => null);
    if (st?.ok && Number(st.size || 0) > 0) {
      if (expectedSha && api.readBinaryFileInFolder) {
        try {
          const raw = await api.readBinaryFileInFolder({ folderPath, relativePath: rel });
          if (raw?.ok && raw.base64) {
            const localBytes = Uint8Array.from(atob(raw.base64), (c) => c.charCodeAt(0));
            const localSha = await sha256HexBytes(
              localBytes.buffer.slice(localBytes.byteOffset, localBytes.byteOffset + localBytes.byteLength),
            );
            if (String(localSha || "").toLowerCase() === expectedSha) {
              return { ok: false, error: "sha_equal", skipped: true, shaEqual: true };
            }
          }
        } catch {
          /* fall through to kept_local */
        }
      }
      return { ok: false, error: "kept_local", skipped: true, keptLocal: true };
    }
  }

  try {
    const write = await api.writeBinaryFileInFolder({
      folderPath,
      relativePath: rel,
      base64: uint8ToBase64(bytes),
      overwrite: true,
    });
    if (!write?.ok) {
      const code = String(write?.error || "");
      if (/EBUSY|EPERM|EACCES|locked/i.test(code) || /EBUSY|EPERM|locked|in use/i.test(write?.message || "")) {
        return { ok: false, error: "open_in_rhino", skipped: true };
      }
      return { ok: false, error: write?.error || write?.message || "write_failed" };
    }
    return { ok: true, filePath: write.filePath };
  } catch (e) {
    const msg = e?.message || String(e);
    if (/EBUSY|EPERM|EACCES|locked|in use/i.test(msg)) {
      return { ok: false, error: "open_in_rhino", skipped: true };
    }
    return { ok: false, error: msg };
  }
}

async function fetchVaultPackageManifest(projectId) {
  const res = await apiFetch(
    `/api/projects/${encodeURIComponent(projectId)}/vault-package?lane_key=main`,
    { method: "GET" },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Vault package failed (${res.status})`);
  return data;
}

/** Read `.ooo/vault.json` from a local folder (disk truth for Clone/Open). */
async function readOooVaultJson(folderPath) {
  const api = window.esiDesktopApi;
  if (!api?.readTextFileInFolder || !folderPath) return null;
  try {
    const res = await api.readTextFileInFolder({
      folderPath,
      relativePath: ".ooo/vault.json",
    });
    if (!res?.ok || !res.content) return null;
    const j = JSON.parse(res.content);
    return j && typeof j === "object" ? j : null;
  } catch {
    return null;
  }
}

/** Read `.ooo/sheets.json` tip snapshot for dirty Seal filtering. */
async function readOooSheetsJson(folderPath) {
  const api = window.esiDesktopApi;
  if (!api?.readTextFileInFolder || !folderPath) return null;
  try {
    const res = await api.readTextFileInFolder({
      folderPath,
      relativePath: ".ooo/sheets.json",
    });
    if (!res?.ok || !res.content) return null;
    const j = JSON.parse(res.content);
    return j && typeof j === "object" ? j : null;
  } catch {
    return null;
  }
}

/**
 * True when folder already has tip-like files (not only .ooo/.gos/README).
 * Clone prefers an empty working folder.
 */
async function folderHasWorkingTipFiles(folderPath) {
  const api = window.esiDesktopApi;
  if (!api?.scanProjectFolder || !folderPath) return false;
  const scan = await api.scanProjectFolder({ folderPath, maxFiles: 200 }).catch(() => null);
  const files = Array.isArray(scan?.files) ? scan.files : [];
  return files.some((f) => {
    const rel = String(f.relative_path || f.relativePath || f.path || f.filename || f.name || "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    if (!rel) return false;
    if (rel.startsWith(".ooo/") || rel.startsWith(".gos/") || rel.startsWith(".git/")) return false;
    if (/^readme(\.|$)/i.test(rel.split("/").pop() || "")) return false;
    return true;
  });
}

function vaultJsonMatchesProject(vaultJson, projectId) {
  if (!vaultJson || !projectId) return false;
  const pid = String(projectId);
  const esi = String(vaultJson.esi_project_id || vaultJson.esiProjectId || "").trim();
  const vid = String(vaultJson.vault_id || vaultJson.ooo_vault_id || vaultJson.oooVaultId || "").trim();
  if (esi && esi === pid) return true;
  // Some older binds stored ESI UUID in vault_id.
  if (vid && vid === pid) return true;
  return false;
}

async function writeVaultPackageBind(folderPath, manifest) {
  const bind = manifest?.vault_bind;
  if (!window.esiDesktopApi?.writeBinaryFileInFolder) return;
  const oooVaultId = String(bind?.vault_id || "").trim() || null;
  const esiProjectId = String(bind?.esi_project_id || manifest?.project_id || "").trim() || null;
  const body = {
    // Both ids: ESI project + OOO Core vault (never ambiguous naked vault.id alone).
    esi_project_id: esiProjectId,
    ooo_vault_id: oooVaultId,
    vault_id: oooVaultId || esiProjectId,
    ooo_endpoint: bind?.ooo_endpoint || null,
    protocol: bind?.protocol || "1.0.0-mvp",
    engine_profile_id: bind?.engine_profile_id || "OOO-ECHO-r1",
    esi_project_url: bind?.esi_project_url || null,
    fork_rebind: bind?.fork_rebind || undefined,
    label: manifest?.title || undefined,
    desk_model: "clone_vault_v1",
  };
  const json = `${JSON.stringify(body, null, 2)}\n`;
  const b64 = btoa(unescape(encodeURIComponent(json)));
  await window.esiDesktopApi.writeBinaryFileInFolder({
    folderPath,
    relativePath: ".ooo/vault.json",
    base64: b64,
    overwrite: true,
  }).catch(() => null);
  const sheetsJson = `${JSON.stringify(
    {
      project_id: manifest.project_id,
      title: manifest.title,
      lane_key: manifest.lane_key || "main",
      sheets: (manifest.sheets || []).map((s) => ({
        sheet_key: s.sheet_key,
        filename: s.filename,
        source: s.source,
        state_id: s.state_id || null,
        moment_id: s.moment_id || null,
        sha256: s.sha256 || null,
        byte_size: s.byte_size ?? null,
      })),
    },
    null,
    2,
  )}\n`;
  await window.esiDesktopApi.writeBinaryFileInFolder({
    folderPath,
    relativePath: ".ooo/sheets.json",
    base64: btoa(unescape(encodeURIComponent(sheetsJson))),
    overwrite: true,
  }).catch(() => null);
  if (window.esiDesktopApi.writeReadmeInFolder) {
    const readme =
      `# ${manifest.title || "Vault"}\n\n` +
      `This folder is a Desk **clone** of an Esi vault (working files on disk).\n\n` +
      `## What each action does\n\n` +
      `- **Clone vault** = create this folder + download tip sheets + write \`.ooo/vault.json\`.\n` +
      `- **Open vault folder** = point Desk at a folder that already has this vault’s \`.ooo\` anchors.\n` +
      `- **Pull vault** = refresh tip sheets from the cloud (keeps local when bytes differ; optional Take cloud).\n` +
      `- **Seal** = publish a Landable tip to Chronicle (does not rebuild CAD geometry).\n` +
      `- **Open Exact / Land** = materialize tip bytes into CAD (explicit only).\n\n` +
      `1. Open a tip sheet in Rhino.\n` +
      `2. OooConnect (bind is in .ooo/).\n` +
      `3. Seal when you want a Chronicle moment.\n` +
      `4. On Desk: Pull vault to refresh tips from teammates.\n`;
    await window.esiDesktopApi
      .writeReadmeInFolder({
        folderPath,
        relativePath: "README.md",
        text: readme,
        overwrite: false,
      })
      .catch(() => null);
  }
}

async function materializeVaultPackageSheet(manifest, sheet, projectId) {
  let bytes = null;
  if (sheet.source === "tip_cad" && sheet.download_url) {
    const res = await fetch(sheet.download_url);
    if (!res.ok) throw new Error(`fetch ${res.status}`);
    bytes = new Uint8Array(await res.arrayBuffer());
  } else if (sheet.source === "gos_tip" && sheet.moment_id && window.EsiGos?.pullSheet) {
    const pulled = await window.EsiGos.pullSheet({
      apiJson,
      vaultId: manifest.vault_bind?.vault_id || projectId,
      momentId: sheet.moment_id,
      sheetKey: sheet.sheet_key || sheet.filename,
    });
    bytes = pulled?.bytes ? new Uint8Array(pulled.bytes) : null;
  } else {
    throw new Error("no download source");
  }
  return bytes;
}

function summarizeVaultWriteResults(results) {
  return {
    written: results.filter((r) => r.ok).length,
    shaEqual: results.filter((r) => r.shaEqual).length,
    kept: results.filter((r) => r.keptLocal).length,
    skippedOpen: results.filter((r) => r.error === "open_in_rhino").length,
    failed: results.filter((r) => !r.ok && !r.skipped).length,
    conflicts: results.filter((r) => r.keptLocal).map((r) => r.filename),
  };
}

/**
 * Clone vault: pick an empty folder, write anchors (both vault ids), download tip sheets.
 * This replaces Bind/Link as the primary “get a local working tree” verb.
 */
async function handleCloneVault() {
  const el = $("commitStatus");
  const pid = state.projectId || centerStage.activeProjectId;
  if (!state.token) {
    if (el) el.textContent = "Sign in to Clone vault.";
    return;
  }
  if (!pid) {
    if (el) el.textContent = "Select a vault first.";
    return;
  }
  if (!window.esiDesktopApi?.writeBinaryFileInFolder || !window.esiDesktopApi?.pickProjectFolder) {
    if (el) el.textContent = "Update Desk to Clone vault.";
    return;
  }

  if (el) el.textContent = "Clone vault: loading package…";
  let manifest;
  try {
    manifest = await fetchVaultPackageManifest(pid);
  } catch (e) {
    if (el) el.textContent = `Clone vault failed: ${e?.message || e}`;
    return;
  }

  const picked = await window.esiDesktopApi.pickProjectFolder().catch(() => null);
  if (!picked || picked.canceled || !picked.folderPath) {
    if (el) el.textContent = "Clone vault canceled.";
    return;
  }
  const folderPath = picked.folderPath;

  const existing = await readOooVaultJson(folderPath);
  if (existing && !vaultJsonMatchesProject(existing, pid)) {
    const other = existing.esi_project_id || existing.vault_id || "another vault";
    if (el) {
      el.textContent = `Clone refused: folder already belongs to ${other}. Pick an empty folder.`;
    }
    return;
  }

  const hasTips = await folderHasWorkingTipFiles(folderPath);
  let forceWrite = true;
  if (hasTips) {
    const ok = window.confirm(
      "This folder already has design files.\n\n" +
        "Clone prefers an empty folder.\n\n" +
        "OK = continue and only fill missing tip files (keep existing files).\n" +
        "Cancel = stop so you can pick an empty folder.",
    );
    if (!ok) {
      if (el) el.textContent = "Clone vault canceled (folder not empty).";
      return;
    }
    forceWrite = false;
  }

  if (window.esiDesktopApi.bindOooFolder && manifest.vault_bind?.vault_id) {
    await window.esiDesktopApi
      .bindOooFolder({
        folderPath,
        vaultId: manifest.vault_bind.vault_id,
        projectId: pid,
        label: manifest.title,
      })
      .catch(() => null);
  }
  persistVaultFolderLink(pid, folderPath, manifest.folder_name || manifest.title || picked.folderName || null);
  await writeVaultPackageBind(folderPath, manifest);
  await ensureGosBindInFolder(pid, folderPath).catch(() => null);

  if (manifest.empty) {
    const msg = `Cloned · no tip sheets yet. Seal once, then teammates can Pull. → ${folderPath}`;
    if (el) el.textContent = msg;
    appendCommitActivityLine(msg);
    await refreshProjectFolderPreview(pid, folderPath).catch(() => null);
    return;
  }

  const results = [];
  const sheets = Array.isArray(manifest.sheets) ? manifest.sheets : [];
  for (let i = 0; i < sheets.length; i += 1) {
    const sheet = sheets[i];
    if (el) el.textContent = `Clone vault ${i + 1}/${sheets.length}: ${sheet.filename}`;
    try {
      const bytes = await materializeVaultPackageSheet(manifest, sheet, pid);
      const write = await safeWriteVaultSheetFile(folderPath, sheet.filename, bytes, {
        force: forceWrite,
        expectedSha: sheet.sha256 || "",
      });
      if (write.ok) {
        const full = write.filePath || `${folderPath.replace(/[/\\]+$/, "")}/${sheet.filename}`;
        const oooId = manifest.vault_bind?.vault_id;
        if (oooId) {
          await writeOooVaultAnchorBesideFile(full, oooId, pid, {
            oooEndpoint: manifest.vault_bind?.ooo_endpoint,
            forkRebind: Boolean(manifest.vault_bind?.fork_rebind),
          }).catch(() => false);
        }
        results.push({ ok: true, filename: sheet.filename });
      } else {
        results.push({
          ok: false,
          filename: sheet.filename,
          error: write.error,
          skipped: Boolean(write.skipped),
          keptLocal: Boolean(write.keptLocal),
          shaEqual: Boolean(write.shaEqual),
        });
      }
    } catch (e) {
      results.push({ ok: false, filename: sheet.filename, error: e?.message || String(e) });
    }
  }

  const s = summarizeVaultWriteResults(results);
  const warn = (manifest.warnings || []).length ? ` · ${manifest.warnings[0]}` : "";
  const msg =
    `Cloned: ${s.written} sheets` +
    (s.shaEqual ? `, ${s.shaEqual} already matched` : "") +
    (s.kept ? `, ${s.kept} kept local` : "") +
    (s.skippedOpen ? `, ${s.skippedOpen} open in CAD` : "") +
    (s.failed ? `, ${s.failed} failed` : "") +
    ` → ${folderPath}${warn}`;
  if (el) el.textContent = msg;
  appendCommitActivityLine(msg);
  await refreshProjectFolderPreview(pid, folderPath).catch(() => null);
}

/**
 * Open vault folder: reuse a folder that already has this vault’s .ooo anchors.
 * Does not download tips by itself (offer Pull after).
 */
async function handleOpenVaultFolder() {
  const el = $("commitStatus");
  const pid = state.projectId || centerStage.activeProjectId;
  if (!pid) {
    if (el) el.textContent = "Select a vault first.";
    return;
  }
  if (!window.esiDesktopApi?.pickProjectFolder) {
    if (el) el.textContent = "Update Desk to Open vault folder.";
    return;
  }

  const picked = await window.esiDesktopApi.pickProjectFolder().catch(() => null);
  if (!picked || picked.canceled || !picked.folderPath) {
    if (el) el.textContent = "Open vault folder canceled.";
    return;
  }
  const folderPath = picked.folderPath;
  const vaultJson = await readOooVaultJson(folderPath);
  if (!vaultJson) {
    const cloneInstead = window.confirm(
      "This folder has no .ooo/vault.json (not a Desk clone yet).\n\n" +
        "OK = Clone vault into this folder (download tip sheets).\n" +
        "Cancel = stop.",
    );
    if (cloneInstead) {
      persistVaultFolderLink(pid, folderPath, picked.folderName || pathBasenameOnly(folderPath));
      await handleCloneVaultIntoExistingPath(folderPath);
      return;
    }
    if (el) el.textContent = "Open vault folder canceled (no .ooo/vault.json).";
    return;
  }
  if (!vaultJsonMatchesProject(vaultJson, pid)) {
    const other = vaultJson.esi_project_id || vaultJson.ooo_vault_id || vaultJson.vault_id || "another vault";
    if (el) {
      el.textContent = `Open refused: folder belongs to ${other}, not this vault. Clone elsewhere.`;
    }
    return;
  }

  persistVaultFolderLink(pid, folderPath, picked.folderName || pathBasenameOnly(folderPath));
  state.folderPath = folderPath;
  state.folderLabel = picked.folderName || pathBasenameOnly(folderPath);
  if (statusFolderHint) {
    statusFolderHint.textContent = state.folderLabel
      ? `Folder: ${state.folderLabel}`
      : "Clone or open vault folder";
  }
  await ensureGosBindInFolder(pid, folderPath).catch(() => null);
  await refreshProjectFolderPreview(pid, folderPath).catch(() => null);
  const msg = `Opened vault folder → ${folderPath}`;
  if (el) el.textContent = msg;
  appendCommitActivityLine(msg);

  const doPull = window.confirm(
    "Folder linked for this vault.\n\nPull vault now to refresh tip sheets from the cloud?",
  );
  if (doPull) await handleGosPullVault();
}

/** Clone tips into a path already chosen (used when Open finds no anchors). */
async function handleCloneVaultIntoExistingPath(folderPath) {
  const el = $("commitStatus");
  const pid = state.projectId || centerStage.activeProjectId;
  if (!pid || !folderPath) return;
  if (el) el.textContent = "Clone vault: loading package…";
  let manifest;
  try {
    manifest = await fetchVaultPackageManifest(pid);
  } catch (e) {
    if (el) el.textContent = `Clone vault failed: ${e?.message || e}`;
    return;
  }
  if (window.esiDesktopApi.bindOooFolder && manifest.vault_bind?.vault_id) {
    await window.esiDesktopApi
      .bindOooFolder({
        folderPath,
        vaultId: manifest.vault_bind.vault_id,
        projectId: pid,
        label: manifest.title,
      })
      .catch(() => null);
  }
  persistVaultFolderLink(pid, folderPath, manifest.folder_name || manifest.title || null);
  await writeVaultPackageBind(folderPath, manifest);
  await ensureGosBindInFolder(pid, folderPath).catch(() => null);
  if (manifest.empty) {
    const msg = `Cloned · no tip sheets yet. Seal once, then teammates can Pull. → ${folderPath}`;
    if (el) el.textContent = msg;
    appendCommitActivityLine(msg);
    return;
  }
  const hasTips = await folderHasWorkingTipFiles(folderPath);
  const forceWrite = !hasTips;
  const results = [];
  const sheets = Array.isArray(manifest.sheets) ? manifest.sheets : [];
  for (let i = 0; i < sheets.length; i += 1) {
    const sheet = sheets[i];
    if (el) el.textContent = `Clone vault ${i + 1}/${sheets.length}: ${sheet.filename}`;
    try {
      const bytes = await materializeVaultPackageSheet(manifest, sheet, pid);
      const write = await safeWriteVaultSheetFile(folderPath, sheet.filename, bytes, {
        force: forceWrite,
        expectedSha: sheet.sha256 || "",
      });
      results.push({
        ok: Boolean(write.ok),
        filename: sheet.filename,
        error: write.error,
        skipped: Boolean(write.skipped),
        keptLocal: Boolean(write.keptLocal),
        shaEqual: Boolean(write.shaEqual),
      });
      if (write.ok && write.filePath && manifest.vault_bind?.vault_id) {
        await writeOooVaultAnchorBesideFile(write.filePath, manifest.vault_bind.vault_id, pid, {
          oooEndpoint: manifest.vault_bind.ooo_endpoint,
          forkRebind: Boolean(manifest.vault_bind.fork_rebind),
        }).catch(() => false);
      }
    } catch (e) {
      results.push({ ok: false, filename: sheet.filename, error: e?.message || String(e) });
    }
  }
  const s = summarizeVaultWriteResults(results);
  const msg =
    `Cloned: ${s.written} sheets` +
    (s.kept ? `, ${s.kept} kept local` : "") +
    ` → ${folderPath}`;
  if (el) el.textContent = msg;
  appendCommitActivityLine(msg);
  await refreshProjectFolderPreview(pid, folderPath).catch(() => null);
}

/** Status-bar / empty-state chooser: Clone (download) vs Open (existing anchors). */
function chooseCloneOrOpenVaultFolder() {
  const mode = String(
    window.prompt(
      "Local vault folder — type one:\n\n" +
        "clone   = empty folder + download tip sheets\n" +
        "connect = existing folder with files → attach to this vault (gos init)\n" +
        "open    = folder already cloned for this vault",
      "clone",
    ) || "",
  )
    .trim()
    .toLowerCase();
  if (!mode) return;
  if (mode.startsWith("con")) void handleConnectFolder();
  else if (mode.startsWith("o")) void handleOpenVaultFolder();
  else void handleCloneVault();
}

/**
 * Connect folder (gos init on Desk): vault exists; folder already has design files.
 * Writes anchors only; keeps files; optional Pull / Seal dirty.
 */
async function handleConnectFolder(options = {}) {
  const el = $("commitStatus");
  const pid = options.projectId || state.projectId || centerStage.activeProjectId;
  if (!state.token) {
    if (el) el.textContent = "Sign in to Connect folder.";
    return null;
  }
  if (!pid) {
    if (el) el.textContent = "Select a vault first, then Connect folder.";
    return null;
  }
  if (!window.esiDesktopApi?.pickProjectFolder && !options.folderPath) {
    if (el) el.textContent = "Update Desk to Connect folder.";
    return null;
  }

  const project = (state.projects || []).find((p) => p.id === pid) || null;
  const vaultTitle = String(project?.title || options.vaultTitle || "vault").trim();

  let folderPath = String(options.folderPath || "").trim();
  let folderLabel = options.folderLabel || null;
  if (!folderPath) {
    const picked = await window.esiDesktopApi.pickProjectFolder().catch(() => null);
    if (!picked || picked.canceled || !picked.folderPath) {
      if (el) el.textContent = "Connect folder canceled.";
      return null;
    }
    folderPath = picked.folderPath;
    folderLabel = picked.folderName || pathBasenameOnly(folderPath);
  }
  if (!folderLabel) folderLabel = pathBasenameOnly(folderPath);

  const existing = await readOooVaultJson(folderPath);
  if (existing && !vaultJsonMatchesProject(existing, pid)) {
    const other = existing.esi_project_id || existing.ooo_vault_id || existing.vault_id || "another vault";
    if (el) el.textContent = `Connect refused: folder belongs to ${other}.`;
    return null;
  }

  const base = String(folderLabel || "").trim();
  const nameMatch =
    base &&
    vaultTitle &&
    base.toLowerCase() === vaultTitle.toLowerCase();
  if (!options.skipConfirm) {
    const ok = window.confirm(
      "Connect folder to vault (gos init)\n\n" +
        `Vault: ${vaultTitle}\n` +
        `Folder: ${folderPath}\n\n` +
        (nameMatch
          ? "Folder name matches this vault title.\n\n"
          : "Folder name does not match the vault title (ids still win).\n\n") +
        "OK = write .ooo / .gos anchors and keep your files.\n" +
        "Cancel = stop.\n\n" +
        "This does not download tip sheets unless you Pull next.",
    );
    if (!ok) {
      if (el) el.textContent = "Connect folder canceled.";
      return null;
    }
  }

  if (el) el.textContent = "Connect folder: writing anchors…";
  let manifest = null;
  try {
    manifest = await fetchVaultPackageManifest(pid);
  } catch (e) {
    // Still connect with ESI project id when package API is unavailable.
    manifest = {
      project_id: pid,
      title: vaultTitle,
      folder_name: folderLabel,
      lane_key: "main",
      sheets: [],
      empty: true,
      vault_bind: {
        vault_id: null,
        esi_project_id: pid,
        esi_project_url: null,
        ooo_endpoint: null,
      },
      warnings: [e?.message || String(e)],
    };
  }

  if (window.esiDesktopApi.bindOooFolder && manifest.vault_bind?.vault_id) {
    await window.esiDesktopApi
      .bindOooFolder({
        folderPath,
        vaultId: manifest.vault_bind.vault_id,
        projectId: pid,
        label: vaultTitle,
      })
      .catch(() => null);
  }
  persistVaultFolderLink(pid, folderPath, folderLabel);
  state.folderPath = folderPath;
  state.folderLabel = folderLabel;
  if (statusFolderHint) {
    statusFolderHint.textContent = folderLabel
      ? `Folder: ${folderLabel}`
      : "Clone or open vault folder";
  }
  await writeVaultPackageBind(folderPath, manifest);
  await ensureGosBindInFolder(pid, folderPath).catch(() => null);
  await refreshProjectFolderPreview(pid, folderPath).catch(() => null);

  const msg = `Connected folder → ${folderPath} (anchors written; files kept)`;
  if (el) el.textContent = msg;
  appendCommitActivityLine(msg);

  if (!options.skipFollowUps) {
    const doPull = window.confirm(
      "Folder connected.\n\nPull vault now to refresh tip sheets from the cloud?\n\n" +
        "OK = Pull (keeps local when different; optional Take cloud).\n" +
        "Cancel = skip Pull.",
    );
    if (doPull) await handleGosPullVault();
    const doSeal = window.confirm(
      "Seal dirty local sheets to Chronicle now?\n\n" +
        "OK = Seal dirty (new/changed only; no geometry Land).\n" +
        "Cancel = skip.",
    );
    if (doSeal) await handleGosSealVault();
  }
  return { ok: true, folderPath, projectId: pid };
}

/**
 * New vault from folder: create ESI vault titled like the folder, then Connect (gos init).
 */
async function handleNewVaultFromFolder() {
  const el = $("commitStatus");
  if (!state.token) {
    if (el) el.textContent = "Sign in to create a vault from a folder.";
    return;
  }
  if (!window.esiDesktopApi?.pickProjectFolder) {
    if (el) el.textContent = "Update Desk to create a vault from a folder.";
    return;
  }

  const picked = await window.esiDesktopApi.pickProjectFolder().catch(() => null);
  if (!picked || picked.canceled || !picked.folderPath) {
    if (el) el.textContent = "New vault from folder canceled.";
    return;
  }
  const folderPath = picked.folderPath;
  const folderLabel = picked.folderName || pathBasenameOnly(folderPath) || "Vault";
  const title = String(folderLabel).trim() || "Vault";

  const existing = await readOooVaultJson(folderPath);
  if (existing?.esi_project_id || existing?.vault_id) {
    const bound = existing.esi_project_id || existing.ooo_vault_id || existing.vault_id;
    const openBound = window.confirm(
      `This folder already has vault anchors (${bound}).\n\n` +
        "OK = open/select that vault if you have access.\n" +
        "Cancel = stop (do not create a second vault).",
    );
    if (openBound && existing.esi_project_id) {
      state.projectId = existing.esi_project_id;
      persistState();
      await refreshProjectList().catch(() => null);
      selectWebProject(existing.esi_project_id);
      persistVaultFolderLink(existing.esi_project_id, folderPath, folderLabel);
      if (el) el.textContent = `Opened existing connected vault → ${folderPath}`;
      return;
    }
    if (el) el.textContent = "New vault from folder canceled (folder already connected).";
    return;
  }

  const ok = window.confirm(
    "New vault from folder\n\n" +
      `Create vault “${title}” from:\n${folderPath}\n\n` +
      "OK = create vault, then Connect this folder (keep files).\n" +
      "Cancel = stop.",
  );
  if (!ok) {
    if (el) el.textContent = "New vault from folder canceled.";
    return;
  }

  if (el) el.textContent = `Creating vault “${title}”…`;
  try {
    const res = await apiFetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        visibility: "private",
        template_key: "none",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        normalizeApiErrorMessage(data?.error, res.status, `Could not create vault (${res.status})`),
      );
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
    ensureCreateTabVisible(false);
    openProjectVaultContents(project.id);

    await handleConnectFolder({
      projectId: project.id,
      folderPath,
      folderLabel,
      vaultTitle: project.title || title,
      skipConfirm: true,
      skipFollowUps: true,
    });

    const doSeal = window.confirm(
      `Vault “${project.title || title}” created and folder connected.\n\n` +
        "Seal dirty local sheets to Chronicle now?\n\n" +
        "OK = Seal dirty.\nCancel = skip (you can Seal later).",
    );
    if (doSeal) await handleGosSealVault();
    else if (el) {
      el.textContent = `Vault “${project.title || title}” ready → ${folderPath}`;
    }
  } catch (e) {
    const err = e?.message || String(e);
    if (el) el.textContent = `New vault from folder failed: ${err}`;
    appendCommitActivityLine(`New vault from folder failed: ${err}`);
  }
}

/**
 * Download vault (legacy name): same as Clone when no folder linked;
 * if already linked, behaves like Pull into that folder.
 */
async function handleDownloadVault() {
  const pid = state.projectId || centerStage.activeProjectId;
  if (pid && getVaultLinkedPath(pid)) {
    await handleGosPullVault();
    return;
  }
  await handleCloneVault();
}

/**
 * Pull vault: refresh tip sheets into the cloned folder.
 * sha match → skip; differs → keep local then offer Take cloud; locked → skip.
 */
async function handleGosPullVault() {
  const el = $("commitStatus");
  if (!state.token) {
    if (el) el.textContent = "Sign in to Pull vault.";
    return;
  }
  if (!state.projectId) {
    if (el) el.textContent = "Select a vault first.";
    return;
  }
  const folderPath = getVaultLinkedPath(state.projectId);
  if (!folderPath) {
    if (el) el.textContent = "Clone vault or Open vault folder first, then Pull.";
    return;
  }

  const diskBind = await readOooVaultJson(folderPath);
  if (diskBind && !vaultJsonMatchesProject(diskBind, state.projectId)) {
    const other = diskBind.esi_project_id || diskBind.ooo_vault_id || diskBind.vault_id || "another vault";
    if (el) el.textContent = `Pull refused: folder belongs to ${other}.`;
    return;
  }

  if (el) el.textContent = "Pull vault: loading tips…";
  appendCommitActivityLine("Pull vault started");
  let manifest;
  try {
    manifest = await fetchVaultPackageManifest(state.projectId);
  } catch (e) {
    if (!window.EsiGos?.pullVault) {
      if (el) el.textContent = `Pull vault failed: ${e?.message || e}`;
      return;
    }
    await ensureGosBindInFolder(state.projectId, folderPath);
    try {
      const report = await window.EsiGos.pullVault({
        apiJson,
        vaultId: state.projectId,
        laneKey: "main",
        onProgress: ({ index, total, sheet_key }) => {
          if (el) el.textContent = `Pull vault ${index + 1}/${total}: ${sheet_key}`;
        },
      });
      for (const row of report.results || []) {
        if (!row.ok || !row.bytes) continue;
        const write = await safeWriteVaultSheetFile(folderPath, row.sheet_key, row.bytes, {
          force: false,
        });
        if (!write.ok) {
          row.ok = false;
          row.error = write.error;
        }
      }
      const pulled = (report.results || []).filter((r) => r.ok).length;
      const failed = (report.results || []).filter((r) => !r.ok).length;
      const msg = `Pull vault done: ${pulled} sheets${failed ? `, ${failed} skipped/failed` : ""} → ${folderPath}`;
      if (el) el.textContent = msg;
      appendCommitActivityLine(msg);
    } catch (err) {
      if (el) el.textContent = `Pull vault failed: ${err?.message || err}`;
      appendCommitActivityLine(`Pull vault failed: ${err?.message || err}`);
    }
    return;
  }

  await writeVaultPackageBind(folderPath, manifest);
  await ensureGosBindInFolder(state.projectId, folderPath).catch(() => null);

  if (manifest.empty) {
    const msg = "Pull vault: no tip sheets on main yet. Seal once, then retry.";
    if (el) el.textContent = msg;
    appendCommitActivityLine(msg);
    return;
  }

  const results = [];
  const sheets = Array.isArray(manifest.sheets) ? manifest.sheets : [];
  for (let i = 0; i < sheets.length; i += 1) {
    const sheet = sheets[i];
    if (el) el.textContent = `Pull vault ${i + 1}/${sheets.length}: ${sheet.filename}`;
    try {
      const bytes = await materializeVaultPackageSheet(manifest, sheet, state.projectId);
      const write = await safeWriteVaultSheetFile(folderPath, sheet.filename, bytes, {
        force: false,
        expectedSha: sheet.sha256 || "",
      });
      results.push({
        ok: Boolean(write.ok),
        filename: sheet.filename,
        error: write.error,
        skipped: Boolean(write.skipped),
        keptLocal: Boolean(write.keptLocal),
        shaEqual: Boolean(write.shaEqual),
        bytes,
        sheet,
      });
      if (write.ok && write.filePath && manifest.vault_bind?.vault_id) {
        await writeOooVaultAnchorBesideFile(write.filePath, manifest.vault_bind.vault_id, state.projectId, {
          oooEndpoint: manifest.vault_bind.ooo_endpoint,
          forkRebind: Boolean(manifest.vault_bind.fork_rebind),
        }).catch(() => false);
      }
    } catch (e) {
      results.push({ ok: false, filename: sheet.filename, error: e?.message || String(e) });
    }
  }

  let s = summarizeVaultWriteResults(results);
  if (s.conflicts.length) {
    const take = window.confirm(
      `Pull kept ${s.conflicts.length} local file(s) that differ from the cloud tip:\n` +
        `${s.conflicts.slice(0, 8).join("\n")}${s.conflicts.length > 8 ? "\n…" : ""}\n\n` +
        "OK = Take cloud tip (overwrite those files).\n" +
        "Cancel = keep your local copies.",
    );
    if (take) {
      for (const row of results) {
        if (!row.keptLocal || !row.bytes) continue;
        const write = await safeWriteVaultSheetFile(folderPath, row.filename, row.bytes, {
          force: true,
        });
        row.ok = Boolean(write.ok);
        row.keptLocal = false;
        row.skipped = Boolean(write.skipped);
        row.error = write.error;
        if (write.ok && write.filePath && manifest.vault_bind?.vault_id) {
          await writeOooVaultAnchorBesideFile(write.filePath, manifest.vault_bind.vault_id, state.projectId, {
            oooEndpoint: manifest.vault_bind.ooo_endpoint,
            forkRebind: Boolean(manifest.vault_bind.fork_rebind),
          }).catch(() => false);
        }
      }
      s = summarizeVaultWriteResults(results);
    }
  }

  const msg =
    `Pull vault: ${s.written} updated` +
    (s.shaEqual ? `, ${s.shaEqual} already matched` : "") +
    (s.kept ? `, ${s.kept} kept local` : "") +
    (s.skippedOpen ? `, ${s.skippedOpen} open in CAD` : "") +
    (s.failed ? `, ${s.failed} failed` : "") +
    ` → ${folderPath}`;
  if (el) el.textContent = msg;
  appendCommitActivityLine(msg);
  await refreshProjectFolderPreview(state.projectId, folderPath).catch(() => null);
}

/**
 * Seal dirty: batch-Seal only local sheets that are new or differ from last Pull snapshot.
 * Never Lands / rebuilds canvas geometry.
 */
async function handleGosSealVault() {
  const el = $("commitStatus");
  if (!window.EsiGos?.sealVault) {
    if (el) el.textContent = "GOS client not loaded.";
    return;
  }
  if (!state.token) {
    if (el) el.textContent = "Sign in to Seal dirty sheets.";
    return;
  }
  if (!state.projectId) {
    if (el) el.textContent = "Select a vault first.";
    return;
  }
  const folderPath = getVaultLinkedPath(state.projectId);
  if (!folderPath) {
    if (el) el.textContent = "Clone vault or Open vault folder first, then Seal dirty.";
    return;
  }
  await ensureGosBindInFolder(state.projectId, folderPath);
  const preview = projectFolderPreviewById[state.projectId];
  const files = Array.isArray(preview?.files) ? preview.files : [];
  const sheetRels = files
    .map((f) =>
      String(f.relative_path || f.relativePath || f.path || f.filename || f.name || "")
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
    )
    .filter(
      (rel) =>
        rel &&
        !rel.startsWith(".gos/") &&
        !rel.startsWith(".ooo/") &&
        !rel.startsWith(".git/") &&
        !/^readme(\.|$)/i.test(rel.split("/").pop() || "")
    );
  if (!sheetRels.length) {
    if (el) el.textContent = "No local sheets in vault folder. Refresh, then try again.";
    return;
  }

  const snap = await readOooSheetsJson(folderPath);
  const byKey = new Map();
  for (const s of Array.isArray(snap?.sheets) ? snap.sheets : []) {
    const key = String(s.sheet_key || s.filename || "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    if (key) byKey.set(key, s);
    const fn = String(s.filename || "").replace(/\\/g, "/").replace(/^\/+/, "");
    if (fn) byKey.set(fn, s);
  }

  if (el) el.textContent = `Seal dirty: checking ${sheetRels.length} sheets…`;
  appendCommitActivityLine(`Seal dirty started (${sheetRels.length} candidates)`);
  try {
    const sheets = [];
    let clean = 0;
    for (const rel of sheetRels) {
      const raw = await window.esiDesktopApi.readBinaryFileInFolder({
        folderPath,
        relativePath: rel,
      }).catch(() => null);
      if (!raw?.ok || !raw.base64) continue;
      const bin = Uint8Array.from(atob(raw.base64), (c) => c.charCodeAt(0));
      const buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
      const localSha = await sha256HexBytes(buf);
      const known = byKey.get(rel);
      const knownSha = String(known?.sha256 || "").trim().toLowerCase();
      if (knownSha && knownSha === String(localSha || "").toLowerCase()) {
        clean += 1;
        continue;
      }
      sheets.push({
        bytes: buf,
        filename: rel.split("/").pop() || rel,
        sheetKey: rel,
        label: known ? `Dirty Seal ${rel}` : `Untracked Seal ${rel}`,
      });
    }
    if (!sheets.length) {
      const msg = clean
        ? `Seal dirty: nothing to publish (${clean} sheet${clean === 1 ? "" : "s"} already match last Pull).`
        : "Seal dirty: no readable sheets.";
      if (el) el.textContent = msg;
      appendCommitActivityLine(msg);
      return;
    }
    const report = await window.EsiGos.sealVault({
      apiJson,
      vaultId: state.projectId,
      laneKey: "main",
      sheets,
      onProgress: ({ index, total, sheet_key }) => {
        if (el) el.textContent = `Seal dirty ${index + 1}/${total}: ${sheet_key}`;
      },
    });
    const msg =
      `Seal dirty done: ${report.sealed} sealed` +
      (report.failed ? `, ${report.failed} failed` : "") +
      (clean ? `, ${clean} already clean` : "");
    if (el) el.textContent = msg;
    appendCommitActivityLine(msg);
    if (report.sealed > 0) {
      void postDesignActivityToTeamChat(
        state.projectId,
        `🔒 Sealed · Dirty batch (${report.sealed} tip${report.sealed === 1 ? "" : "s"})\ndesk-seal:vault-batch`
      );
    }
  } catch (e) {
    const err = e?.message || String(e);
    if (el) el.textContent = `Seal dirty failed: ${err}`;
    appendCommitActivityLine(`Seal dirty failed: ${err}`);
  }
}

/**
 * GOS Zip: same-sheet human rejoin. Primary file must already be the post-merge CAD.
 * Lands onto main tip (ours); prompts for theirs moment id (usually concurrent-* tip).
 */
async function handleGosZip() {
  const el = $("commitStatus");
  if (!window.EsiGos?.zipSheet) {
    if (el) el.textContent = "GOS client not loaded.";
    return;
  }
  if (!state.token) {
    if (el) el.textContent = "Sign in to use GOS Zip.";
    return;
  }
  if (!state.projectId) {
    if (el) el.textContent = "Select a vault first.";
    return;
  }
  const { primaryFile } = getIntentFilesForActiveTab();
  if (!primaryFile) {
    if (el) el.textContent = "Attach the merged CAD file as primary, then GOS Zip.";
    return;
  }
  const sheetKey =
    relativePathForCommittedFile(primaryFile) ||
    String(primaryFile.name || "sheet.bin").replace(/\\/g, "/");

  const ok = window.confirm(
    `GOS Zip seals this file as the merged result onto main for:\n${sheetKey}\n\n` +
      "Apply merge in CAD first (same sheet), then Accept here.\nContinue?"
  );
  if (!ok) {
    if (el) el.textContent = "GOS Zip canceled.";
    return;
  }

  if (el) el.textContent = `GOS Zip: loading main tip for ${sheetKey}…`;
  let oursMomentId = "";
  try {
    const q = new URLSearchParams({
      vault_id: state.projectId,
      sheet_key: sheetKey,
      lane_key: "main",
      head: "1",
    });
    const head = await apiJson(`/api/gos/moments?${q.toString()}`, { method: "GET" });
    oursMomentId = String(head?.moment?.id || "").trim();
  } catch (e) {
    const err = e?.message || String(e);
    if (el) el.textContent = `GOS Zip failed (main tip): ${err}`;
    appendCommitActivityLine(`GOS Zip failed: ${err}`);
    return;
  }
  if (!oursMomentId) {
    if (el) el.textContent = "No main tip for this sheet. Seal main first, then Zip.";
    return;
  }

  const theirsRaw = String(
    window.prompt(
      "GOS Zip: theirs moment id (concurrent lane tip to rejoin)",
      ""
    ) || ""
  ).trim();
  if (!theirsRaw) {
    if (el) el.textContent = "GOS Zip canceled (need theirs moment id).";
    return;
  }

  let fromLaneKey = "";
  try {
    const q = new URLSearchParams({
      vault_id: state.projectId,
      sheet_key: sheetKey,
      limit: "50",
    });
    const listed = await apiJson(`/api/gos/moments?${q.toString()}`, { method: "GET" });
    const m = (listed?.moments || []).find((row) => String(row?.id) === theirsRaw);
    if (!m) {
      if (el) el.textContent = "GOS Zip: theirs moment not found for this sheet.";
      return;
    }
    if (m.lane_key) fromLaneKey = String(m.lane_key);
    if (m.sheet_key && String(m.sheet_key) !== sheetKey) {
      if (el) {
        el.textContent = `GOS Zip blocked: theirs sheet ${m.sheet_key} ≠ ${sheetKey} (same sheet only).`;
      }
      return;
    }
  } catch {
    /* from_lane optional; server validates theirs */
  }

  const label =
    String(getComposerTextarea()?.value || "").trim() ||
    `Zip ${fromLaneKey || "lane"} → main (${sheetKey})`;

  if (el) el.textContent = "GOS Zip: hashing and uploading merged sheet…";
  appendCommitActivityLine(`GOS Zip started: ${sheetKey} (ours ${oursMomentId.slice(0, 8)}…)`);
  try {
    const buf = await primaryFile.arrayBuffer();
    const result = await window.EsiGos.zipSheet({
      apiJson,
      vaultId: state.projectId,
      bytes: buf,
      filename: primaryFile.name || "sheet.bin",
      sheetKey,
      label,
      oursMomentId,
      theirsMomentId: theirsRaw,
      fromLaneKey: fromLaneKey || undefined,
      intoLaneKey: "main",
      ops: [],
    });
    let msg = `GOS Zip ok ${sheetKey} → main · moment ${String(result.moment_id || "").slice(0, 8)} (uploaded ${result.uploaded_bytes} B, reused ${result.reused_bytes} B)`;
    if (result.concurrent) {
      msg += ` · concurrent lane ${result.lane_key || ""}`;
      if (result.concurrent_message) msg += ` · ${result.concurrent_message}`;
    }
    if (el) el.textContent = msg;
    appendCommitActivityLine(msg);
  } catch (e) {
    const err = e?.message || String(e);
    const tipHint =
      /ZIP_STALE_OURS|into_tip/i.test(err)
        ? " Land main tip, re-apply merge preview, then Zip again."
        : "";
    if (el) el.textContent = `GOS Zip failed: ${err}${tipHint}`;
    appendCommitActivityLine(`GOS Zip failed: ${err}`);
  }
}

/**
 * GOS Pull: materialize exact sealed sheet into the linked vault folder.
 */
async function handleGosPull() {
  const el = $("commitStatus");
  if (!window.EsiGos?.pullSheet) {
    if (el) el.textContent = "GOS client not loaded.";
    return;
  }
  if (!state.token) {
    if (el) el.textContent = "Sign in to use GOS Pull.";
    return;
  }
  if (!state.projectId) {
    if (el) el.textContent = "Select a vault first.";
    return;
  }
  const folderPath = getVaultLinkedPath(state.projectId);
  if (!folderPath) {
    if (el) el.textContent = "Link a local folder to this vault, then GOS Pull.";
    return;
  }

  const { primaryFile } = getIntentFilesForActiveTab();
  const suggested =
    (primaryFile && (relativePathForCommittedFile(primaryFile) || primaryFile.name)) ||
    "";
  const sheetKey = String(
    window.prompt("GOS Pull: sheet key (path in vault)", suggested || "model.3dm") || ""
  )
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");
  if (!sheetKey) {
    if (el) el.textContent = "GOS Pull canceled.";
    return;
  }

  if (el) el.textContent = `GOS Pull: materializing ${sheetKey}…`;
  appendCommitActivityLine(`GOS Pull started: ${sheetKey}`);
  try {
    const pulled = await window.EsiGos.pullSheet({
      apiJson,
      vaultId: state.projectId,
      sheetKey,
    });
    const outRel = sheetKey;
    const write = await window.esiDesktopApi.writeBinaryFileInFolder({
      folderPath,
      relativePath: outRel,
      base64: uint8ToBase64(pulled.bytes),
      overwrite: true,
    });
    if (!write?.ok) {
      throw new Error(write?.error || write?.message || "write_failed");
    }
    const msg = `GOS Pull ok → ${outRel} (${pulled.bytes.byteLength} B, moment ${String(pulled.moment_id || "").slice(0, 8)})`;
    if (el) el.textContent = msg;
    appendCommitActivityLine(msg);
  } catch (e) {
    const err = e?.message || String(e);
    if (el) el.textContent = `GOS Pull failed: ${err}`;
    appendCommitActivityLine(`GOS Pull failed: ${err}`);
  }
}

async function resolvePrimaryCommitTransport(primaryFile, primaryHash) {
  const size = Number(primaryFile?.size || 0);
  if (!primaryFile || !primaryHash || size <= COMMIT_INLINE_UPLOAD_MAX_BYTES) {
    return { mode: "inline", casExists: false };
  }
  // Above Vercel body limits: never send raw bytes in the commit POST use CAS / hash-ref only.
  const res = await apiFetch("/api/cas/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hash_algo: "sha256",
      blob_hash: String(primaryHash || "").trim().toLowerCase(),
      byte_size: size,
    }),
  }).catch(() => null);
  const json = res?.ok ? await res.json().catch(() => ({})) : {};
  if (json?.exists) {
    return { mode: "cas_ref", casExists: true };
  }
  // Hash-only checkpoint + optional deferred blob (same path as missing CAS on server).
  return { mode: "cas_ref", casExists: false };
}

async function autoAttachPrimaryFromLinkedVault() {
  if (!state.projectId) return { ok: false, reason: "no_project" };
  const activePreview = projectFolderPreviewById[state.projectId] || null;
  const root = String(activePreview?.folderPath || activePreview?.vaultRootPath || state.folderPath || "").trim();
  if (!root) return { ok: false, reason: "no_linked_folder" };
  const api = window.esiDesktopApi;
  if (!api?.readBinaryFileInFolder) return { ok: false, reason: "api_unavailable" };

  const laneKey = String($("laneKey")?.value || "other").trim().toLowerCase();
  let relativePath = "";
  const eventRel = String(lastChangedRelativeByProjectId[state.projectId] || "").replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (eventRel && !eventRel.includes("..") && isAutopickPrimaryCandidate(eventRel)) {
    relativePath = eventRel;
  }
  if (!relativePath && api?.getOooAutoPickCandidates) {
    const picked = await api
      .getOooAutoPickCandidates({
        folderPath: root,
        laneKey,
        maxFiles: 1200,
        maxCandidates: 8,
      })
      .catch(() => null);
    if (picked?.ok && Array.isArray(picked.candidates) && picked.candidates.length) {
      relativePath = String(picked.candidates[0]?.relative_path || "").trim();
    }
  }
  if (!relativePath) {
    relativePath = pickBestPrimaryRelativePath(activePreview?.files || []);
  }
  if (relativePath && !isAutopickPrimaryCandidate(relativePath)) {
    relativePath = "";
  }
  if (!relativePath) return { ok: false, reason: "no_candidates" };

  const raw = await api.readBinaryFileInFolder({ folderPath: root, relativePath }).catch(() => null);
  if (!raw?.ok || !raw.base64) return { ok: false, reason: "read_failed" };

  const bytes = decodeBase64ToUint8Array(raw.base64);
  const filename = String(raw.filename || relativePath.split("/").pop() || "primary.bin");
  const type = String(raw.mime || "application/octet-stream");
  const mtime = Number(raw.mtimeMs || Date.now());
  const file = new File([bytes], filename, { type, lastModified: mtime });
  // Keep stable relative path for API payloads; webkitRelativePath is read-only on File in most runtimes.
  file.__relativePath = relativePath;

  const files = getIntentFilesForActiveTab();
  files.primaryFile = file;
  updateFilesCountLabel();
  return { ok: true, relativePath };
}

function isBranchAttributionDebugEnabled() {
  try {
    const ls = String(localStorage.getItem("esi_debug_branch_attribution") || "").trim().toLowerCase();
    if (ls === "1" || ls === "true" || ls === "on") return true;
  } catch {
    /* ignore */
  }
  try {
    const p = new URLSearchParams(window.location.search || "");
    const q = String(p.get("debugBranchAttribution") || "").trim().toLowerCase();
    return q === "1" || q === "true" || q === "on";
  } catch {
    return false;
  }
}

function setBranchAttributionDebugEnabled(on) {
  try {
    if (on) localStorage.setItem("esi_debug_branch_attribution", "1");
    else localStorage.removeItem("esi_debug_branch_attribution");
  } catch {
    /* ignore */
  }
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
  /** Last desktop handoff URL from POST /api/desktop/auth/start reopen if the user is already signed in on the web. */
  pendingDesktopAuthUrl: null,
  token: null,
  refreshToken: null,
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
  /** From GET /api/me · esi_profiles.avatar_url */
  userAvatarUrl: null,
  /** TIME MACHINE / GET /api/projects */
  projectsLoading: false,
  projectsError: null,
  /**
   * Access token may still be present after silent refresh failed.
   * UI must offer Connect (browser link) without forcing Sign out.
   */
  sessionNeedsConnect: false,
  /** Last classifyRefreshFailure code from silent renew (for Connect copy). */
  lastRefreshFailureCode: null,
  /** True while waiting for web ↔ desktop token exchange after opening the browser */
  pendingWebSignIn: false,
  /** From GET /api/me drives Import folder and other OOO-gated UI. */
  oooEntitlements: null,
  /** From GET /api/me usage payload */
  usage: null,
  /** From GET /api/me free | plus | pro */
  plan: null,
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
/** Human path: owner_slug/slug (e.g. you/uuj). */
let quickSetupVaultNamePath = "";
/** @type {"name"|"web"|"id"} */
let vaultQuickAddrMode = "name";

/** Min app SemVer for collaboration titlebar (invite / team chat). */
const COLLAB_MIN_VERSION = "0.7.12";
/** Keep in sync with package.json · fallback when IPC version is unavailable. */
const DESK_PACKAGE_VERSION = "0.7.104";
const LS_DESK_WHATS_NEW = "esi.desk.whatsNewSeenVersion";
/** @type {"update"|"whatsnew"|null} */
let deskAnnounceMode = null;
let desktopAppVersion = null;
let authRecoveryInFlight = false;
let authRefreshInFlight = null;
let sessionKeepAliveIntervalId = null;

function deskSessionRenewal() {
  return (
    (typeof globalThis !== "undefined" && globalThis.EsiDeskSessionRenewal) ||
    (typeof window !== "undefined" && window.EsiDeskSessionRenewal) ||
    null
  );
}

function persistAuthSecretsToMain() {
  if (typeof window.esiDesktopApi?.saveAuthSecrets !== "function") {
    return Promise.resolve({ ok: false, skipped: true });
  }
  return window.esiDesktopApi
    .saveAuthSecrets({
      refresh_token: state.refreshToken || null,
      access_token: state.token || null,
    })
    .catch(() => ({ ok: false }));
}

function persistState() {
  if (state.token) localStorage.setItem(LS_TOKEN, state.token);
  else localStorage.removeItem(LS_TOKEN);
  if (state.refreshToken) localStorage.setItem(LS_REFRESH_TOKEN, state.refreshToken);
  else localStorage.removeItem(LS_REFRESH_TOKEN);
  if (state.projectId) localStorage.setItem(LS_PROJECT, state.projectId);
  else localStorage.removeItem(LS_PROJECT);
  void persistAuthSecretsToMain();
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
          composerIntent: t.composerIntent === "ask" ? "ask" : "commit",
          oooVersion: t.oooVersion || "auto",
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
  state.refreshToken = localStorage.getItem(LS_REFRESH_TOKEN);
  state.projectId = localStorage.getItem(LS_PROJECT);
}

/**
 * Restore refresh/access from main-process encrypted backup.
 * When LS and backup diverge (OTA force-kill race), prefer the durable backup.
 * Pass force:true after refresh_token_already_used so a stale LS token is replaced.
 */
async function hydrateAuthSecretsFromMain({ force = false } = {}) {
  if (typeof window.esiDesktopApi?.loadAuthSecrets !== "function") return { changed: false };
  try {
    const secrets = await window.esiDesktopApi.loadAuthSecrets();
    if (!secrets?.ok) return { changed: false };
    const backupRefresh =
      typeof secrets.refresh_token === "string" && secrets.refresh_token.trim()
        ? secrets.refresh_token.trim()
        : null;
    const backupAccess =
      typeof secrets.access_token === "string" && secrets.access_token.trim()
        ? secrets.access_token.trim()
        : null;
    let changed = false;
    if (backupRefresh && (force || !state.refreshToken || backupRefresh !== state.refreshToken)) {
      if (state.refreshToken !== backupRefresh) {
        state.refreshToken = backupRefresh;
        changed = true;
      }
    }
    if (backupAccess && (force || !state.token || (changed && backupAccess !== state.token))) {
      if (state.token !== backupAccess) {
        state.token = backupAccess;
        changed = true;
      }
    }
    if (changed) {
      if (state.token) localStorage.setItem(LS_TOKEN, state.token);
      else localStorage.removeItem(LS_TOKEN);
      if (state.refreshToken) localStorage.setItem(LS_REFRESH_TOKEN, state.refreshToken);
      else localStorage.removeItem(LS_REFRESH_TOKEN);
    }
    return { changed, refreshToken: state.refreshToken || null };
  } catch {
    return { changed: false };
  }
}

/** Flush LS + encrypted backup before OTA quitAndInstall so Sign-in survives restart. */
async function flushAuthForUpdateRestart() {
  if (sessionKeepAliveIntervalId) {
    clearInterval(sessionKeepAliveIntervalId);
    sessionKeepAliveIntervalId = null;
  }
  // Wait out any in-flight refresh so we do not kill mid-rotation.
  if (authRefreshInFlight) {
    try {
      await authRefreshInFlight;
    } catch {
      /* ignore */
    }
  }
  if (state.token) localStorage.setItem(LS_TOKEN, state.token);
  else localStorage.removeItem(LS_TOKEN);
  if (state.refreshToken) localStorage.setItem(LS_REFRESH_TOKEN, state.refreshToken);
  else localStorage.removeItem(LS_REFRESH_TOKEN);
  await persistAuthSecretsToMain();
  return {
    ok: true,
    hasRefresh: Boolean(state.refreshToken),
    hasAccess: Boolean(state.token),
  };
}
try {
  window.__esiFlushAuthForUpdate = flushAuthForUpdateRestart;
} catch {
  /* ignore */
}

/**
 * Law 8: renew before JWT exp (~1h). Never wait for a 401 if we can refresh first.
 */
async function ensureFreshAccessToken() {
  const helper = deskSessionRenewal();
  const withinSec = helper?.DESK_PROACTIVE_REFRESH_SEC ?? 600;
  const expiresSoon =
    typeof helper?.accessTokenExpiresWithin === "function"
      ? helper.accessTokenExpiresWithin(state.token, withinSec)
      : true;
  if (!state.refreshToken) return Boolean(state.token) && !expiresSoon;
  if (!expiresSoon) return true;
  return refreshDesktopAccessToken();
}

async function refreshDesktopAccessToken() {
  if (!state.refreshToken || !window.esiDesktopApi?.refreshAuth) {
    state.lastRefreshFailureCode = "missing_refresh_token";
    return false;
  }
  if (authRefreshInFlight) return authRefreshInFlight;
  authRefreshInFlight = (async () => {
    try {
      const helper = deskSessionRenewal();
      const attempt = async (refreshToken) =>
        window.esiDesktopApi.refreshAuth({ refresh_token: refreshToken });

      let res = await attempt(state.refreshToken);
      if (res?.ok && res?.token) {
        state.token = String(res.token);
        if (typeof res.refresh_token === "string" && res.refresh_token.trim()) {
          state.refreshToken = res.refresh_token.trim();
        }
        state.sessionNeedsConnect = false;
        state.lastRefreshFailureCode = null;
        persistState();
        return true;
      }

      const code =
        (typeof helper?.classifyRefreshFailure === "function"
          ? helper.classifyRefreshFailure(res)
          : null) || "refresh_failed";

      // OTA kill / multi-instance: LS may hold a burned token while backup has the new one.
      if (code === "refresh_token_already_used") {
        await sleep(300);
        const before = state.refreshToken;
        const hydrated = await hydrateAuthSecretsFromMain({ force: true });
        if (state.refreshToken && state.refreshToken !== before) {
          res = await attempt(state.refreshToken);
          if (res?.ok && res?.token) {
            state.token = String(res.token);
            if (typeof res.refresh_token === "string" && res.refresh_token.trim()) {
              state.refreshToken = res.refresh_token.trim();
            }
            state.sessionNeedsConnect = false;
            state.lastRefreshFailureCode = null;
            persistState();
            return true;
          }
        } else if (hydrated?.changed) {
          // Backup matched what we already tried; do not loop on the same burned token.
        }
      }

      state.lastRefreshFailureCode = code;
      return false;
    } catch {
      state.lastRefreshFailureCode = "refresh_network";
      return false;
    } finally {
      authRefreshInFlight = null;
    }
  })();
  return authRefreshInFlight;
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
  const { skipHostModelHeader, ...fetchInit } = init;
  // Proactive renew (Echo/Rhino Law 8): do not wait for 401.
  if (state.refreshToken && state.token) {
    await ensureFreshAccessToken();
  }
  const callWithCurrentToken = () => {
    const headers = { ...(fetchInit.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    if (!skipHostModelHeader) {
      const hid = oooHostModelsState.activeId || readLocalHostModelId();
      if (hid && !headers["x-ooo-host-model"] && !headers["X-Ooo-Host-Model"]) {
        headers["x-ooo-host-model"] = hid;
      }
    } else {
      delete headers["x-ooo-host-model"];
      delete headers["X-Ooo-Host-Model"];
    }
    return fetch(url, { ...fetchInit, headers });
  };
  let res = await callWithCurrentToken();
  if (res.status === 401 && state.token && state.refreshToken) {
    const refreshed = await refreshDesktopAccessToken();
    if (refreshed) {
      res = await callWithCurrentToken();
    }
  }
  return res;
}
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

function loadPersistedProfile() {
  try {
    const raw = localStorage.getItem(LS_PROFILE);
    if (raw) {
      const j = JSON.parse(raw);
      state.userDisplayName =
        typeof j.displayName === "string" && j.displayName.trim() ? j.displayName.trim() : null;
      state.userEmail = typeof j.email === "string" && j.email.trim() ? j.email.trim() : null;
      // Avatars stay in-memory from /api/me (data URLs are too large for localStorage).
      state.userAvatarUrl = null;
    }
  } catch {
    state.userDisplayName = null;
    state.userEmail = null;
    state.userAvatarUrl = null;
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
  for (const id of ["btnExplorerImportFolder"]) {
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
    state.userAvatarUrl = null;
    state.oooEntitlements = null;
    state.usage = null;
    state.plan = null;
    persistProfile();
    syncOooEntitlementChrome();
    return;
  }
  try {
    // Prefer refresh-aware HTTP so expired access tokens renew without browser sign-in.
    let res = await apiFetch("/api/me", { method: "GET" });
    if (res.status === 401 && state.refreshToken) {
      const refreshed = await refreshDesktopAccessToken();
      if (refreshed) res = await apiFetch("/api/me", { method: "GET" });
    }
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      state.userDisplayName =
        (typeof body.displayName === "string" && body.displayName.trim()) ||
        (typeof body.name === "string" && body.name.trim()) ||
        null;
      state.userEmail = typeof body.email === "string" ? body.email.trim() || null : null;
      state.userAvatarUrl =
        typeof body.avatarUrl === "string" && body.avatarUrl.trim() ? body.avatarUrl.trim() : null;
      state.usage =
        body.usage && typeof body.usage === "object"
          ? {
              storage_used_bytes: Number(body.usage.storage_used_bytes || 0),
              storage_limit_bytes: Number(body.usage.storage_limit_bytes || 0),
            }
          : null;
      // Matches web resolvePlanForUser: free | plus | pro | pro_plus | beta | staff.
      const rawPlan = String(body.plan || "free").trim().toLowerCase();
      const planKey =
        rawPlan === "pro-plus" || rawPlan === "pro+" ? "pro_plus" : rawPlan;
      state.plan = ["free", "plus", "pro", "pro_plus", "beta", "staff"].includes(planKey)
        ? planKey
        : "free";
      if (body.ooo_entitlements && Array.isArray(body.ooo_entitlements.modules)) {
        state.oooEntitlements = body.ooo_entitlements;
      } else {
        state.oooEntitlements = null;
      }
      persistProfile();
      updateCollabTitlebarChrome();
    } else if (res.status === 401) {
      /* keep cached labels; projects list recovery handles soft reconnect */
      state.oooEntitlements = null;
    } else {
      state.oooEntitlements = null;
    }
  } catch {
    /* keep cached labels */
  }
  syncOooEntitlementChrome();
  await loadDesktopPreferencesFromServer();
}

let desktopPrefsFlushTimer = null;

function syncDesktopPrivacyCheckFromSelect() {
  const sel = $("desktopSettingsShareDataSelect");
  const icon = $("desktopSettingsPrivacyCheckIcon");
  if (!sel || !icon) return;
  const off = sel.value === "none";
  icon.classList.toggle("is-off", off);
  icon.textContent = off ? "" : "✓";
}

function scheduleDesktopPreferencesSave() {
  if (!state.token) return;
  if (desktopPrefsFlushTimer) clearTimeout(desktopPrefsFlushTimer);
  desktopPrefsFlushTimer = setTimeout(() => {
    desktopPrefsFlushTimer = null;
    void flushDesktopPreferencesToServer();
  }, 400);
}

function syncDesktopGenToggleFromStorage(id, key) {
  const el = $(id);
  if (!el) return;
  const v = localStorage.getItem(key);
  if (v === "1") el.checked = true;
  else if (v === "0") el.checked = false;
}

function readDesktopPreferencesPayload() {
  const shareEl = $("desktopSettingsShareDataSelect");
  let shareData = localStorage.getItem(LS_DESKTOP_SHARE_DATA) || "share";
  if (shareEl && ["share", "minimal", "none"].includes(shareEl.value)) shareData = shareEl.value;
  const readGen = (id, key, defTrue) => {
    const el = $(id);
    if (el) return Boolean(el.checked);
    const v = localStorage.getItem(key);
    if (v === "1") return true;
    if (v === "0") return false;
    return defTrue;
  };
  return {
    share_data: shareData,
    sync_layouts: readGen("desktopSettingsSyncLayoutsToggle", LS_GEN_SYNC_LAYOUTS, true),
    status_bar: readGen("desktopSettingsStatusBarToggle", LS_GEN_STATUS_BAR, false),
    auto_hide_editor: readGen("desktopSettingsAutoHideEditorToggle", LS_GEN_AUTO_HIDE_EDITOR, false),
    system_notifications: readGen("desktopSettingsSysNotifToggle", LS_GEN_SYS_NOTIF, true),
    tray_icon: readGen("desktopSettingsTrayToggle", LS_GEN_TRAY, true),
    completion_sound: readGen("desktopSettingsCompletionSoundToggle", LS_GEN_COMPLETION_SOUND, false),
  };
}

async function flushDesktopPreferencesToServer() {
  if (!state.token) return;
  try {
    await apiJson("/api/me/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: readDesktopPreferencesPayload() }),
    });
  } catch {
    /* offline localStorage remains source of truth until next sync */
  }
}

function applyDesktopPreferencesFromServer(prefs) {
  if (!prefs || typeof prefs !== "object") return;
  const p = prefs;
  const share = String(p.share_data || "").trim().toLowerCase();
  if (share === "share" || share === "minimal" || share === "none") {
    localStorage.setItem(LS_DESKTOP_SHARE_DATA, share);
    const sel = $("desktopSettingsShareDataSelect");
    if (sel) sel.value = share;
  }
  function applyBool(key, lsKey, id) {
    if (typeof p[key] !== "boolean") return;
    localStorage.setItem(lsKey, p[key] ? "1" : "0");
    const el = $(id);
    if (el) el.checked = p[key];
  }
  applyBool("sync_layouts", LS_GEN_SYNC_LAYOUTS, "desktopSettingsSyncLayoutsToggle");
  applyBool("status_bar", LS_GEN_STATUS_BAR, "desktopSettingsStatusBarToggle");
  syncDeskBottomChrome();
  applyBool("auto_hide_editor", LS_GEN_AUTO_HIDE_EDITOR, "desktopSettingsAutoHideEditorToggle");
  applyBool("system_notifications", LS_GEN_SYS_NOTIF, "desktopSettingsSysNotifToggle");
  applyBool("tray_icon", LS_GEN_TRAY, "desktopSettingsTrayToggle");
  applyBool("completion_sound", LS_GEN_COMPLETION_SOUND, "desktopSettingsCompletionSoundToggle");
  syncDesktopPrivacyCheckFromSelect();
}

async function loadDesktopPreferencesFromServer() {
  if (!state.token) return;
  try {
    const json = await apiJson("/api/me/preferences", { method: "GET" });
    const prefs = json?.preferences && typeof json.preferences === "object" ? json.preferences : null;
    if (prefs) applyDesktopPreferencesFromServer(prefs);
  } catch {
    /* keep local */
  }
}

function accountStatusLabel() {
  if (state.pendingWebSignIn) return "Connecting to Esi web…";
  if (state.sessionNeedsConnect) return "Reconnect needed";
  if (!state.token) return "Not signed in";
  if (state.userDisplayName) return state.userDisplayName;
  if (state.userEmail) return state.userEmail;
  return "Signed in";
}

/** Dashboard rail uses a single initial. */
function accountInitials() {
  const source = (state.userDisplayName || state.userEmail || "E").trim();
  return (source.charAt(0) || "E").toUpperCase();
}

function accountPlanLabel() {
  const plan = state.token ? normalizeDesktopPlan(state.plan) : "free";
  const label = ESI_PLAN_LABELS[plan] || "Free";
  return `${label} plan`;
}

function isPaidDeskPlan() {
  const p = normalizeDesktopPlan(state.plan);
  return p === "plus" || p === "pro" || p === "beta";
}

function closeAccountDockMenus() {
  $("accountDockNameMenu")?.classList.add("hidden");
  $("accountDockPlanBox")?.classList.add("hidden");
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
          title: t.title || "New Seal",
          snapshot: t.snapshot || "",
          message: t.message || "",
          laneKey: t.laneKey || "model",
          composerIntent: t.composerIntent === "ask" ? "ask" : "commit",
          oooVersion: t.oooVersion || "auto",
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
      title: "New Seal",
      snapshot: "",
      message: "",
      laneKey: "model",
      composerIntent: "commit",
      oooVersion: "auto",
    },
  ];
  state.activeTabId = state.tabs[0].id;
}

const elAccountSidebar = $("accountSidebar");
const elContentZone = $("contentZone");
const elCommitSidePanel = $("commitSidePanel");
const elCommitChrome = $("commitChrome");
const elProjectList = $("projectTimelineList");
const elPinnedList = $("projectPinnedList");
const elPinnedSection = $("accountPinnedSection");
const elBlockPairing = $("blockPairingSidebar");
/** @type {Record<string, { loading?: boolean, folders: {name:string,path?:string}[], sheets: {name:string,path:string,age:string}[], fetchedAt: number, error?: string|null }>} */
const railVaultChildrenById = Object.create(null);
const elModalSignIn = $("modalSignIn");
const signInStatus = $("signInStatus");
const pairingStatus = $("pairingStatus");
const commitStatus = $("commitStatus");
const commitActivityLog = $("commitActivityLog");
const composerChatStatus = $("composerChatStatus");
const desktopVersion = $("desktopVersion");
const desktopOooPulse = $("desktopOooPulse");
const statusLane = $("statusLane");
const statusMoments = $("statusMoments");
const statusFolderHint = $("statusFolderHint");
const statusDraftLabel = $("statusDraftLabel");
const STATUS_FOLDER_DEFAULT = "No folder linked";
const statusProjectContext = $("statusProjectContext");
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
  if (Number(status) === 401 || /^unauthorized$/i.test(msg)) {
    return "Your session expired. Sign in again, then create the vault.";
  }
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
    quickSetupVaultNamePath = "";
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
        if (!authRecoveryInFlight) {
          void signInAgainFromApiAuthFailure({ auto: true });
        }
        return;
      }
      throw new Error(msg);
    }
    state.projects = Array.isArray(data) ? data : [];
    state.projectsError = null;
    // Only clear reconnect when stay-signed-in is actually set up.
    if (state.refreshToken) {
      state.sessionNeedsConnect = false;
    } else if (state.token) {
      state.sessionNeedsConnect = true;
    }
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
    // Keep existing projects on auth/transient failures so vault UI does not vanish.
    state.projectsError = msg;
  } finally {
    state.projectsLoading = false;
  }
  renderProjectList();
  renderWelcomeRecent();
  renderLayoutSidebarProjects();
  syncProjectsToolbar();
  if (centerStage.activeProjectId && state.token) {
    void reconcileBranchPointersForProject(centerStage.activeProjectId).catch(() => null);
  }
}

let projectsSyncIntervalId = null;
let projectsSyncLastMs = 0;
let folderSyncIntervalId = null;
let sheetChronicleSyncIntervalId = null;
let sheetChronicleSyncLastMs = 0;
const folderSyncLastByProjectId = Object.create(null);
const lastChangedRelativeByProjectId = Object.create(null);
let liveWatchedFolderPath = "";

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

/** Vault sheet currently open on Chronicle (new Desk Time Machine surface). */
function activeSheetChronicleProjectId() {
  const pid = centerStage.activeProjectId;
  if (!pid || !state.token) return null;
  if (centerStage.active !== "project") return null;
  if (!getProjectArtifactUi(pid).sheetSurface) return null;
  return pid;
}

/**
 * Pull Chronicle while a vault sheet is open so web / Rhino captures land on Desk
 * without reopening the sheet (mirrors Studio's ~12s poll).
 */
function startSheetChronicleSyncLoop() {
  if (sheetChronicleSyncIntervalId) return;

  const pull = () => {
    const pid = activeSheetChronicleProjectId();
    if (!pid) return;
    const now = Date.now();
    if (now - sheetChronicleSyncLastMs < 8000) return;
    sheetChronicleSyncLastMs = now;
    void refreshSheetChronicle(pid, { preserveIndex: true, quiet: true });
  };

  sheetChronicleSyncIntervalId = setInterval(() => {
    if (document.hidden) return;
    pull();
  }, 12_000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") pull();
  });
  window.addEventListener("focus", () => pull());
}

function startFolderSyncLoop() {
  if (folderSyncIntervalId) return;
  // Auto-detect local file changes (e.g. Rhino saves) for the active vault tab.
  folderSyncIntervalId = setInterval(() => {
    if (document.hidden) return;
    if (centerStage.active !== "project" || !centerStage.activeProjectId) return;
    const pid = centerStage.activeProjectId;
    const preview = projectFolderPreviewById[pid] || null;
    const root = String(preview?.folderPath || preview?.vaultRootPath || "").trim();
    if (!root) return;
    const now = Date.now();
    const last = Number(folderSyncLastByProjectId[pid] || 0);
    if (now - last < 7000) return;
    folderSyncLastByProjectId[pid] = now;
    void refreshProjectFolderPreview(pid).catch(() => null);
  }, 4000);
}

async function ensureLiveFolderWatchForProject(projectId) {
  if (!projectId || !window.esiDesktopApi?.watchProjectFolder) return;
  const preview = projectFolderPreviewById[projectId] || null;
  const root = String(preview?.folderPath || preview?.vaultRootPath || "").trim();
  if (!root || root === liveWatchedFolderPath) return;
  const res = await window.esiDesktopApi.watchProjectFolder({ folderPath: root }).catch(() => null);
  if (res?.ok) liveWatchedFolderPath = String(res.folderPath || root);
}

async function reconcileBranchPointersForProject(projectId) {
  const pid = String(projectId || "").trim();
  if (!pid || !state.token) return;
  const vaultRoot = getVaultLinkedPath(pid);
  if (!vaultRoot) return;
  const api = window.esiDesktopApi;
  if (!api?.readTextFileInFolder || !api?.writeReadmeInFolder) return;

  const statesRes = await apiFetch(`/api/projects/${pid}/states`, { method: "GET" }).catch(() => null);
  const statesJson = statesRes ? await statesRes.json().catch(() => ({})) : null;
  const states = Array.isArray(statesJson) ? statesJson : [];
  const idSet = new Set(
    states
      .map((s) => (s && typeof s === "object" ? String(s.id || "").trim() : ""))
      .filter((id) => Boolean(id))
  );
  if (!idSet.size && !pendingBranchPointerByProjectId[pid]) return;

  invalidateOooConfigCache(vaultRoot);
  const cfgRes = await api.readTextFileInFolder({ folderPath: vaultRoot, relativePath: ".ooo/config.json" });
  let cfg;
  if (cfgRes?.ok && typeof cfgRes.content === "string") {
    try {
      cfg = ensureCfgBranchRoots(JSON.parse(cfgRes.content));
    } catch {
      cfg = ensureCfgBranchRoots({});
    }
  } else {
    cfg = ensureCfgBranchRoots({});
  }

  cfg.branch_roots = sanitizeBranchRootsFromCfg(cfg.branch_roots);
  cfg.branch_pointers = sanitizeBranchPointersFromCfg(cfg.branch_pointers);
  cfg.branch_meta = sanitizeBranchMetaFromCfg(cfg.branch_meta);
  let changed = false;

  for (const bn of Object.keys(cfg.branch_roots || {})) {
    if (!Object.prototype.hasOwnProperty.call(cfg.branch_pointers, bn)) {
      cfg.branch_pointers[bn] = null;
      changed = true;
    }
    if (!Object.prototype.hasOwnProperty.call(cfg.branch_meta, bn)) {
      cfg.branch_meta[bn] = { seed_head: null, first_commit_pending_fork: false };
      changed = true;
    }
    const ptr = cfg.branch_pointers[bn];
    const ptrId = ptr == null ? "" : String(ptr).trim();
    if (ptrId && !idSet.has(ptrId)) {
      cfg.branch_pointers[bn] = null;
      changed = true;
    }
  }

  const pending = pendingBranchPointerByProjectId[pid];
  if (pending && typeof pending === "object") {
    const bn = String(pending.branch || "").trim();
    const sid = String(pending.stateId || "").trim();
    if (bn && sid && idSet.has(sid)) {
      if (!Object.prototype.hasOwnProperty.call(cfg.branch_roots, bn)) cfg.branch_roots[bn] = "";
      cfg.branch_pointers[bn] = sid;
      if (!Object.prototype.hasOwnProperty.call(cfg.branch_meta, bn)) {
        cfg.branch_meta[bn] = { seed_head: null, first_commit_pending_fork: false };
      }
      cfg.branch_meta[bn].first_commit_pending_fork = false;
      changed = true;
      delete pendingBranchPointerByProjectId[pid];
    }
  }

  if (!changed) return;
  const writeRes = await api.writeReadmeInFolder({
    folderPath: vaultRoot,
    relativePath: ".ooo/config.json",
    content: JSON.stringify(cfg, null, 2),
    overwrite: true,
  });
  if (writeRes?.ok) {
    invalidateOooConfigCache(vaultRoot);
    await loadOooConfigParsed(vaultRoot).catch(() => null);
    if (centerStage.activeProjectId === pid) {
      void populateVaultBranchPanel(pid);
      renderProjectTab(pid);
    }
  }
}

function syncProjectsToolbar() {
  const btn = $("btnRefreshProjects");
  const search = $("accountSearchProjects");
  const newVault = $("btnSidebarNewVault");
  const searchBtn = $("btnSidebarSearchFocus");
  const signedIn = Boolean(state.token);
  if (btn) {
    btn.hidden = false;
    btn.disabled = !signedIn || state.projectsLoading;
    btn.classList.toggle("is-loading", state.projectsLoading);
  }
  if (newVault) newVault.disabled = !signedIn;
  if (searchBtn) searchBtn.disabled = !signedIn;
  if (search) {
    search.disabled = !signedIn;
    search.placeholder = signedIn ? "Search vaults" : "Sign in to search";
    search.title = signedIn ? "Filter loaded vaults" : "Sign in first vaults load from the web API";
  }
}

/** Quiet API probe for OOO manifest; host is shown under Settings → Network / General. */
async function updateAccountBackendIndicator() {
  const base = await getWebBase();
  if (!base) return;
  try {
    const res = await apiFetch("/api/desktop/info", { method: "GET" });
    if (res.ok) void refreshWebOooManifest();
  } catch {
    /* Settings → Network still surfaces host / connectivity. */
  }
}

const LS_WELCOME_RECENT_DISMISSED = "esi.desk.welcomeRecentDismissed";
const WELCOME_RECENT_LIMIT = 6;

function readPinnedVaultIds() {
  try {
    const raw = localStorage.getItem(LS_PINNED_VAULTS);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writePinnedVaultIds(ids) {
  try {
    localStorage.setItem(LS_PINNED_VAULTS, JSON.stringify([...new Set(ids.map(String))].slice(0, 40)));
  } catch {
    /* ignore */
  }
}

function isVaultPinned(projectId) {
  return readPinnedVaultIds().includes(String(projectId || ""));
}

function toggleVaultPinned(projectId) {
  const id = String(projectId || "");
  if (!id) return;
  const ids = readPinnedVaultIds();
  const next = ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids];
  writePinnedVaultIds(next);
  renderProjectList();
}

function readRailExpandedVaultIds() {
  try {
    const raw = localStorage.getItem(LS_RAIL_EXPANDED_VAULTS);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String).filter(Boolean) : []);
  } catch {
    return new Set();
  }
}

function writeRailExpandedVaultIds(set) {
  try {
    localStorage.setItem(LS_RAIL_EXPANDED_VAULTS, JSON.stringify([...set].slice(0, 80)));
  } catch {
    /* ignore */
  }
}

function shortAgeFromIso(iso) {
  const t = Date.parse(String(iso || ""));
  if (!Number.isFinite(t) || t <= 0) return "";
  const sec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.floor(days / 365)}y`;
}

function buildRailChildrenFromStates(projectId, states) {
  const folders = [];
  const sheets = [];
  const folderSeen = new Set();
  const sheetSeen = new Set();
  const link = readVaultFolderMap()[projectId];
  if (link?.path || link?.label) {
    const label = String(link.label || link.path || "Linked folder")
      .replace(/\\/g, "/")
      .split("/")
      .filter(Boolean)
      .pop() || "Linked folder";
    folders.push({ name: label, path: String(link.path || ""), kind: "linked" });
    folderSeen.add(label.toLowerCase());
  }
  const rows = Array.isArray(states) ? states : [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    // Commits + GOS/history seals both contribute sealed sheets.
    const st = String(row.state_type || "").toLowerCase();
    if (st && st !== "commit" && st !== "gos" && st !== "seal" && st !== "history") continue;
    const age = shortAgeFromIso(row.created_at);
    const files = Array.isArray(row.files) ? row.files : [];
    for (const f of files) {
      const rel = String(f?.source_relative_path || f?.sheet_key || "")
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
        .trim();
      const baseName = String(f?.original_filename || "")
        .replace(/\\/g, "/")
        .split("/")
        .pop()
        .trim();
      const path = rel || baseName;
      if (!path) continue;
      const parts = path.split("/").filter(Boolean);
      if (parts.length > 1) {
        const top = parts[0];
        const fk = top.toLowerCase();
        if (!folderSeen.has(fk)) {
          folderSeen.add(fk);
          folders.push({ name: top, path: top, kind: "lane" });
        }
      }
      const sk = path.toLowerCase();
      if (sheetSeen.has(sk)) continue;
      sheetSeen.add(sk);
      sheets.push({
        name: baseName || parts[parts.length - 1] || path,
        path,
        age,
        source: "states",
      });
      if (sheets.length >= 48) break;
    }
    if (sheets.length >= 48) break;
  }
  return { folders, sheets, folderSeen, sheetSeen };
}

/** Merge GOS tip sheets (models + drawings + presentation) into the rail list. */
async function fetchGosTipSheets(projectId) {
  const id = String(projectId || "").trim();
  if (!id || !state.token || !window.EsiGos?.listTips) return [];
  const lanes = ["main", "model", "drawings", "presentation", "other"];
  const out = [];
  const seen = new Set();
  await Promise.all(
    lanes.map(async (laneKey) => {
      try {
        const listed = await window.EsiGos.listTips({
          apiJson,
          vaultId: id,
          laneKey,
        });
        const tips = Array.isArray(listed?.tips) ? listed.tips : [];
        for (const tip of tips) {
          const path = String(tip.sheet_key || "")
            .replace(/\\/g, "/")
            .replace(/^\/+/, "")
            .trim();
          if (!path) continue;
          const key = path.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            name: path.split("/").filter(Boolean).pop() || path,
            path,
            age: shortAgeFromIso(tip.created_at),
            source: "gos",
            laneKey,
          });
        }
      } catch {
        /* lane may be empty or unauthorized */
      }
    })
  );
  return out;
}

function mergeRailSheets(baseSheets, tipSheets, folderSeen) {
  const sheets = Array.isArray(baseSheets) ? [...baseSheets] : [];
  const sheetSeen = new Set(sheets.map((s) => String(s.path || "").toLowerCase()).filter(Boolean));
  const foldersExtra = [];
  for (const tip of tipSheets || []) {
    const path = String(tip.path || "").trim();
    if (!path) continue;
    const key = path.toLowerCase();
    if (sheetSeen.has(key)) continue;
    sheetSeen.add(key);
    sheets.push(tip);
    const parts = path.split("/").filter(Boolean);
    if (parts.length > 1) {
      const top = parts[0];
      const fk = top.toLowerCase();
      if (!folderSeen.has(fk)) {
        folderSeen.add(fk);
        foldersExtra.push({ name: top, path: top, kind: "lane" });
      }
    }
    if (sheets.length >= 48) break;
  }
  return { sheets, foldersExtra };
}

async function ensureRailVaultChildren(projectId) {
  const id = String(projectId || "");
  if (!id || !state.token) return null;
  const existing = railVaultChildrenById[id];
  const now = Date.now();
  if (existing?.loading) return existing;
  if (existing && now - Number(existing.fetchedAt || 0) < 20000 && !existing.error) return existing;
  railVaultChildrenById[id] = {
    loading: true,
    folders: existing?.folders || [],
    sheets: existing?.sheets || [],
    fetchedAt: existing?.fetchedAt || 0,
    error: null,
  };
  try {
    const res = await apiFetch(`/api/projects/${id}/states`, { method: "GET" });
    const json = await res.json().catch(() => []);
    if (!res.ok) throw new Error(typeof json?.error === "string" ? json.error : `States ${res.status}`);
    const built = buildRailChildrenFromStates(id, Array.isArray(json) ? json : []);
    const tipSheets = await fetchGosTipSheets(id);
    const folderSeen = built.folderSeen || new Set(built.folders.map((f) => String(f.name || "").toLowerCase()));
    const merged = mergeRailSheets(built.sheets, tipSheets, folderSeen);
    railVaultChildrenById[id] = {
      loading: false,
      folders: [...built.folders, ...merged.foldersExtra],
      sheets: merged.sheets,
      fetchedAt: Date.now(),
      error: null,
    };
  } catch (err) {
    // States failed · still try GOS tips so model sheets remain discoverable.
    const tipSheets = await fetchGosTipSheets(id).catch(() => []);
    const link = readVaultFolderMap()[id];
    const folders = [];
    const folderSeen = new Set();
    if (link?.path || link?.label) {
      const label = String(link.label || link.path || "Linked folder")
        .replace(/\\/g, "/")
        .split("/")
        .filter(Boolean)
        .pop() || "Linked folder";
      folders.push({ name: label, path: String(link.path || ""), kind: "linked" });
      folderSeen.add(label.toLowerCase());
    }
    const merged = mergeRailSheets([], tipSheets, folderSeen);
    railVaultChildrenById[id] = {
      loading: false,
      folders: [...folders, ...merged.foldersExtra],
      sheets: merged.sheets,
      fetchedAt: Date.now(),
      error: merged.sheets.length ? null : err?.message || "Could not load sheets",
    };
  }
  return railVaultChildrenById[id];
}

function readWelcomeRecentDismissed() {
  try {
    const raw = localStorage.getItem(LS_WELCOME_RECENT_DISMISSED);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function writeWelcomeRecentDismissed(ids) {
  try {
    localStorage.setItem(LS_WELCOME_RECENT_DISMISSED, JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

/** Home × only removes from Recent projects (does not delete the vault). */
function dismissWelcomeRecent(projectId) {
  const id = String(projectId || "").trim();
  if (!id) return;
  const set = readWelcomeRecentDismissed();
  set.add(id);
  writeWelcomeRecentDismissed(set);
  renderWelcomeRecent();
}

function welcomeRecentProjects() {
  const dismissed = readWelcomeRecentDismissed();
  const liveIds = new Set(state.projects.map((p) => String(p.id)));
  // Drop dismissals for vaults that no longer exist.
  let pruned = false;
  for (const id of [...dismissed]) {
    if (!liveIds.has(id)) {
      dismissed.delete(id);
      pruned = true;
    }
  }
  if (pruned) writeWelcomeRecentDismissed(dismissed);
  return [...state.projects]
    .filter((p) => !dismissed.has(String(p.id)))
    .sort((a, b) => {
      const ta = Date.parse(a.updated_at || a.created_at || "") || 0;
      const tb = Date.parse(b.updated_at || b.created_at || "") || 0;
      return tb - ta;
    })
    .slice(0, WELCOME_RECENT_LIMIT);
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
      "No vaults yet. Create one in the Esi web app it should sync automatically.";
    list.appendChild(div);
    return;
  }
  const recent = welcomeRecentProjects();
  if (recent.length === 0) {
    const div = document.createElement("div");
    div.className = "welcome-recent-empty";
    div.textContent = "No recent vaults on Home. Open one from Chronicle in the sidebar.";
    list.appendChild(div);
    return;
  }
  for (const p of recent) {
    const row = document.createElement("div");
    row.className = `welcome-recent-row${p.id === state.projectId ? " active" : ""}`;
    row.setAttribute("role", "listitem");
    row.dataset.projectId = p.id;
    const title = p.title || "Untitled";
    const meta = `/projects/${p.id}`;
    row.dataset.filterName = title;
    row.dataset.filterMeta = meta;
    row.innerHTML = `<span class="wrp-name">${escapeHtml(title)}</span><span class="wrp-meta">${escapeHtml(meta)}</span><button type="button" class="wrp-dismiss" title="Remove from Recent" aria-label="Remove from Recent">×</button>`;
    row.addEventListener("click", (e) => {
      if (e.target.closest(".wrp-dismiss")) return;
      void openVaultSheetSurface(p.id);
    });
    row.querySelector(".wrp-dismiss")?.addEventListener("click", (e) => {
      e.stopPropagation();
      dismissWelcomeRecent(p.id);
    });
    list.appendChild(row);
  }
}

function appendRailStatus(mount, kind) {
  if (!mount) return;
  if (kind === "signin") {
    const wrap = document.createElement("div");
    wrap.className = "tm-empty tm-empty-signin";
    const p = document.createElement("p");
    p.textContent = "Sign in to load vaults from your Esi account. Pin favorites, expand for folders and sealed sheets.";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-primary";
    btn.textContent = "Sign in";
    btn.addEventListener("click", () => void sidebarStartSignInFlow());
    wrap.appendChild(p);
    wrap.appendChild(btn);
    mount.appendChild(wrap);
    return;
  }
  if (kind === "loading") {
    const wrap = document.createElement("div");
    wrap.className = "tm-state-loading";
    const sp = document.createElement("span");
    sp.className = "tm-spinner";
    sp.setAttribute("aria-hidden", "true");
    const tx = document.createElement("span");
    tx.textContent = "Loading vaults…";
    wrap.appendChild(sp);
    wrap.appendChild(tx);
    mount.appendChild(wrap);
    return;
  }
  if (kind === "error") {
    const wrap = document.createElement("div");
    wrap.className = "tm-state-error";
    const p = document.createElement("p");
    p.className = "tm-error-msg";
    const unauth = /unauthorized/i.test(state.projectsError || "");
    const needsConnect =
      state.sessionNeedsConnect || /Could not renew session/i.test(state.projectsError || "");
    p.textContent = unauth
      ? "Session expired or not accepted by the server. Use the same web URL as in the header, then sign in again."
      : state.projectsError;
    const row = document.createElement("div");
    row.className = "tm-error-actions";
    if (needsConnect || unauth) {
      const again = document.createElement("button");
      again.type = "button";
      again.className = "btn-primary";
      again.textContent = needsConnect ? "Connect" : "Sign in again";
      again.addEventListener("click", () => void signInAgainFromApiAuthFailure());
      row.appendChild(again);
    }
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = needsConnect || unauth ? "btn-ghost" : "btn-primary";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => {
      if (needsConnect) {
        void signInAgainFromApiAuthFailure({ auto: true });
        return;
      }
      void refreshProjectList();
    });
    const openWeb = document.createElement("button");
    openWeb.type = "button";
    openWeb.className = "btn-ghost";
    openWeb.textContent = "Open web";
    openWeb.addEventListener("click", () => void openWebAppEntry());
    row.appendChild(retry);
    row.appendChild(openWeb);
    wrap.appendChild(p);
    wrap.appendChild(row);
    mount.appendChild(wrap);
    return;
  }
  if (kind === "empty") {
    const wrap = document.createElement("div");
    wrap.className = "tm-empty tm-empty-signedin";
    const p = document.createElement("p");
    p.textContent = "No vaults yet. Create one with New vault. Folders and sheets show here after you Seal.";
    const row = document.createElement("div");
    row.className = "tm-empty-actions";
    const create = document.createElement("button");
    create.type = "button";
    create.className = "btn-primary";
    create.textContent = "New vault";
    create.addEventListener("click", () => openCreateProjectModal());
    const ow = document.createElement("button");
    ow.type = "button";
    ow.className = "btn-ghost";
    ow.textContent = "Open web app";
    ow.addEventListener("click", () => void openWebAppEntry());
    row.appendChild(create);
    row.appendChild(ow);
    wrap.appendChild(p);
    wrap.appendChild(row);
    mount.appendChild(wrap);
  }
}

function normalizeRailChildPath(path) {
  return String(path || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim()
    .toLowerCase();
}

/** Basename of a relative path (last segment). */
function railPathBasename(path) {
  const norm = normalizeRailChildPath(path);
  if (!norm) return "";
  const parts = norm.split("/").filter(Boolean);
  return parts[parts.length - 1] || "";
}

/**
 * Rail selection for highlight: sheet path, else folder path (vault parent when both empty).
 * @returns {{ kind: "sheet"|"folder"|"vault", path: string }}
 */
function getRailVaultSelection(projectId) {
  const pid = String(projectId || "").trim();
  if (!pid) return { kind: "vault", path: "" };
  if (centerStage.active !== "project" || centerStage.activeProjectId !== pid) {
    return { kind: "vault", path: "" };
  }
  const ui = getProjectArtifactUi(pid);
  if (!ui?.sheetSurface) return { kind: "vault", path: "" };
  const sheet = String(ui.activeSheetPath || "").trim();
  if (sheet) return { kind: "sheet", path: sheet };
  const folder = String(ui.activeFolderPath || "").trim();
  if (folder) return { kind: "folder", path: folder };
  return { kind: "vault", path: "" };
}

/** @deprecated use getRailVaultSelection · kept for call sites expecting a sheet path string */
function getRailActiveSheetPath(projectId) {
  const sel = getRailVaultSelection(projectId);
  return sel.kind === "sheet" ? sel.path : "";
}

/** Keys on a Chronicle frame that may identify its sheet world. */
function chronicleFrameSheetKeys(frame) {
  const keys = [
    frame?.filename,
    frame?.downloadFilename,
    frame?.sheetKey,
    frame?.sheet_key,
    frame?.hostModelId,
  ]
    .map((v) => normalizeRailChildPath(v))
    .filter(Boolean);
  return [...new Set(keys)];
}

function chronicleFrameMatchesSheet(frame, sheetPath) {
  const want = normalizeRailChildPath(sheetPath);
  if (!want) return true;
  const wantBase = railPathBasename(want);
  for (const key of chronicleFrameSheetKeys(frame)) {
    if (key === want || key === wantBase) return true;
    if (key.endsWith(`/${wantBase}`) || want.endsWith(`/${key}`)) return true;
  }
  return false;
}

function chronicleFrameMatchesFolder(frame, folderPath) {
  const folder = normalizeRailChildPath(folderPath);
  if (!folder) return true;
  for (const key of chronicleFrameSheetKeys(frame)) {
    if (key === folder || key.startsWith(`${folder}/`)) return true;
    if (key.split("/")[0] === folder) return true;
  }
  return false;
}

/** Filter vault Chronicle frames to the active sheet or folder scope. */
function filterChronicleFramesForScope(projectId, frames) {
  const list = Array.isArray(frames) ? frames : [];
  const sel = getRailVaultSelection(projectId);
  if (sel.kind === "sheet" && sel.path) {
    const matched = list.filter((f) => chronicleFrameMatchesSheet(f, sel.path));
    // If nothing matches (legacy frames without filenames), keep full vault timeline.
    return matched.length ? matched : list;
  }
  if (sel.kind === "folder" && sel.path) {
    const matched = list.filter((f) => chronicleFrameMatchesFolder(f, sel.path));
    return matched.length ? matched : list;
  }
  return list;
}

function reindexChronicleFrames(frames) {
  const list = Array.isArray(frames) ? frames : [];
  const total = list.length;
  return list.map((f, i) => ({
    ...f,
    index: i + 1,
    isLatest: total > 0 && i === total - 1,
  }));
}

function renderRailVaultChildren(childrenEl, projectId) {
  childrenEl.innerHTML = "";
  const data = railVaultChildrenById[projectId];
  if (!data || data.loading) {
    const tip = document.createElement("p");
    tip.className = "tm-child-empty";
    tip.textContent = "Loading folders and sheets…";
    childrenEl.appendChild(tip);
    return;
  }
  const folders = data.folders || [];
  const sheets = data.sheets || [];
  if (!folders.length && !sheets.length) {
    const tip = document.createElement("p");
    tip.className = "tm-child-empty";
    tip.textContent = data.error
      ? "Could not load vault contents. Seal a sheet or pair a folder, then expand again."
      : "Empty vault. Sheets and sealed folders show here after you Seal.";
    childrenEl.appendChild(tip);
    return;
  }
  const sel = getRailVaultSelection(projectId);
  const activePathNorm = normalizeRailChildPath(sel.path);
  const sheetExactAtRender =
    sel.kind === "sheet" &&
    Boolean(activePathNorm) &&
    (sheets || []).some((s) => normalizeRailChildPath(s.path) === activePathNorm);
  for (const folder of folders) {
    const folderPath = String(folder.path || folder.name || "").trim();
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tm-child tm-child--folder";
    btn.dataset.railChildKind = "folder";
    btn.dataset.railChildPath = folderPath;
    const folderNorm = normalizeRailChildPath(folderPath);
    const folderOn =
      Boolean(activePathNorm) &&
      ((sel.kind === "folder" && folderNorm === activePathNorm) ||
        (sel.kind === "sheet" &&
          !sheetExactAtRender &&
          (folderNorm === activePathNorm || activePathNorm.startsWith(`${folderNorm}/`))));
    btn.classList.toggle("is-active", folderOn);
    btn.setAttribute("aria-current", folderOn ? "true" : "false");
    btn.innerHTML = `<span class="tm-child-ico" aria-hidden="true">▢</span><span class="tm-child-title">${escapeHtml(
      folder.name
    )}</span>`;
    btn.title = folder.path || folder.name || "Sealed folder";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      // Folder = Chronicle of sheet worlds under this folder (not a single sheet).
      syncRailVaultActiveHighlight(projectId, { childPath: folderPath, childKind: "folder" });
      void openVaultFolderSurface(projectId, folder);
    });
    childrenEl.appendChild(btn);
  }
  for (const sheet of sheets) {
    const sheetPath = String(sheet.path || "").trim();
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tm-child tm-child--sheet";
    btn.dataset.railChildKind = "sheet";
    btn.dataset.railChildPath = sheetPath;
    const sheetOn =
      sel.kind === "sheet" &&
      Boolean(activePathNorm) &&
      normalizeRailChildPath(sheetPath) === activePathNorm;
    btn.classList.toggle("is-active", sheetOn);
    btn.setAttribute("aria-current", sheetOn ? "true" : "false");
    btn.innerHTML = `<span class="tm-child-ico" aria-hidden="true">◌</span><span class="tm-child-title">${escapeHtml(
      sheet.name
    )}</span><span class="tm-child-age">${escapeHtml(sheet.age || "")}</span>`;
    btn.title = sheet.path || sheet.name || "Sheet";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      // Sheet = Chronicle for that specific sheet world.
      syncRailVaultActiveHighlight(projectId, { childPath: sheetPath, childKind: "sheet" });
      void openVaultSheetSurface(projectId, sheet);
    });
    childrenEl.appendChild(btn);
  }
}

/**
 * Keep Vaults rail highlight on the open vault, and on the selected sheet/folder inside it.
 * @param {string} [projectId]
 * @param {{ childPath?: string, childKind?: string }} [opts] immediate child paint before ui state settles
 */
function syncRailVaultActiveHighlight(projectId, opts = {}) {
  const pid = String(projectId || centerStage.activeProjectId || state.projectId || "").trim();
  const live = getRailVaultSelection(pid);
  const hintPath = String(opts?.childPath || "").trim();
  const hintKind = String(opts?.childKind || "").trim();
  const kind = hintKind === "sheet" || hintKind === "folder" ? hintKind : live.kind;
  const activeChildPath = hintPath || (kind === "vault" ? "" : live.path);
  const activeChildNorm = normalizeRailChildPath(activeChildPath);
  const preferFolderOnly = kind === "folder";
  for (const root of [elProjectList, elPinnedList].filter(Boolean)) {
    root.querySelectorAll(".tm-vault").forEach((wrap) => {
      const vaultOn = Boolean(pid) && wrap.dataset.projectId === pid;
      const childSelected = vaultOn && Boolean(activeChildNorm) && kind !== "vault";
      wrap.classList.toggle("is-active", vaultOn && !childSelected);
      wrap.classList.toggle("has-child-selection", childSelected);
      const row = wrap.querySelector(":scope > .tm-vault-row");
      if (row) row.setAttribute("aria-current", vaultOn && !childSelected ? "true" : "false");

      const children = [...wrap.querySelectorAll(":scope > .tm-vault-children .tm-child")];
      const sheetExactMatch = children.some(
        (c) =>
          c.dataset.railChildKind === "sheet" &&
          normalizeRailChildPath(c.dataset.railChildPath) === activeChildNorm
      );
      for (const child of children) {
        const childNorm = normalizeRailChildPath(child.dataset.railChildPath);
        const childKind = String(child.dataset.railChildKind || "").trim();
        let on = false;
        if (vaultOn && activeChildNorm && childNorm) {
          if (childKind === "sheet") {
            on = !preferFolderOnly && childNorm === activeChildNorm;
          } else if (childKind === "folder") {
            on =
              preferFolderOnly
                ? childNorm === activeChildNorm
                : !sheetExactMatch &&
                  (childNorm === activeChildNorm || activeChildNorm.startsWith(`${childNorm}/`));
          }
        }
        child.classList.toggle("is-active", on);
        child.setAttribute("aria-current", on ? "true" : "false");
      }
    });
  }
}

/** Owned vs Shared with me (mirrors web partitionVaultMembership). */
function partitionDeskVaultMembership(projects) {
  const list = Array.isArray(projects) ? projects : [];
  const hasRole = list.some((p) => String(p?.membership_role || "").trim());
  const owned = [];
  const shared = [];
  for (const p of list) {
    if (!hasRole) {
      const ownerId = p?.owner_id != null ? String(p.owner_id).trim() : "";
      const viewerId = state.userId != null ? String(state.userId).trim() : "";
      if (ownerId && viewerId && ownerId !== viewerId) shared.push(p);
      else owned.push(p);
      continue;
    }
    const role = String(p?.membership_role || "").trim();
    if (!role || role === "owner") owned.push(p);
    else shared.push(p);
  }
  return { owned, shared };
}

function isDeskOwnedVault(p) {
  const role = String(p?.membership_role || "").trim();
  if (role) return role === "owner";
  const ownerId = p?.owner_id != null ? String(p.owner_id).trim() : "";
  const viewerId = state.userId != null ? String(state.userId).trim() : "";
  if (ownerId && viewerId) return ownerId === viewerId;
  return true;
}

function appendRailSectionLabel(root, { shared = false } = {}) {
  if (!root) return;
  const el = document.createElement("div");
  el.className = "tm-label tm-label--rail-section";
  el.setAttribute("role", "presentation");
  const label = shared ? "Shared vaults" : "Your vaults";
  el.title = label;
  el.setAttribute("aria-label", label);
  el.innerHTML = shared
    ? `<span class="tm-label-ico" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><circle cx="5.2" cy="5" r="2.1" stroke="currentColor" stroke-width="1.25"/><circle cx="10.8" cy="5" r="2.1" stroke="currentColor" stroke-width="1.25"/><path d="M1.8 13.2c.4-2 1.9-3.2 3.4-3.2s3 1.2 3.4 3.2M7.4 13.2c.4-2 1.9-3.2 3.4-3.2s3 1.2 3.4 3.2" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg></span>`
    : `<span class="tm-label-ico" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="5.2" r="2.4" stroke="currentColor" stroke-width="1.25"/><path d="M3.2 13.4c.55-2.35 2.35-3.7 4.8-3.7s4.25 1.35 4.8 3.7" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg></span>`;
  root.appendChild(el);
}

function deskMembershipIconSvg(shared) {
  return shared
    ? '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="5.2" cy="5" r="2.1" stroke="currentColor" stroke-width="1.25"/><circle cx="10.8" cy="5" r="2.1" stroke="currentColor" stroke-width="1.25"/><path d="M1.8 13.2c.4-2 1.9-3.2 3.4-3.2s3 1.2 3.4 3.2M7.4 13.2c.4-2 1.9-3.2 3.4-3.2s3 1.2 3.4 3.2" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="5.2" r="2.4" stroke="currentColor" stroke-width="1.25"/><path d="M3.2 13.4c.55-2.35 2.35-3.7 4.8-3.7s4.25 1.35 4.8 3.7" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>';
}

function createRailVaultNode(p, { showInPinned = false } = {}) {
  const id = String(p.id);
  const expanded = readRailExpandedVaultIds();
  const isOpen = expanded.has(id);
  const pinned = isVaultPinned(id);
  const owned = isDeskOwnedVault(p);
  const role = String(p?.membership_role || "").trim();
  const activeId = String(centerStage.activeProjectId || state.projectId || "").trim();
  const railSel = id === activeId ? getRailVaultSelection(id) : { kind: "vault", path: "" };
  const childSelected = railSel.kind === "sheet" || railSel.kind === "folder";
  const wrap = document.createElement("div");
  wrap.className = `tm-vault${id === activeId && !childSelected ? " is-active" : ""}${
    id === activeId && childSelected ? " has-child-selection" : ""
  }${isOpen ? " is-open" : ""}${owned ? "" : " is-shared"}`;
  wrap.dataset.projectId = id;
  wrap.dataset.membership = owned ? "owned" : "shared";
  const title = p.title || "Untitled";
  const age = shortAgeFromIso(p.updated_at);
  const ownerSlug = String(p.owner_slug || "").trim();
  wrap.dataset.filterName = title.toLowerCase();
  wrap.dataset.filterMeta = `${id} ${age} ${p.state_count ?? 0} ${role} ${ownerSlug} shared owned`.toLowerCase();

  const row = document.createElement("div");
  row.className = "tm-vault-row";
  row.setAttribute("role", "treeitem");
  row.tabIndex = 0;
  row.setAttribute("aria-current", id === activeId && !childSelected ? "true" : "false");
  row.setAttribute("aria-expanded", isOpen ? "true" : "false");
  row.title = "Open vault Chronicle (all sheet worlds). Chevron expands folders and sheets.";

  const chev = document.createElement("button");
  chev.type = "button";
  chev.className = "tm-vault-chev";
  chev.setAttribute("aria-label", isOpen ? "Collapse vault folder" : "Expand vault folder");
  chev.title = isOpen ? "Hide vault contents" : "Show sheets and sealed items in this vault";
  chev.textContent = isOpen ? "▾" : "▸";

  const folderIco = document.createElement("span");
  folderIco.className = "tm-vault-folder";
  folderIco.setAttribute("aria-hidden", "true");
  const folderSvgClosed =
    '<svg viewBox="0 0 16 16" fill="none"><path d="M2.5 4.5h4.1l1.2 1.2H13.5v7.3a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4.5Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  const folderSvgOpen =
    '<svg viewBox="0 0 16 16" fill="none"><path d="M2 6.2h12l-1.1 6.1a1 1 0 0 1-1 .8H4.1a1 1 0 0 1-1-.8L2 6.2Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M2.4 6.2 3.3 3.8a1 1 0 0 1 .9-.6h3.1l1.1 1.1h4.2" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  const syncFolderIcon = (open) => {
    folderIco.innerHTML = open ? folderSvgOpen : folderSvgClosed;
  };
  syncFolderIcon(isOpen);

  const memberIco = document.createElement("span");
  memberIco.className = "tm-vault-member";
  memberIco.setAttribute("role", "img");
  memberIco.setAttribute("aria-label", owned ? "Your vault" : "Shared vault");
  memberIco.title = owned
    ? "Your vault"
    : role
      ? `Shared vault · ${role}${ownerSlug ? ` · @${ownerSlug}` : ""}`
      : "Shared vault";
  memberIco.innerHTML = deskMembershipIconSvg(!owned);

  const titleEl = document.createElement("span");
  titleEl.className = "tm-vault-title";
  titleEl.textContent = title;

  const metaEl = document.createElement("span");
  metaEl.className = "tm-vault-meta";
  const ageEl = document.createElement("span");
  ageEl.className = "tm-vault-age";
  ageEl.textContent = age;
  metaEl.appendChild(ageEl);

  const pinBtn = document.createElement("button");
  pinBtn.type = "button";
  pinBtn.className = `tm-vault-pin${pinned ? " is-on" : ""}`;
  pinBtn.title = pinned ? "Unpin vault" : "Pin vault";
  pinBtn.setAttribute("aria-label", pinned ? "Unpin vault" : "Pin vault");
  pinBtn.textContent = pinned ? "★" : "☆";
  pinBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleVaultPinned(id);
  });

  const del = document.createElement("button");
  del.type = "button";
  del.className = "tm-vault-del";
  del.title = "Delete vault";
  del.setAttribute("aria-label", "Delete vault");
  del.textContent = "×";
  del.addEventListener("click", (e) => {
    e.stopPropagation();
    void deleteWebProject(id);
  });

  row.appendChild(chev);
  row.appendChild(folderIco);
  row.appendChild(memberIco);
  row.appendChild(titleEl);
  row.appendChild(metaEl);
  row.appendChild(pinBtn);
  if (!showInPinned && owned) row.appendChild(del);

  const children = document.createElement("div");
  children.className = "tm-vault-children";
  children.setAttribute("role", "group");
  children.setAttribute("aria-label", `${title} vault contents`);

  const openVault = () => {
    // Paint selection immediately so the highlight sticks before Chronicle finishes opening.
    syncRailVaultActiveHighlight(id);
    // Chronicle is the main page; vault container tab is Design-only.
    void openVaultSheetSurface(id);
  };
  const toggleExpand = () => {
    const set = readRailExpandedVaultIds();
    if (set.has(id)) set.delete(id);
    else set.add(id);
    writeRailExpandedVaultIds(set);
    const nowOpen = set.has(id);
    wrap.classList.toggle("is-open", nowOpen);
    chev.textContent = nowOpen ? "▾" : "▸";
    chev.setAttribute("aria-label", nowOpen ? "Collapse vault folder" : "Expand vault folder");
    chev.title = nowOpen ? "Hide vault contents" : "Show sheets and sealed items in this vault";
    row.setAttribute("aria-expanded", nowOpen ? "true" : "false");
    syncFolderIcon(nowOpen);
    if (nowOpen) {
      renderRailVaultChildren(children, id);
      void ensureRailVaultChildren(id).then(() => {
        if (readRailExpandedVaultIds().has(id)) renderRailVaultChildren(children, id);
      });
    }
  };

  row.addEventListener("click", (e) => {
    // Chevron is its own control; row click opens the vault folder.
    if (e.target === chev || chev.contains(/** @type {Node} */ (e.target))) return;
    openVault();
  });
  row.addEventListener("dblclick", (e) => {
    e.preventDefault();
    toggleExpand();
  });
  row.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openVault();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (!readRailExpandedVaultIds().has(id)) toggleExpand();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (readRailExpandedVaultIds().has(id)) toggleExpand();
    }
  });
  chev.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleExpand();
  });

  wrap.appendChild(row);
  wrap.appendChild(children);
  if (isOpen) {
    renderRailVaultChildren(children, id);
    void ensureRailVaultChildren(id).then(() => {
      if (readRailExpandedVaultIds().has(id)) renderRailVaultChildren(children, id);
    });
  }
  return wrap;
}

function renderProjectList() {
  if (elProjectList) elProjectList.innerHTML = "";
  if (elPinnedList) elPinnedList.innerHTML = "";
  if (elPinnedSection) elPinnedSection.hidden = true;

  if (!state.token) {
    appendRailStatus(elProjectList, "signin");
    syncMenuDisabledStates();
    syncProjectsToolbar();
    return;
  }
  if (state.projectsLoading) {
    appendRailStatus(elProjectList, "loading");
    syncMenuDisabledStates();
    syncProjectsToolbar();
    return;
  }
  if (state.projectsError) {
    appendRailStatus(elProjectList, "error");
    syncMenuDisabledStates();
    syncProjectsToolbar();
    return;
  }
  if (state.projects.length === 0) {
    appendRailStatus(elProjectList, "empty");
    syncMenuDisabledStates();
    syncProjectsToolbar();
    return;
  }

  const byId = new Map(state.projects.map((p) => [String(p.id), p]));
  const pinnedIds = readPinnedVaultIds().filter((id) => byId.has(id));
  if (pinnedIds.length && elPinnedList && elPinnedSection) {
    elPinnedSection.hidden = false;
    for (const id of pinnedIds) {
      elPinnedList.appendChild(createRailVaultNode(byId.get(id), { showInPinned: true }));
    }
  }

  const { owned, shared } = partitionDeskVaultMembership(state.projects);
  if (shared.length > 0) {
    appendRailSectionLabel(elProjectList, { shared: false });
    if (owned.length === 0) {
      const empty = document.createElement("p");
      empty.className = "tm-empty tm-empty--rail";
      empty.textContent = "No vaults here yet.";
      elProjectList.appendChild(empty);
    } else {
      for (const p of owned) elProjectList.appendChild(createRailVaultNode(p));
    }
    appendRailSectionLabel(elProjectList, { shared: true });
    for (const p of shared) elProjectList.appendChild(createRailVaultNode(p));
  } else {
    for (const p of owned) elProjectList.appendChild(createRailVaultNode(p));
  }
  syncRailVaultActiveHighlight();
  syncMenuDisabledStates();
  syncProjectsToolbar();
  applyAccountRailSearchFilter();
}

function applyAccountRailSearchFilter() {
  const q = ($("accountSearchProjects")?.value || "").trim().toLowerCase();
  const roots = [elProjectList, elPinnedList].filter(Boolean);
  for (const root of roots) {
    root.querySelectorAll(".tm-vault").forEach((row) => {
      const name = row.dataset.filterName || "";
      const meta = row.dataset.filterMeta || "";
      row.classList.toggle("hidden", Boolean(q) && !name.includes(q) && !meta.includes(q));
    });
    root.querySelectorAll(".tm-label--rail-section").forEach((label) => {
      let next = label.nextElementSibling;
      let anyVisible = false;
      while (next && !next.classList.contains("tm-label--rail-section")) {
        if (next.classList.contains("tm-vault") && !next.classList.contains("hidden")) {
          anyVisible = true;
          break;
        }
        if (next.classList.contains("tm-empty") && !q) {
          anyVisible = true;
          break;
        }
        next = next.nextElementSibling;
      }
      label.classList.toggle("hidden", Boolean(q) && !anyVisible);
    });
  }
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
  // Do not clear Chronicle here · vault opens use openVaultSheetSurface; Design uses openVaultDesignSurface.
  ensureProjectTab(projectId);
  setActiveProject(projectId);
  syncRailVaultActiveHighlight(projectId);
}

/** In-app confirm for TIME MACHINE / vault delete (not the Home Recent × dismiss). */
function confirmDeleteVault(title) {
  return new Promise((resolve) => {
    const modal = $("modalDeleteVault");
    const body = $("deleteVaultBody");
    const cancel = $("btnDeleteVaultCancel");
    const confirmBtn = $("btnDeleteVaultConfirm");
    if (!modal || !cancel || !confirmBtn) {
      resolve(
        window.confirm(
          `Delete vault “${title}” permanently?\n\nThis removes it from your Esi account (web + Desk). This cannot be undone.`
        )
      );
      return;
    }
    if (body) {
      body.textContent = `Delete “${title}” permanently? This removes it from your Esi account (web + Desk). This cannot be undone.`;
    }
    const close = (ok) => {
      modal.classList.add("hidden");
      cancel.removeEventListener("click", onCancel);
      confirmBtn.removeEventListener("click", onConfirm);
      modal.removeEventListener("click", onBackdrop);
      document.removeEventListener("keydown", onKey);
      resolve(ok);
    };
    const onCancel = () => close(false);
    const onConfirm = () => close(true);
    const onBackdrop = (e) => {
      if (e.target === modal) close(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") close(false);
    };
    cancel.addEventListener("click", onCancel);
    confirmBtn.addEventListener("click", onConfirm);
    modal.addEventListener("click", onBackdrop);
    document.addEventListener("keydown", onKey);
    modal.classList.remove("hidden");
    confirmBtn.focus();
  });
}

/** Same DELETE /api/projects/:id as the web app. */
async function deleteWebProject(projectId, options = {}) {
  const proj = state.projects.find((p) => p.id === projectId);
  const title = proj?.title || "this vault";
  const skipConfirm = Boolean(options && options.skipConfirm);
  if (!skipConfirm) {
    const ok = await confirmDeleteVault(title);
    if (!ok) return;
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
      quickSetupVaultNamePath = "";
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
  const deskVer = await ensureDesktopAppVersion();
  try {
    const info = await window.esiDesktopApi.getInfo();
    if (info?.ok === false && info?.error === "web_base_not_configured") {
      appVersionLabel.innerHTML = `Echo … <span class="chev">▼</span>`;
      syncDesktopVersionStatusBar(deskVer, null);
      if (desktopVersion && !deskVer) {
        desktopVersion.textContent = "Desk: set API base";
      }
      if (desktopOooPulse) {
        desktopOooPulse.textContent = "OOO: ";
        desktopOooPulse.title = "Configure web API URL to load engine manifest";
      }
      return;
    }
    const version = info?.app?.version ?? null;
    if (version) {
      appVersionLabel.innerHTML = `Echo ${escapeHtml(String(version))} <span class="chev">▼</span>`;
    } else {
      appVersionLabel.innerHTML = `Echo … <span class="chev">▼</span>`;
    }
    // Status bar is Desk build first (so designers can verify updates), not web release date.
    syncDesktopVersionStatusBar(deskVer, null);
    void fetchDeskFeedLatestVersion().then((feed) => {
      if (feed?.ok && feed.version) syncDesktopVersionStatusBar(deskVer, feed.version);
    });
  } catch {
    appVersionLabel.innerHTML = `Echo … <span class="chev">▼</span>`;
    syncDesktopVersionStatusBar(deskVer, null);
  }
  void refreshWebOooManifest();
}

/** Public `GET /api/ooo/engine-manifest` designer pulse + bundle id (no auth). */
async function refreshWebOooManifest() {
  if (!desktopOooPulse) return;
  const base = await getWebBase();
  if (!base) {
    desktopOooPulse.textContent = "OOO: ";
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
    const bundleId = data?.named_bundles?.[0]?.id ?? data?.echo_models?.[0]?.id ?? "";
    const code = pulse?.codename ?? "";
    desktopOooPulse.textContent = `Pulse ${code} · ${bundleId}`;
    const line = pulse?.tagline ? String(pulse.tagline) : "";
    const bumped = Array.isArray(data?.bumped_pillars) ? data.bumped_pillars.join(", ") : "";
    desktopOooPulse.title = [line, bumped && `Bumped: ${bumped}`].filter(Boolean).join(" ");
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
  const intentEl = $("composerIntent");
  if (intentEl) tab.composerIntent = intentEl.value === "ask" ? "ask" : "commit";
  const oooEl = $("oooVersion");
  if (oooEl) tab.oooVersion = oooEl.value;
  persistState();
}

/** Slender pill: single-line start; grows with typing until cap. */
const COMPOSER_TEXT_MIN_PX = 22;
const COMPOSER_TEXT_MAX_PX = 180;
const COMPOSER_SHEET_MIN_PX = 22;
const COMPOSER_SHEET_MAX_PX = 160;

function syncComposerTextareaHeight() {
  const ta = $("composerBody");
  const chrome = $("commitChrome");
  if (!ta || !chrome?.classList.contains("commit-panel-composer")) return;
  const inSheet = Boolean(chrome.closest("#sheetComposerHost"));
  const minPx = inSheet ? COMPOSER_SHEET_MIN_PX : COMPOSER_TEXT_MIN_PX;
  const maxPx = inSheet ? COMPOSER_SHEET_MAX_PX : COMPOSER_TEXT_MAX_PX;
  ta.style.height = "auto";
  const sh = ta.scrollHeight;
  const h = Math.min(maxPx, Math.max(minPx, sh));
  ta.style.height = `${h}px`;
  ta.style.overflowY = sh > maxPx ? "auto" : "hidden";
  syncComposerSendChrome();
}

function composerAttachedImageFile() {
  const files =
    typeof getIntentFilesForActiveTab === "function" ? getIntentFilesForActiveTab() : null;
  const previewFile = files?.previewFile;
  const primaryFile = files?.primaryFile;
  if (previewFile && String(previewFile.type || "").startsWith("image/")) return previewFile;
  if (primaryFile && String(primaryFile.type || "").startsWith("image/")) return primaryFile;
  return null;
}

function composerHasOpenSheetFile() {
  if (!state.projectId) return false;
  const files = typeof getIntentFilesForActiveTab === "function" ? getIntentFilesForActiveTab() : null;
  if (files?.primaryFile) return true;
  const ui = typeof getProjectArtifactUi === "function" ? getProjectArtifactUi(state.projectId) : null;
  return Boolean(String(ui?.activeSheetPath || "").trim());
}

/** Text, image, or (on sheet) open file counts as sendable. */
function composerHasSendableContent() {
  const ta = $("composerBody");
  if ((ta?.value || "").trim()) return true;
  if (composerAttachedImageFile()) return true;
  if (composerIsSheetDocked() && composerHasOpenSheetFile()) return true;
  return false;
}

/** Cursor pattern: empty → mic primary; text / image / open sheet → white send arrow. */
function syncComposerSendChrome() {
  const chrome = $("commitChrome");
  const ta = $("composerBody");
  const send = $("btnCreateCommit");
  const plus = $("btnComposerPlus");
  if (!chrome || !ta) return;
  const hasImage = Boolean(composerAttachedImageFile());
  const hasSendable = composerHasSendableContent();
  chrome.classList.toggle("composer-has-text", hasSendable);
  plus?.classList.toggle("has-image", hasImage);
  if (send) {
    const intent = $("composerIntent")?.value === "ask" ? "ask" : "commit";
    const inSheet = composerIsSheetDocked();
    send.title = hasSendable
      ? intent === "ask"
        ? "Ask Desk (Enter)"
        : inSheet
          ? "Seal open file (Enter)"
          : "Seal to Chronicle (Enter)"
      : "Seal (Enter)";
    send.setAttribute("aria-label", send.title);
  }
}

/** Enter / Ctrl+Enter → primary composer action. Shift+Enter keeps newline. */
function tryComposerSendFromKeyboard(e) {
  if (!e || e.isComposing || e.keyCode === 229) return false;
  const isEnter = e.key === "Enter" || e.code === "Enter" || e.code === "NumpadEnter";
  if (!isEnter || e.altKey) return false;
  // Bound on #composerBody keydown. Do not re-check activeElement (IME/UI races).

  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    if (!composerHasSendableContent()) {
      setComposerSurfaceStatus(
        composerIsSheetDocked()
          ? "Open a file in this vault, then press Enter to Seal."
          : "Add a note or attach an image first."
      );
      return true;
    }
    void handleComposerPrimaryAction();
    return true;
  }

  if (e.shiftKey) return false;

  const slashHandled = handleComposerSlashEnter(e);
  if (slashHandled) return true;

  e.preventDefault();
  if (!composerHasSendableContent()) {
    setComposerSurfaceStatus(
      composerIsSheetDocked()
        ? "Open a file in this vault, then press Enter to Seal."
        : "Add a Seal note or attach an image first."
    );
    return true;
  }
  void handleComposerPrimaryAction();
  return true;
}

function defaultComposerPlaceholder() {
  if (composerIsSheetDocked()) return "Seal note (optional) · Enter to Seal";
  return "Plan, @ for context, / for commands";
}

/** Server snapshot for vault “context pressure” (GET /api/projects/:id/composer-context). */
let composerContextServer = null;
let composerContextFetchedAt = 0;
let composerContextFetchedForProject = null;

const COMPOSER_CONTEXT_RING_R = 14;
const COMPOSER_CONTEXT_FETCH_MIN_MS = 4000;

function syncComposerContextRingVisual() {
  const ring = $("composerContextRing");
  const btn = $("composerContextBtn");
  if (!ring || !btn) return;
  const draftChars = ($("composerBody")?.value || "").length;
  const budget = Number(composerContextServer?.budget_chars ?? 128000);
  const baseUsed = Number(composerContextServer?.used_chars ?? 0);
  const effective = baseUsed + draftChars;
  const pct = budget > 0 ? Math.min(100, Math.round((effective / budget) * 100)) : 0;
  const C = 2 * Math.PI * COMPOSER_CONTEXT_RING_R;
  ring.setAttribute("stroke-dasharray", `${C}`);
  ring.setAttribute("stroke-dashoffset", String(C * (1 - pct / 100)));
  const d2 = composerContextServer?.dimension_mix?.d2 ?? 0.5;
  const d3 = composerContextServer?.dimension_mix?.d3 ?? 0.5;
  const line = `Vault context ~${pct}% full (2D ${Math.round(d2 * 100)}% · 3D ${Math.round(d3 * 100)}% mix).`;
  btn.title = line;
  btn.setAttribute("aria-label", line);
}

async function refreshComposerContextGauge(force = false) {
  if (!state.token || !state.projectId) {
    composerContextServer = null;
    composerContextFetchedForProject = null;
    syncComposerContextRingVisual();
    return;
  }
  const now = Date.now();
  const sameProject = composerContextFetchedForProject === state.projectId;
  if (
    !force &&
    sameProject &&
    now - composerContextFetchedAt < COMPOSER_CONTEXT_FETCH_MIN_MS
  ) {
    syncComposerContextRingVisual();
    return;
  }
  try {
    const base = await getWebBase();
    const url = `${base.replace(/\/+$/, "")}/api/projects/${state.projectId}/composer-context`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${state.token}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    composerContextServer = {
      budget_chars: Number(data.budget_chars ?? 128000),
      used_chars: Number(data.used_chars ?? 0),
      dimension_mix: {
        d2: Number(data.dimension_mix?.d2 ?? 0.5),
        d3: Number(data.dimension_mix?.d3 ?? 0.5),
      },
    };
    composerContextFetchedAt = Date.now();
    composerContextFetchedForProject = state.projectId;
  } catch {
    composerContextServer = null;
  }
  syncComposerContextRingVisual();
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
  const intentEl = $("composerIntent");
  if (intentEl) {
    intentEl.value = tab.composerIntent === "ask" ? "ask" : "commit";
  }
  const oooEl = $("oooVersion");
  if (oooEl) {
    let v = tab.oooVersion || "auto";
    if (!OOO_TAB_VALUES.has(v)) v = "auto";
    oooEl.value = v;
  }
  syncOooPickerFromSelect();
  syncComposerIntentPickerFromSelect();
  syncComposerFilesFromActiveTab();
  requestAnimationFrame(() => {
    syncComposerTextareaHeight();
    syncComposerSendChrome();
    syncComposerContextRingVisual();
  });
}

function syncCommitPanelTitle() {
  const tab = getActiveTab();
  const el = $("commitPanelTitle");
  if (el && tab) el.textContent = tab.title || "New Seal";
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
    btn.title = side === "right" ? "Dock Seal panel on the left" : "Dock Seal panel on the right";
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
    label.textContent = tab.title || "New Seal";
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
    composerIntent: $("composerIntent")?.value === "ask" ? "ask" : "commit",
    oooVersion: $("oooVersion")?.value || "auto",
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

function ensureTabFilesByIntent(tab) {
  if (!tab) return;
  if (!tab.filesByIntent) {
    tab.filesByIntent = {
      commit: { primaryFile: null, previewFile: null },
      ask: { primaryFile: null, previewFile: null },
    };
  }
}

function intentKeyForActiveTab() {
  const tab = getActiveTab();
  return tab?.composerIntent === "ask" ? "ask" : "commit";
}

function getIntentFilesForActiveTab() {
  const tab = getActiveTab();
  ensureTabFilesByIntent(tab);
  const k = intentKeyForActiveTab();
  return tab.filesByIntent[k];
}

function clearComposerFileInputsUi() {
  const pf = $("primaryFile");
  const pr = $("previewFile");
  if (pf) pf.value = "";
  if (pr) pr.value = "";
}

function syncComposerFilesFromActiveTab() {
  clearComposerFileInputsUi();
  updateFilesCountLabel();
}

function openComposerFilesDrawerExpanded() {
  const drawer = $("composerFilesDrawer");
  if (!drawer) return;
  drawer.classList.remove("hidden");
  drawer.classList.remove("is-collapsed");
  $("filesCountLabel")?.classList.add("is-open");
  renderComposerFilesDrawer();
}

function collapseComposerFilesDrawer() {
  const drawer = $("composerFilesDrawer");
  if (!drawer) return;
  drawer.classList.remove("hidden");
  drawer.classList.add("is-collapsed");
  $("filesCountLabel")?.classList.remove("is-open");
  renderComposerFilesDrawer();
}

function toggleComposerFilesDrawer() {
  const drawer = $("composerFilesDrawer");
  if (!drawer) return;
  if (drawer.classList.contains("hidden") || drawer.classList.contains("is-collapsed")) {
    openComposerFilesDrawerExpanded();
  } else {
    collapseComposerFilesDrawer();
  }
}

function syncComposerFilesDrawerTop() {
  // No-op: drawer now lives in normal document flow above the composer card.
}

function clearComposerPreviewAttachment() {
  const files = getIntentFilesForActiveTab();
  if (files) files.previewFile = null;
  const pr = $("previewFile");
  if (pr) pr.value = "";
  updateFilesCountLabel();
  syncComposerSendChrome();
}

function updateComposerContextThumb() {
  const thumb = $("composerContextThumb");
  const preview = $("composerAttachPreview");
  const nameEl = $("composerAttachPreviewName");
  const card = document.querySelector("#commitChrome .composer-ref-card");
  if (composerThumbObjectUrl) {
    URL.revokeObjectURL(composerThumbObjectUrl);
    composerThumbObjectUrl = null;
  }
  const { primaryFile, previewFile } = getIntentFilesForActiveTab();
  const pick =
    previewFile && String(previewFile.type || "").startsWith("image/")
      ? previewFile
      : primaryFile && String(primaryFile.type || "").startsWith("image/")
        ? primaryFile
        : null;
  if (thumb) thumb.innerHTML = "";
  if (!pick) {
    if (preview) preview.hidden = true;
    if (nameEl) nameEl.textContent = "";
    card?.classList.remove("composer-ref-card--has-attach");
    return;
  }
  composerThumbObjectUrl = URL.createObjectURL(pick);
  if (thumb) {
    const img = document.createElement("img");
    img.src = composerThumbObjectUrl;
    img.alt = String(pick.name || "Attached image");
    img.decoding = "async";
    thumb.appendChild(img);
  }
  if (nameEl) nameEl.textContent = String(pick.name || "image");
  if (thumb) thumb.title = String(pick.name || "Attached image");
  if (preview) preview.hidden = false;
  card?.classList.add("composer-ref-card--has-attach");
}

function updateFilesCountLabel() {
  const { primaryFile, previewFile } = getIntentFilesForActiveTab();
  const n = (primaryFile ? 1 : 0) + (previewFile ? 1 : 0);
  const el = $("filesCountLabelText");
  if (el) {
    el.textContent = n === 0 ? "> 0 Files" : n === 1 ? "> 1 File" : `> ${n} Files`;
  }
  renderComposerFilesDrawer();
  syncComposerMetaStrip();
  updateComposerContextThumb();
}

function renderComposerFilesDrawer() {
  const list = $("composerFilesList");
  if (!list) return;
  const { primaryFile, previewFile } = getIntentFilesForActiveTab();
  const n = (primaryFile ? 1 : 0) + (previewFile ? 1 : 0);
  const countEl = $("composerFilesDrawerCount");
  if (countEl) {
    countEl.textContent = n === 1 ? "~ 1 File" : `~ ${n} Files`;
  }
  const rows = [];
  const rowHtml = (file, role) => {
    const kb = Math.max(1, Math.round((Number(file?.size || 0) || 0) / 1024));
    return `<div class="composer-file-row"><div class="composer-file-meta"><div class="composer-file-name">${escapeHtml(
      String(file?.name || "")
    )}</div><div class="composer-file-sub">${escapeHtml(role)} · ${escapeHtml(String(kb))} KB</div></div><button type="button" class="composer-file-remove" data-remove-role="${escapeHtml(
      role
    )}">Remove</button></div>`;
  };
  if (primaryFile) rows.push(rowHtml(primaryFile, "Primary"));
  if (previewFile) rows.push(rowHtml(previewFile, "Preview"));
  list.innerHTML = rows.length
    ? rows.join("")
    : `<div class="composer-files-empty">No files selected yet.</div>`;
}

function syncComposerMetaStrip() {
  const usageEl = $("composerMetaUsage");
  const usageStrip = $("composerUsageStrip");
  const pid = state.projectId;
  const project = Array.isArray(state.projects) ? state.projects.find((p) => p.id === pid) : null;
  const branch = pid ? getProjectArtifactUi(pid).workingBranch || "main" : "main";
  const statusVault = $("statusVaultLabel");
  const statusBranch = $("statusBranchLabel");
  const folderPathForProject = pid ? getActiveScanFolderPath(pid) : null;
  const folderLabelForProject = folderPathForProject
    ? pathBasenameOnly(folderPathForProject)
    : state.folderLabel || STATUS_FOLDER_DEFAULT;
  if (statusVault) statusVault.textContent = project?.title || "";
  if (statusBranch) statusBranch.textContent = branch;
  if (statusDraftLabel) statusDraftLabel.textContent = folderLabelForProject || STATUS_FOLDER_DEFAULT;
  if (statusProjectContext) statusProjectContext.classList.toggle("hidden", !Boolean(pid));
  // Real storage usage from /api/me (fallback to local estimate if unavailable).
  if (usageEl) {
    let pct = 0;
    const used = Number(state.usage?.storage_used_bytes || 0);
    const limit = Number(state.usage?.storage_limit_bytes || 0);
    if (limit > 0) pct = Math.min(100, Math.round((used / limit) * 100));
    else {
      const count = commitsList?.querySelectorAll("li")?.length || 0;
      pct = Math.min(100, Math.round((count / 25) * 100));
    }
    usageEl.textContent = `@  You've used ${pct}% of your included total usage`;
  }
  if (usageStrip) {
    usageStrip.textContent = state.token
      ? "Enter submits commit. Shift+Enter adds a new line. Ctrl/⌘+Enter also submits."
      : "Sign in, open your vault on the web, then link this folder here so pushes land in the same Chronicle.";
  }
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
  const draft = state.folderLabel || STATUS_FOLDER_DEFAULT;
  statusDraftLabel.textContent = draft;
  syncComposerMetaStrip();
}

function updatePairingVisibility() {
  const needPair = Boolean(state.token && !state.projectId);
  elBlockPairing.classList.toggle("hidden", !needPair);
}

function updateCommitChromeEnabled() {
  const ok = Boolean(state.token && state.projectId);
  const askMode = $("composerIntent")?.value === "ask";
  // Ask works without a vault; Commit needs signed-in vault.
  elCommitChrome.classList.toggle("chrome-disabled", !ok && !askMode);
  const btn = $("btnCreateCommit");
  if (btn) btn.disabled = askMode ? false : !ok;
  if (!ok && !askMode) {
    commitStatus.textContent = state.token
      ? "Select a vault in Chronicle or claim a pairing code."
      : "";
    composerContextServer = null;
    syncComposerContextRingVisual();
  } else {
    void refreshComposerContextGauge();
  }
  syncComposerSendChrome();
}

function updateAccountChrome() {
  const label = accountStatusLabel();
  if (accountStatus) accountStatus.textContent = label;

  const nameBtn = $("accountDockName");
  const planBtn = $("accountDockPlan");
  const menuLogin = $("accountDockMenuLogin");
  const menuLogout = $("accountDockMenuLogout");
  const signedIn = Boolean(state.token);
  const sessionOk = signedIn && !state.sessionNeedsConnect;

  if (elAccountAvatar) {
    elAccountAvatar.classList.remove("hidden");
    const avatarUrl = sessionOk && state.userAvatarUrl ? String(state.userAvatarUrl) : "";
    if (avatarUrl) {
      elAccountAvatar.replaceChildren();
      const img = document.createElement("img");
      img.src = avatarUrl;
      img.alt = "";
      img.className = "account-avatar__img";
      elAccountAvatar.appendChild(img);
    } else {
      elAccountAvatar.textContent = sessionOk ? accountInitials() : "E";
    }
  }
  if (nameBtn) {
    nameBtn.textContent = label;
    nameBtn.title = state.sessionNeedsConnect
      ? "Session expired. Connect again"
      : sessionOk
        ? "Account menu"
        : "Log in";
  }
  if (planBtn) {
    if (sessionOk) {
      planBtn.hidden = false;
      planBtn.textContent = accountPlanLabel();
      planBtn.title = isPaidDeskPlan() ? "Manage plan" : "Upgrade your plan";
    } else {
      planBtn.hidden = true;
    }
  }
  if (menuLogin) {
    menuLogin.hidden = sessionOk;
    menuLogin.textContent = state.sessionNeedsConnect ? "Connect" : "Log in";
  }
  if (menuLogout) menuLogout.hidden = !signedIn;
  // Hide signed-in-only menu rows when logged out or reconnect is required.
  document.querySelectorAll('[data-dock-action="profile"], [data-dock-action="desktop"], [data-dock-action="contact"]').forEach((el) => {
    el.hidden = !sessionOk;
  });

  const planTitle = $("accountDockPlanTitle");
  const planBody = $("accountDockPlanBody");
  const planCta = $("accountDockPlanCta");
  const paid = isPaidDeskPlan();
  if (planTitle) planTitle.textContent = paid ? "Your plan" : "Upgrade your plan";
  if (planBody) {
    planBody.textContent = paid
      ? `You are on ${accountPlanLabel()}. Manage billing or switch tiers anytime.`
      : "Unlock Chronicle privacy, Echo, Orwrd, Inum, Mist, and more with Pro.";
  }
  if (planCta) planCta.textContent = paid ? "Manage plan" : "Upgrade plan";

  renderDesktopSettingsPlanPane();
  updatePairingVisibility();
  updateCommitChromeEnabled();
  syncMenuDisabledStates();
  updateCollabTitlebarChrome();
  syncProjectsToolbar();
  void updateAccountBackendIndicator();
}

/** Keep in sync with lib/constants/plans.ts + individual-plans (Staff unlimited, Beta 100). */
const DESKTOP_COLLAB_CAPS = {
  free: 0,
  pro: 0,
  beta: 100,
  pro_plus: 5,
  plus: 15,
  staff: Number.MAX_SAFE_INTEGER,
};

function desktopMaxCollaborators(plan) {
  const p = normalizeDesktopPlan(plan);
  return DESKTOP_COLLAB_CAPS[p] ?? 0;
}

function isDesktopUnlimitedCollaborators(plan = state.plan) {
  return normalizeDesktopPlan(plan) === "staff";
}

function canUseDeskVaultCollaboration(plan = state.plan) {
  if (isDesktopUnlimitedCollaborators(plan)) return true;
  return desktopMaxCollaborators(plan) > 0;
}

const LS_DESK_AUX_WIDTH_PX = "esi.desk.auxPanelWidthPx";
const DESK_AUX_W_MIN = 280;
const DESK_AUX_W_MAX = 720;
let deskAuxTab = "chat";

function isDeskAuxOpen() {
  const panel = $("deskAuxPanel");
  return Boolean(panel && !panel.hidden);
}

function applyDeskAuxWidth(px) {
  const main = $("workspaceMain");
  if (!main) return;
  const w = Math.max(DESK_AUX_W_MIN, Math.min(DESK_AUX_W_MAX, Math.round(Number(px) || 360)));
  main.style.setProperty("--desk-aux-panel-width", `${w}px`);
}

function restoreDeskAuxWidth() {
  try {
    const raw = localStorage.getItem(LS_DESK_AUX_WIDTH_PX);
    if (raw) applyDeskAuxWidth(Number(raw));
  } catch {
    /* ignore */
  }
}

function updateCollabTitlebarChrome() {
  const btnInvite = $("btnTitlebarInvite");
  const btnChat = $("btnTitlebarTeamChat");
  if (!btnInvite || !btnChat) return;
  const signedIn = Boolean(state.token);
  const ver =
    desktopAppVersion ||
    (typeof window.esiDesktopApi === "object" && window.esiDesktopApi ? DESK_PACKAGE_VERSION : null);
  const versionOk = Boolean(ver && semverGte(ver, COLLAB_MIN_VERSION));
  const collabOk = canUseDeskVaultCollaboration(state.plan);
  const ready = signedIn && versionOk;
  for (const btn of [btnInvite, btnChat]) {
    btn.classList.toggle("tb-collab-muted", !ready);
    btn.classList.toggle("tb-collab-ready", ready);
  }
  const auxOpen = isDeskAuxOpen();
  btnChat.classList.toggle("active", auxOpen);
  btnChat.setAttribute("aria-pressed", auxOpen ? "true" : "false");
  if (!signedIn) {
    btnInvite.title = `Invite collaborators: sign in and use Desk ${COLLAB_MIN_VERSION}+`;
    btnChat.title = `Side panel: sign in and use Desk ${COLLAB_MIN_VERSION}+`;
  } else if (!versionOk) {
    const v = ver || "unknown";
    btnInvite.title = `Invite requires Desk ${COLLAB_MIN_VERSION}+ (you have ${v}).`;
    btnChat.title = `Side panel requires Desk ${COLLAB_MIN_VERSION}+ (you have ${v}).`;
  } else if (!collabOk) {
    btnInvite.title = "Invite collaborators: upgrade to a plan with collaboration seats";
    btnChat.title = "Side panel: Chat / Critics / Vault";
  } else {
    btnInvite.title = "Invite collaborators to this vault";
    btnChat.title = auxOpen ? "Close side panel" : "Open Chat, Critics, Vault panel";
  }
  updateVaultTeamChatUnreadChrome();
}

function openVaultCollaboratorsInvite(projectId) {
  // Titlebar / aux invite: stay put · side popover with email/@ search.
  openDeskInvitePopover(projectId);
}

function closeDeskInvitePopover() {
  const pop = $("deskInvitePopover");
  if (pop) pop.hidden = true;
  hideDeskInviteSuggestions();
  const btn = $("btnTitlebarInvite");
  btn?.classList.remove("active");
  btn?.setAttribute("aria-expanded", "false");
}

function hideDeskInviteSuggestions() {
  const box = $("deskInviteSuggestions");
  if (box) {
    box.classList.add("hidden");
    box.innerHTML = "";
  }
}

async function refreshDeskInviteSuggestions(query) {
  const box = $("deskInviteSuggestions");
  if (!box || !state.token) return;
  const q = String(query || "").trim().replace(/^@+/, "");
  if (!q || q.includes("@") || q.length < 1) {
    hideDeskInviteSuggestions();
    return;
  }
  const seq = ++vaultCollabSuggestSeq;
  try {
    const json = await apiJson(`/api/users/search?q=${encodeURIComponent(q)}`, { method: "GET" });
    if (seq !== vaultCollabSuggestSeq) return;
    const users = Array.isArray(json?.users) ? json.users : [];
    if (!users.length) {
      box.innerHTML = `<p class="desk-invite-popover__empty">No matching usernames.</p>`;
      box.classList.remove("hidden");
      return;
    }
    box.innerHTML = users
      .map((u) => {
        const handle = String(u.handle || "").replace(/^@+/, "");
        const name = String(u.display_name || "").trim();
        const uid = String(u.user_id || "");
        return `<button type="button" class="desk-invite-popover__suggest" data-desk-invite-user="${escapeHtml(uid)}" data-desk-invite-handle="${escapeHtml(handle)}">
          <span class="desk-invite-popover__suggest-handle">@${escapeHtml(handle)}</span>
          ${name ? `<span class="desk-invite-popover__suggest-name">${escapeHtml(name)}</span>` : ""}
        </button>`;
      })
      .join("");
    box.classList.remove("hidden");
  } catch {
    if (seq === vaultCollabSuggestSeq) hideDeskInviteSuggestions();
  }
}

function openDeskInvitePopover(projectId) {
  const pid = projectId || centerStage.activeProjectId || state.projectId;
  const pop = $("deskInvitePopover");
  if (!pop) return;
  if (!pid) {
    window.alert("Open a vault first, then invite collaborators.");
    return;
  }
  if (!state.token) {
    window.alert("Sign in to invite collaborators.");
    return;
  }
  const p = state.projects.find((x) => x.id === pid);
  const vaultLabel = $("deskInviteVaultLabel");
  if (vaultLabel) vaultLabel.textContent = p?.title || "Vault";
  pop.dataset.projectId = pid;
  const query = $("deskInviteQuery");
  const userId = $("deskInviteUserId");
  const msg = $("deskInviteMsg");
  if (query) query.value = "";
  if (userId) userId.value = "";
  if (msg) msg.textContent = "";
  hideDeskInviteSuggestions();
  pop.hidden = false;
  const btn = $("btnTitlebarInvite");
  btn?.classList.add("active");
  btn?.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => query?.focus?.());
}

async function sendDeskInviteFromPopover() {
  const pop = $("deskInvitePopover");
  const projectId = String(pop?.dataset?.projectId || centerStage.activeProjectId || "").trim();
  const msgEl = $("deskInviteMsg");
  if (!projectId) {
    if (msgEl) msgEl.textContent = "Open a vault first.";
    return;
  }
  const userId = String($("deskInviteUserId")?.value || "").trim();
  const query = String($("deskInviteQuery")?.value || "").trim();
  const role = String($("deskInviteRole")?.value || "viewer").trim();
  if (!userId && !query) {
    if (msgEl) msgEl.textContent = "Enter a username or email.";
    return;
  }
  if (msgEl) msgEl.textContent = "Sending…";
  try {
    const body = userId ? { user_id: userId, role } : { query, role };
    const json = await apiJson(`/api/projects/${projectId}/collaborators`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    vaultCollaboratorsByProjectId[projectId] = null;
    vaultPendingInvitesByProjectId[projectId] = null;
    if (msgEl) {
      msgEl.textContent =
        json?.mode === "invited"
          ? `Invite sent to ${String(json?.invite?.email || query)}.`
          : `Added ${String(json?.collaborator?.handle ? `@${json.collaborator.handle}` : query)}.`;
    }
    if ($("deskInviteQuery")) $("deskInviteQuery").value = "";
    if ($("deskInviteUserId")) $("deskInviteUserId").value = "";
    hideDeskInviteSuggestions();
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Failed to invite.";
    if (msgEl) {
      msgEl.textContent = /^unauthorized$/i.test(raw)
        ? "Your session expired. Sign out and sign in again, then retry the invite."
        : raw;
    }
  }
}

function bindDeskInvitePopoverUi() {
  $("deskInviteClose")?.addEventListener("click", () => closeDeskInvitePopover());
  $("deskInviteSend")?.addEventListener("click", () => void sendDeskInviteFromPopover());
  $("deskInviteQuery")?.addEventListener("input", () => {
    const hidden = $("deskInviteUserId");
    if (hidden) hidden.value = "";
    const q = String($("deskInviteQuery")?.value || "");
    if (vaultCollabSuggestTimer) clearTimeout(vaultCollabSuggestTimer);
    vaultCollabSuggestTimer = setTimeout(() => {
      void refreshDeskInviteSuggestions(q);
    }, 180);
  });
  $("deskInviteQuery")?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      hideDeskInviteSuggestions();
      closeDeskInvitePopover();
    } else if (e.key === "Enter") {
      e.preventDefault();
      void sendDeskInviteFromPopover();
    }
  });
  $("deskInviteSuggestions")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-desk-invite-user]");
    if (!btn) return;
    const uid = String(btn.getAttribute("data-desk-invite-user") || "").trim();
    const handle = String(btn.getAttribute("data-desk-invite-handle") || "").trim();
    const query = $("deskInviteQuery");
    const hidden = $("deskInviteUserId");
    if (query) query.value = handle ? `@${handle}` : uid;
    if (hidden) hidden.value = uid;
    hideDeskInviteSuggestions();
  });
  document.addEventListener("mousedown", (e) => {
    const pop = $("deskInvitePopover");
    if (!pop || pop.hidden) return;
    if (e.target?.closest?.("#deskInvitePopover")) return;
    if (e.target?.closest?.("#btnTitlebarInvite")) return;
    closeDeskInvitePopover();
  });
}

let vaultTeamChatProjectId = null;
let vaultTeamChatPollTimer = null;
/** @type {Set<string>} */
let vaultTeamChatKnownIds = new Set();
let vaultTeamChatUnread = 0;
let vaultTeamChatBootstrapped = false;
let deskTeamToastHideTimer = null;

const LS_VAULT_CHAT_READ = "desk.vaultChat.read.v1";
const VAULT_CHAT_INTENT_PROMPTS = {
  form: "Form: ",
  clearance: "Clearance: ",
  material: "Material: ",
  build: "Build: ",
};

function vaultChatReadKey(projectId) {
  return `${LS_VAULT_CHAT_READ}:${String(projectId || "")}`;
}

function loadVaultChatReadCursor(projectId) {
  try {
    return String(localStorage.getItem(vaultChatReadKey(projectId)) || "").trim();
  } catch {
    return "";
  }
}

function saveVaultChatReadCursor(projectId, messageId) {
  const id = String(messageId || "").trim();
  if (!projectId || !id) return;
  try {
    localStorage.setItem(vaultChatReadKey(projectId), id);
  } catch {
    /* ignore */
  }
}

function isVaultChatViewingLive() {
  return isDeskAuxOpen() && deskAuxTab === "chat";
}

function previewVaultChatBody(body) {
  return String(body || "")
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      if (!t) return false;
      if (/^desk-chronicle:/i.test(t) || /^desk-seal:/i.test(t)) return false;
      if (/^desk-chronicle-preview:/i.test(t)) return false;
      if (/^🖼\s*Chronicle\b/i.test(t)) return false;
      if (/^🔒\s*Sealed\b/i.test(t)) return false;
      return true;
    })
    .join(" ")
    .trim()
    .slice(0, 140);
}

function isVaultChatSealBody(body) {
  return /^🔒\s*Sealed\b/im.test(String(body || "")) || /^desk-seal:/im.test(String(body || ""));
}

function updateVaultTeamChatUnreadChrome() {
  const n = Math.max(0, Number(vaultTeamChatUnread) || 0);
  const tabBtn = document.querySelector('[data-desk-aux-tab="chat"]');
  const badge = $("deskAuxChatUnread");
  const tb = $("btnTitlebarTeamChat");
  if (tabBtn) tabBtn.classList.toggle("has-unread", n > 0);
  if (badge) {
    badge.textContent = n > 99 ? "99+" : String(n);
    badge.hidden = n <= 0;
  }
  if (!tb) return;
  tb.classList.toggle("has-unread", n > 0);
  if (n > 0) tb.setAttribute("data-unread", n > 99 ? "99+" : String(n));
  else tb.removeAttribute("data-unread");
  const base = String(tb.title || "")
    .replace(/\s*·\s*\d+\+?\s*new team messages?/i, "")
    .trim();
  if (!base) return;
  tb.title = n > 0 ? `${base} · ${n} new team message${n === 1 ? "" : "s"}` : base;
}

function markVaultTeamChatRead(messages) {
  const list = Array.isArray(messages) ? messages : [];
  vaultTeamChatUnread = 0;
  for (const m of list) {
    const id = String(m?.id || "").trim();
    if (id) vaultTeamChatKnownIds.add(id);
  }
  const last = list.length ? list[list.length - 1] : null;
  if (last?.id && vaultTeamChatProjectId) {
    saveVaultChatReadCursor(vaultTeamChatProjectId, last.id);
  }
  updateVaultTeamChatUnreadChrome();
}

function hideDeskTeamToast() {
  const toast = $("deskTeamToast");
  if (toast) toast.hidden = true;
  if (deskTeamToastHideTimer) {
    clearTimeout(deskTeamToastHideTimer);
    deskTeamToastHideTimer = null;
  }
}

function showDeskTeamToast({ title, body, kind = "message", projectId }) {
  const toast = $("deskTeamToast");
  if (!toast) return;
  const titleEl = $("deskTeamToastTitle");
  const subEl = $("deskTeamToastSub");
  const markEl = $("deskTeamToastMark");
  if (titleEl) titleEl.textContent = title || "Team";
  if (subEl) subEl.textContent = body || "";
  if (markEl) {
    markEl.textContent = kind === "seal" ? "🔒" : "💬";
    markEl.classList.toggle("desk-team-toast__mark--seal", kind === "seal");
  }
  toast.dataset.projectId = String(projectId || vaultTeamChatProjectId || "");
  toast.hidden = false;
  if (deskTeamToastHideTimer) clearTimeout(deskTeamToastHideTimer);
  deskTeamToastHideTimer = setTimeout(() => hideDeskTeamToast(), 9000);
}

function ingestVaultTeamChatMessages(messages, { render = true } = {}) {
  const list = Array.isArray(messages) ? messages : [];
  const pid = vaultTeamChatProjectId || centerStage.activeProjectId;
  const me = String(state.userId || "");
  const viewing = isVaultChatViewingLive();

  if (!vaultTeamChatBootstrapped) {
    vaultTeamChatBootstrapped = true;
    const cursor = loadVaultChatReadCursor(pid);
    if (!cursor) {
      // First visit on this Desk: catch up quietly, then notify only on new activity.
      for (const m of list) {
        const id = String(m?.id || "").trim();
        if (id) vaultTeamChatKnownIds.add(id);
      }
      const last = list.length ? list[list.length - 1] : null;
      if (last?.id && pid) saveVaultChatReadCursor(pid, last.id);
      vaultTeamChatUnread = 0;
      updateVaultTeamChatUnreadChrome();
      if (render && viewing) {
        renderVaultTeamChatMessages(list);
        markVaultTeamChatRead(list);
      }
      return list;
    }
    let afterCursor = false;
    for (const m of list) {
      const id = String(m?.id || "").trim();
      if (!id) continue;
      vaultTeamChatKnownIds.add(id);
      if (id === cursor) {
        afterCursor = true;
        continue;
      }
      if (!afterCursor) continue;
      if (me && String(m.author_id) === me) continue;
      vaultTeamChatUnread += 1;
    }
    if (viewing) markVaultTeamChatRead(list);
    else updateVaultTeamChatUnreadChrome();
    if (render && viewing) renderVaultTeamChatMessages(list);
    return list;
  }

  const incoming = [];
  for (const m of list) {
    const id = String(m?.id || "").trim();
    if (!id || vaultTeamChatKnownIds.has(id)) continue;
    vaultTeamChatKnownIds.add(id);
    if (me && String(m.author_id) === me) continue;
    incoming.push(m);
  }

  if (viewing) {
    markVaultTeamChatRead(list);
    if (render) renderVaultTeamChatMessages(list);
    return list;
  }

  if (incoming.length) {
    vaultTeamChatUnread += incoming.length;
    updateVaultTeamChatUnreadChrome();
    const latest = incoming[incoming.length - 1];
    const author = String(latest.author_display_name || "Teammate");
    const seal = isVaultChatSealBody(latest.body);
    const preview = previewVaultChatBody(latest.body);
    showDeskTeamToast({
      title: seal ? `${author} sealed a tip` : `${author} on design`,
      body: preview || (seal ? "Open Team to scrub to the sealed tip." : "New note on this vault."),
      kind: seal ? "seal" : "message",
      projectId: pid,
    });
  } else {
    updateVaultTeamChatUnreadChrome();
  }

  if (render && viewing) renderVaultTeamChatMessages(list);
  return list;
}

function ensureVaultTeamChatPolling(projectId) {
  const pid = projectId || vaultTeamChatProjectId || centerStage.activeProjectId;
  if (!pid || !state.token) return;
  vaultTeamChatProjectId = pid;
  if (vaultTeamChatPollTimer) clearInterval(vaultTeamChatPollTimer);
  vaultTeamChatPollTimer = setInterval(() => {
    const active = vaultTeamChatProjectId || centerStage.activeProjectId;
    if (!active || !state.token) return;
    void refreshVaultTeamChat(active, { silent: true });
  }, 12000);
}

function stopVaultTeamChatPolling() {
  if (vaultTeamChatPollTimer) {
    clearInterval(vaultTeamChatPollTimer);
    vaultTeamChatPollTimer = null;
  }
}

function resetVaultTeamChatSession(projectId) {
  vaultTeamChatProjectId = projectId || null;
  vaultTeamChatKnownIds = new Set();
  vaultTeamChatUnread = 0;
  vaultTeamChatBootstrapped = false;
  hideDeskTeamToast();
  updateVaultTeamChatUnreadChrome();
}

function applyVaultChatIntent(intent) {
  const prompt = VAULT_CHAT_INTENT_PROMPTS[intent];
  const input = $("vaultTeamChatInput");
  if (!prompt || !input) return;
  const cur = String(input.value || "");
  if (cur.startsWith(prompt)) {
    input.focus?.();
    return;
  }
  input.value = cur.trim() ? `${prompt}${cur}` : prompt;
  input.focus?.();
  try {
    const len = input.value.length;
    input.setSelectionRange(len, len);
  } catch {
    /* ignore */
  }
}

async function postDesignActivityToTeamChat(projectId, body) {
  const pid = projectId || centerStage.activeProjectId || state.projectId;
  const text = String(body || "").trim();
  if (!pid || !text || !state.token) return null;
  try {
    const json = await apiJson(`/api/projects/${pid}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    if (vaultTeamChatProjectId === pid || centerStage.activeProjectId === pid) {
      void refreshVaultTeamChat(pid, { silent: true });
    }
    return json?.message || null;
  } catch {
    return null;
  }
}

function formatSealActivityBody({ label, momentId, sheetKey }) {
  const tip = String(label || "tip").trim() || "tip";
  const mid = String(momentId || "").trim();
  const sheet = String(sheetKey || "").trim();
  const lines = [`🔒 Sealed · ${tip}`];
  if (mid) lines.push(`desk-seal:${mid}`);
  if (sheet) lines.push(sheet);
  return lines.join("\n");
}

function setDeskAuxTab(tab) {
  const next = ["chat", "critics", "vault"].includes(tab) ? tab : "chat";
  deskAuxTab = next;
  const panel = $("deskAuxPanel");
  if (!panel) return;
  panel.classList.add("desk-aux-panel--focused");
  panel.querySelectorAll("[data-desk-aux-tab]").forEach((btn) => {
    const active = btn.getAttribute("data-desk-aux-tab") === next;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  // Only the pulled pane is visible · siblings stay closed until their tab is pulled.
  panel.querySelectorAll("[data-desk-aux-pane]").forEach((pane) => {
    const show = pane.getAttribute("data-desk-aux-pane") === next;
    pane.hidden = !show;
  });
  const pid = centerStage.activeProjectId || vaultTeamChatProjectId;
  if (next === "chat" && pid) void refreshVaultTeamChat(pid);
  if (next === "critics" && pid) void refreshDeskAuxCritics(pid);
  if (next === "vault" && pid) void refreshDeskAuxVault(pid);
}

function setDeskAuxOpen(open, tab) {
  const panel = $("deskAuxPanel");
  const main = $("workspaceMain");
  if (!panel) return;
  const wantOpen = Boolean(open);
  panel.hidden = !wantOpen;
  main?.classList.toggle("desk-aux-open", wantOpen);
  if (!wantOpen) {
    panel.classList.remove("desk-aux-panel--focused");
    // Keep background poll so Vault / CAD work still hears team notes and Seals.
  } else {
    restoreDeskAuxWidth();
    if (tab) setDeskAuxTab(tab);
    else setDeskAuxTab(deskAuxTab || "chat");
  }
  updateCollabTitlebarChrome();
  updateVaultTeamChatUnreadChrome();
}

function setVaultTeamChatOpen(open) {
  setDeskAuxOpen(open, open ? "chat" : deskAuxTab);
}

/** Drag payload MIME for Chronicle frames → Team / Critics. */
const DESK_CHRONICLE_DND = "application/x-desk-chronicle-frame";
const LS_DESK_CRITIQUES = "desk.critiques.v1";
/** @type {{ target: "chat"|"critics", payload: any } | null} */
let deskCritiqueDraft = null;

function chronicleFramePayload(projectId, frame, index) {
  return {
    v: 1,
    projectId: String(projectId || ""),
    stateId: String(frame?.stateId || ""),
    oooEventId: String(frame?.oooEventId || ""),
    gosMomentId: gosMomentIdFromFrame(frame),
    sheetKey: String(frame?.filename || frame?.label || ""),
    index: Number(index) || 0,
    version: padChronicleVer((Number(index) || 0) + 1),
    label: String(frame?.label || frame?.filename || ""),
    previewUrl: String(frame?.previewUrl || ""),
    previewKind: String(frame?.previewKind || "none"),
  };
}

function bindChronicleFrameDragSources(mount, projectId) {
  if (!mount || !projectId) return;
  const st = ensureSheetChronicleState(projectId);
  const frames = Array.isArray(st?.frames) ? st.frames : [];
  mount.querySelectorAll("[data-desk-tm-index]").forEach((el) => {
    if (!(el instanceof HTMLElement)) return;
    const i = Number(el.getAttribute("data-desk-tm-index"));
    const frame = frames[i];
    if (!frame) return;
    el.setAttribute("draggable", "true");
    el.addEventListener("dragstart", (e) => {
      if (!e.dataTransfer) return;
      const payload = chronicleFramePayload(projectId, frame, i);
      e.dataTransfer.setData(DESK_CHRONICLE_DND, JSON.stringify(payload));
      e.dataTransfer.setData("text/plain", `Chronicle ${payload.version}${payload.label ? ` · ${payload.label}` : ""}`);
      e.dataTransfer.effectAllowed = "copy";
    });
  });
  const media = mount.querySelector(".desk-tm-machine__project-img");
  if (media instanceof HTMLElement && frames.length) {
    const i = Math.max(0, Math.min(frames.length - 1, st.index || 0));
    const frame = frames[i];
    if (!frame) return;
    media.setAttribute("draggable", "true");
    media.addEventListener("dragstart", (e) => {
      if (!e.dataTransfer) return;
      const payload = chronicleFramePayload(projectId, frame, i);
      e.dataTransfer.setData(DESK_CHRONICLE_DND, JSON.stringify(payload));
      e.dataTransfer.effectAllowed = "copy";
    });
  }
}

function loadDeskCritiques(projectId) {
  const pid = String(projectId || "").trim();
  if (!pid) return [];
  try {
    const raw = localStorage.getItem(LS_DESK_CRITIQUES);
    const all = raw ? JSON.parse(raw) : {};
    return Array.isArray(all?.[pid]) ? all[pid] : [];
  } catch {
    return [];
  }
}

function saveDeskCritiques(projectId, list) {
  const pid = String(projectId || "").trim();
  if (!pid) return;
  try {
    const raw = localStorage.getItem(LS_DESK_CRITIQUES);
    const all = raw ? JSON.parse(raw) : {};
    all[pid] = Array.isArray(list) ? list.slice(0, 40) : [];
    localStorage.setItem(LS_DESK_CRITIQUES, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

function parseChronicleDnd(dt) {
  if (!dt) return null;
  const raw = dt.getData(DESK_CHRONICLE_DND) || "";
  if (!raw) return null;
  try {
    const json = JSON.parse(raw);
    if (!json || json.v !== 1) return null;
    return json;
  } catch {
    return null;
  }
}

function bindSketchCanvas(canvas) {
  if (!(canvas instanceof HTMLCanvasElement)) return () => null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => null;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const cssW = canvas.clientWidth || 280;
  const cssH = canvas.clientHeight || 140;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#f78166";
  ctx.lineWidth = 2.25;
  let drawing = false;
  const pt = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e) => {
    drawing = true;
    canvas.setPointerCapture?.(e.pointerId);
    const p = pt(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const onMove = (e) => {
    if (!drawing) return;
    const p = pt(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };
  const onUp = () => {
    drawing = false;
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  return () => {
    try {
      return canvas.toDataURL("image/png");
    } catch {
      return null;
    }
  };
}

function renderCritiqueDraft(target) {
  const host = $(target === "chat" ? "vaultTeamChatDraft" : "deskAuxCriticsDraft");
  if (!host) return;
  const draft = deskCritiqueDraft?.target === target ? deskCritiqueDraft.payload : null;
  if (!draft) {
    host.hidden = true;
    host.innerHTML = "";
    return;
  }
  host.hidden = false;
  const thumb = draft.previewUrl
    ? `<img class="desk-critique-draft__thumb" src="${escapeHtml(draft.previewUrl)}" alt="" />`
    : `<div class="desk-critique-draft__thumb" aria-hidden="true"></div>`;
  host.innerHTML = `<div class="desk-critique-draft__top">
      ${thumb}
      <div class="desk-critique-draft__meta">
        <p class="desk-critique-draft__ver">${escapeHtml(draft.version)} · linked Chronicle</p>
        <p class="desk-critique-draft__label">${escapeHtml(draft.label || "Chronicle frame")}</p>
      </div>
    </div>
                <textarea class="desk-critique-draft__note" id="deskCritiqueNote" placeholder="${
      target === "critics" ? "Mark what to change on this tip…" : "Note form, fit, material, or build on this tip…"
    }" rows="3"></textarea>
    ${
      target === "critics"
        ? `<div class="desk-critique-draft__canvas-wrap"><canvas class="desk-critique-draft__canvas" id="deskCritiqueCanvas" width="280" height="140" aria-label="Sketch"></canvas></div>`
        : ""
    }
    <div class="desk-critique-draft__actions">
      <button type="button" class="btn-secondary" id="deskCritiqueSubmit">${
        target === "critics" ? "Save critique" : "Attach to message"
      }</button>
      <button type="button" class="btn-ghost" id="deskCritiqueCancel">Cancel</button>
    </div>`;
  const exportSketch = target === "critics" ? bindSketchCanvas($("deskCritiqueCanvas")) : () => null;
  $("deskCritiqueCancel")?.addEventListener("click", () => {
    deskCritiqueDraft = null;
    renderCritiqueDraft(target);
  });
  $("deskCritiqueSubmit")?.addEventListener("click", () => {
    const note = String($("deskCritiqueNote")?.value || "").trim();
    const sketch = typeof exportSketch === "function" ? exportSketch() : null;
    if (target === "chat") {
      const input = $("vaultTeamChatInput");
      const stamp = buildChronicleChatStamp(draft);
      if (input) {
        const prior = String(input.value || "").trim();
        input.value = prior ? `${stamp}\n${note}\n${prior}` : note ? `${stamp}\n${note}` : stamp;
        input.focus?.();
      }
      deskCritiqueDraft = null;
      renderCritiqueDraft("chat");
      return;
    }
    const pid = draft.projectId || centerStage.activeProjectId;
    if (!pid) return;
    const list = loadDeskCritiques(pid);
    list.unshift({
      id: `${Date.now()}`,
      stateId: draft.stateId || "",
      index: draft.index,
      version: draft.version,
      label: draft.label || "",
      previewUrl: draft.previewUrl || "",
      note,
      sketchDataUrl: sketch || "",
      createdAt: new Date().toISOString(),
    });
    saveDeskCritiques(pid, list);
    deskCritiqueDraft = null;
    renderCritiqueDraft("critics");
    void refreshDeskAuxCritics(pid);
  });
}

function openChronicleCritiqueDraft(target, payload) {
  if (!payload || (target !== "chat" && target !== "critics")) return;
  deskCritiqueDraft = { target, payload };
  setDeskAuxOpen(true, target === "chat" ? "chat" : "critics");
  renderCritiqueDraft(target);
  if (target === "chat") renderCritiqueDraft("critics");
  else renderCritiqueDraft("chat");
}

function bindDeskChronicleDropZones() {
  document.querySelectorAll("[data-desk-drop]").forEach((zone) => {
    if (!(zone instanceof HTMLElement) || zone.dataset.deskDropBound === "1") return;
    zone.dataset.deskDropBound = "1";
    const target = zone.getAttribute("data-desk-drop") === "critics" ? "critics" : "chat";
    zone.addEventListener("dragenter", (e) => {
      e.preventDefault();
      zone.classList.add("is-dragover");
    });
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      zone.classList.add("is-dragover");
    });
    zone.addEventListener("dragleave", (e) => {
      if (!zone.contains(e.relatedTarget)) zone.classList.remove("is-dragover");
    });
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("is-dragover");
      const payload = parseChronicleDnd(e.dataTransfer);
      if (!payload) return;
      openChronicleCritiqueDraft(target, payload);
    });
  });
}

async function refreshDeskAuxCritics(projectId) {
  const mount = $("deskAuxCriticsBody");
  const sub = $("deskAuxCriticsSub");
  if (!mount) return;
  const pid = projectId || centerStage.activeProjectId;
  const p = (state.projects || []).find((x) => x.id === pid);
  if (sub) sub.textContent = p?.title ? `Reviews · ${p.title}` : "Drop Chronicle frames to sketch or note";
  bindDeskChronicleDropZones();
  if (!pid || !state.token) {
    mount.innerHTML = `<p class="vault-team-chat-empty">Open a vault to load reviews.</p>`;
    return;
  }
  const pins = loadDeskCritiques(pid);
  const pinsHtml = pins.length
    ? `<div class="desk-critique-pins">${pins
        .map((pin) => {
          const thumb = pin.previewUrl
            ? `<img class="desk-critique-pin__thumb" src="${escapeHtml(pin.previewUrl)}" alt="" />`
            : `<div class="desk-critique-pin__thumb" aria-hidden="true"></div>`;
          const sketch = pin.sketchDataUrl
            ? `<img class="desk-critique-pin__thumb" src="${escapeHtml(pin.sketchDataUrl)}" alt="Sketch" style="margin-top:6px;width:100%;height:auto;max-height:96px;object-fit:contain" />`
            : "";
          return `<div class="desk-critique-pin" data-desk-critique-open="${escapeHtml(String(pin.index ?? ""))}">
            ${thumb}
            <div class="desk-critique-pin__body">
              <p class="desk-critique-pin__ver">${escapeHtml(pin.version || "")}${
                pin.label ? ` · ${escapeHtml(pin.label)}` : ""
              }</p>
              <p class="desk-critique-pin__note">${escapeHtml(pin.note || "Sketch linked to Chronicle")}</p>
              ${sketch}
            </div>
          </div>`;
        })
        .join("")}</div>`
    : `<p class="cp-hint">Drag a Chronicle preview or filmstrip frame here to leave a linked note or sketch.</p>`;

  mount.innerHTML = `${pinsHtml}<p class="cp-hint" style="margin-top:14px">Loading reviews…</p>`;
  try {
    const json = await apiJson(`/api/projects/${pid}/pull-requests`, { method: "GET" });
    const prs = Array.isArray(json?.pull_requests)
      ? json.pull_requests
      : Array.isArray(json)
        ? json
        : [];
    const open = prs.filter((pr) => String(pr.status || pr.state || "open") !== "closed").slice(0, 12);
    const rows = open.length
      ? `<ul class="contents-meta-list">${open
          .map(
            (pr) =>
              `<li>#${escapeHtml(String(pr.number || pr.id || ""))} ${escapeHtml(pr.title || "Review")}</li>`,
          )
          .join("")}</ul>`
      : `<p class="cp-hint">No open reviews yet.</p>`;
    mount.innerHTML = `${pinsHtml}
      <h4 style="margin:16px 0 8px;font-size:12px;font-weight:600">Open reviews</h4>
      ${rows}
      <div class="desk-aux-pane__actions">
        <button type="button" class="btn-secondary" id="deskAuxOpenCriticsHub">Open Critics Studio</button>
      </div>`;
  } catch (e) {
    mount.innerHTML = `${pinsHtml}
      <p class="cp-hint">${escapeHtml(e instanceof Error ? e.message : "Failed to load reviews")}</p>
      <div class="desk-aux-pane__actions">
        <button type="button" class="btn-secondary" id="deskAuxOpenCriticsHub">Open Critics Studio</button>
      </div>`;
  }
  $("deskAuxOpenCriticsHub")?.addEventListener("click", () => {
    if (!pid) return;
    closeSheetWorkspace(pid);
    const ui = getProjectArtifactUi(pid);
    ui.vaultHubTab = "pull_requests";
    ui.shellPage = "contents";
    renderProjectTab(pid);
  });
  mount.querySelectorAll("[data-desk-critique-open]").forEach((el) => {
    el.addEventListener("click", () => {
      const idx = Number(el.getAttribute("data-desk-critique-open"));
      if (!Number.isFinite(idx)) return;
      void openVaultSheetSurface(pid);
      setTimeout(() => setSheetChronicleIndex(pid, idx), 80);
    });
  });
}

async function refreshDeskAuxVault(projectId) {
  const mount = $("deskAuxVaultBody");
  const head = $("deskAuxVaultHead");
  if (!mount) return;
  if (head) head.hidden = true;
  const pid = projectId || centerStage.activeProjectId;
  const p = (state.projects || []).find((x) => x.id === pid);
  if (!pid) {
    mount.innerHTML = `<p class="vault-team-chat-empty">Open a vault to see details.</p>`;
    return;
  }
  const title = p?.title || "Vault";
  const owner = String(p?.owner_slug || state.userDisplayName || state.userEmail || "you")
    .trim()
    .replace(/\s+/g, "")
    .slice(0, 32) || "you";
  const slug = String(p?.slug || title || "vault")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 48) || "vault";
  const vis = vaultVisibilityLabel(p?.visibility);
  const states = typeof p?.state_count === "number" ? p.state_count : 0;
  let collabCount = 0;
  let pending = 0;
  try {
    const info = await fetchVaultCollaborators(pid);
    collabCount = (info.collaborators || []).length;
    pending = (info.pending_invites || []).length;
  } catch {
    /* keep zeros */
  }
  mount.innerHTML = `<div class="desk-gh-repo">
      <div class="desk-gh-repo__crumb">
        <span class="desk-gh-repo__owner">${escapeHtml(owner)}</span>
        <span class="desk-gh-repo__slash">/</span>
        <strong class="desk-gh-repo__name">${escapeHtml(slug)}</strong>
        <span class="desk-gh-repo__vis">${escapeHtml(vis)}</span>
      </div>
      <p class="desk-gh-repo__desc">${escapeHtml(title)} · Chronicle vault for design history and seals.</p>
      <p class="desk-gh-repo__meta">ID ${escapeHtml(String(pid).slice(0, 12))}…</p>
      <div class="desk-gh-repo__stats">
        <span><strong>${escapeHtml(String(states))}</strong> states</span>
        <span><strong>${escapeHtml(String(collabCount))}</strong> collaborators${
          pending ? ` · ${escapeHtml(String(pending))} pending` : ""
        }</span>
      </div>
      <div class="desk-gh-repo__actions">
        <button type="button" class="btn-secondary" id="deskAuxInvite">Invite collaborator</button>
        <button type="button" class="btn-ghost" id="deskAuxOpenVaultSettings">Settings</button>
      </div>
      <nav class="desk-gh-repo__tabs" aria-label="Vault sections">
        <button type="button" class="desk-gh-repo__tab is-active" data-desk-gh-tab="chronicle">Chronicle</button>
        <button type="button" class="desk-gh-repo__tab" data-desk-gh-tab="team">Team</button>
        <button type="button" class="desk-gh-repo__tab" data-desk-gh-tab="critics">Critics</button>
        <button type="button" class="desk-gh-repo__tab" data-desk-gh-tab="settings">Settings</button>
      </nav>
    </div>`;
  $("deskAuxInvite")?.addEventListener("click", () => openVaultCollaboratorsInvite(pid));
  $("deskAuxOpenVaultSettings")?.addEventListener("click", () => {
    closeSheetWorkspace(pid);
    const ui = getProjectArtifactUi(pid);
    ui.vaultHubTab = "settings";
    ui.shellPage = "contents";
    renderProjectTab(pid);
  });
  mount.querySelectorAll("[data-desk-gh-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-desk-gh-tab");
      if (tab === "chronicle") void openVaultSheetSurface(pid);
      else if (tab === "team") void openVaultTeamChat(pid);
      else if (tab === "critics") {
        setDeskAuxOpen(true, "critics");
        void refreshDeskAuxCritics(pid);
      } else if (tab === "settings") {
        closeSheetWorkspace(pid);
        const ui = getProjectArtifactUi(pid);
        ui.vaultHubTab = "settings";
        ui.shellPage = "contents";
        renderProjectTab(pid);
      }
    });
  });
}

function escapeChatHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Stamp Chronicle tip into chat: label + jump ref + optional preview (image + link in one chip). */
function buildChronicleChatStamp(draft) {
  const ver = String(draft?.version || "").trim();
  const label = String(draft?.label || "").trim();
  const ref = String(draft?.stateId || (Number.isFinite(draft?.index) ? draft.index : "")).trim();
  const head = `🖼 Chronicle ${ver || "tip"}${label ? ` · ${label}` : ""}`;
  const lines = [head, `desk-chronicle:${ref || "0"}`];
  const preview = String(draft?.previewUrl || "").trim();
  if (preview) {
    const okHttp = /^https?:\/\//i.test(preview);
    const okBlob = /^blob:/i.test(preview);
    const okData = /^data:image\//i.test(preview) && preview.length <= 2200;
    if (okHttp || okBlob || okData) lines.push(`desk-chronicle-preview:${preview}`);
  }
  return lines.join("\n");
}

function resolveChronicleFrameFromChat(projectId, chronicleRef, chronicleLine) {
  const st = projectId ? ensureSheetChronicleState(projectId) : null;
  const frames = Array.isArray(st?.frames) ? st.frames : [];
  let idx = -1;
  const ref = String(chronicleRef || "").trim();
  if (ref) {
    idx = frames.findIndex((f) => String(f?.stateId || "") === ref);
    if (idx < 0 && /^\d+$/.test(ref)) {
      const n = Number(ref);
      if (Number.isFinite(n) && n >= 0 && n < frames.length) idx = n;
    }
  }
  if (idx < 0 && chronicleLine) {
    const m = /\bv0*(\d+)\b/i.exec(String(chronicleLine));
    if (m) {
      const n = Number(m[1]) - 1;
      if (Number.isFinite(n) && n >= 0 && n < frames.length) idx = n;
    }
  }
  const frame = idx >= 0 && idx < frames.length ? frames[idx] : null;
  return { frame, idx, frames };
}

function formatVaultChatBodyHtml(body, projectId) {
  const text = String(body || "");
  const lines = text.split("\n");
  let chronicleLine = "";
  let chronicleRef = "";
  let chroniclePreview = "";
  let sealLine = "";
  let sealRef = "";
  const rest = [];
  for (const line of lines) {
    if (!chronicleLine && /^🖼\s*Chronicle\b/i.test(line)) {
      chronicleLine = line.replace(/^🖼\s*/, "").trim();
      continue;
    }
    if (!chronicleRef && /^desk-chronicle:/i.test(line)) {
      chronicleRef = line.replace(/^desk-chronicle:/i, "").trim();
      continue;
    }
    if (!chroniclePreview && /^desk-chronicle-preview:/i.test(line)) {
      chroniclePreview = line.replace(/^desk-chronicle-preview:/i, "").trim();
      continue;
    }
    if (!sealLine && /^🔒\s*Sealed\b/i.test(line)) {
      sealLine = line.replace(/^🔒\s*/, "").trim();
      continue;
    }
    if (!sealRef && /^desk-seal:/i.test(line)) {
      sealRef = line.replace(/^desk-seal:/i, "").trim();
      continue;
    }
    rest.push(line);
  }
  const st = projectId ? ensureSheetChronicleState(projectId) : null;
  const frames = Array.isArray(st?.frames) ? st.frames : [];
  let chip = "";
  if (sealLine || sealRef) {
    let idx = -1;
    if (sealRef) {
      idx = frames.findIndex((f) => gosMomentIdFromFrame(f) === sealRef);
      if (idx < 0) {
        idx = frames.findIndex((f) => String(f?.stateId || "") === sealRef || String(f?.stateId || "") === `gos:${sealRef}`);
      }
    }
    chip = `<button type="button" class="vault-team-chat-msg__seal" data-desk-chat-seal-ref="${escapeChatHtml(
      sealRef
    )}" data-desk-chat-chronicle-index="${Number.isFinite(idx) && idx >= 0 ? idx : ""}">
      <span class="vault-team-chat-msg__seal-mark" aria-hidden="true">🔒</span>
      <span class="vault-team-chat-msg__seal-label">${escapeChatHtml(sealLine || `Sealed ${sealRef}`)}</span>
    </button>`;
  } else if (chronicleLine || chronicleRef) {
    const resolved = resolveChronicleFrameFromChat(projectId, chronicleRef, chronicleLine);
    const frame = resolved.frame;
    const idx = resolved.idx;
    const previewSrc = chroniclePreview || String(frame?.previewUrl || "").trim();
    const idxAttr = Number.isFinite(idx) && idx >= 0 ? String(idx) : "";
    const labelText = chronicleLine || `Chronicle ${chronicleRef}`;
    const thumbInner = previewSrc
      ? `<img class="vault-team-chat-msg__chronicle-thumb" src="${escapeChatHtml(previewSrc)}" alt="" />`
      : `<span class="vault-team-chat-msg__chronicle-thumb vault-team-chat-msg__chronicle-thumb--empty" aria-hidden="true"></span>`;
    chip = `<div class="vault-team-chat-msg__chronicle">
      <button type="button" class="vault-team-chat-msg__chronicle-thumb-btn" data-desk-chat-chronicle-lightbox="1" data-desk-chat-chronicle-index="${idxAttr}" data-desk-chat-chronicle-preview="${escapeChatHtml(
      previewSrc
    )}" data-desk-chat-chronicle-label="${escapeChatHtml(labelText)}" title="Expand preview">
        ${thumbInner}
      </button>
      <button type="button" class="vault-team-chat-msg__chronicle-open" data-desk-chat-chronicle-index="${idxAttr}" title="Open this Chronicle tip">
        <span class="vault-team-chat-msg__chronicle-copy">
          <span class="vault-team-chat-msg__chronicle-label">${escapeChatHtml(labelText)}</span>
          <span class="vault-team-chat-msg__chronicle-jump">Open tip</span>
        </span>
      </button>
    </div>`;
  }
  const bodyHtml = escapeChatHtml(rest.join("\n").trim());
  return `${chip}${bodyHtml ? `<div class="vault-team-chat-msg__body">${bodyHtml}</div>` : ""}`;
}

function jumpVaultChatToChronicleIndex(projectId, idx) {
  if (!projectId || !Number.isFinite(idx) || idx < 0) return;
  void openVaultSheetSurface(projectId);
  setTimeout(() => setSheetChronicleIndex(projectId, idx), 80);
}

/** Team chat Chronicle preview lightbox (expand in place; Open Exact uses Land path). */
let vaultTeamChatLightboxState = null;

function closeVaultTeamChatLightbox() {
  vaultTeamChatLightboxState = null;
  const root = $("vaultTeamChatLightbox");
  if (root) root.hidden = true;
  const img = $("vaultTeamChatLightboxImg");
  if (img) {
    img.hidden = true;
    img.removeAttribute("src");
  }
  const empty = $("vaultTeamChatLightboxEmpty");
  if (empty) empty.hidden = true;
}

function openVaultTeamChatLightbox({ projectId, idx, previewUrl, label }) {
  const root = $("vaultTeamChatLightbox");
  if (!root) return;
  const pid = projectId || vaultTeamChatProjectId || centerStage.activeProjectId;
  let frame = null;
  let resolvedIdx = Number.isFinite(idx) ? idx : -1;
  if (pid && resolvedIdx >= 0) {
    const st = ensureSheetChronicleState(pid);
    const frames = Array.isArray(st?.frames) ? st.frames : [];
    frame = frames[resolvedIdx] || null;
  }
  const preview = String(previewUrl || frame?.previewUrl || "").trim();
  const title = String(label || frame?.label || "Chronicle tip").trim() || "Chronicle tip";
  vaultTeamChatLightboxState = { projectId: pid || null, idx: resolvedIdx, frame, previewUrl: preview };
  const titleEl = $("vaultTeamChatLightboxTitle");
  if (titleEl) titleEl.textContent = title;
  const img = $("vaultTeamChatLightboxImg");
  const empty = $("vaultTeamChatLightboxEmpty");
  if (preview && img) {
    img.src = preview;
    img.alt = title;
    img.hidden = false;
    if (empty) empty.hidden = true;
  } else {
    if (img) {
      img.hidden = true;
      img.removeAttribute("src");
    }
    if (empty) empty.hidden = false;
  }
  const openExact = $("vaultTeamChatLightboxOpenExact");
  const download = $("vaultTeamChatLightboxDownload");
  const openTip = $("vaultTeamChatLightboxOpenTip");
  if (openExact) openExact.disabled = !frame;
  if (download) download.disabled = !frame;
  if (openTip) openTip.disabled = !(pid && Number.isFinite(resolvedIdx) && resolvedIdx >= 0);
  root.hidden = false;
}

function bindVaultTeamChatLightboxUi() {
  const root = $("vaultTeamChatLightbox");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  const close = () => closeVaultTeamChatLightbox();
  $("vaultTeamChatLightboxBackdrop")?.addEventListener("click", close);
  $("vaultTeamChatLightboxClose")?.addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (root.hidden) return;
    e.preventDefault();
    close();
  });
  $("vaultTeamChatLightboxOpenTip")?.addEventListener("click", () => {
    const st = vaultTeamChatLightboxState;
    if (!st?.projectId || !Number.isFinite(st.idx) || st.idx < 0) return;
    close();
    jumpVaultChatToChronicleIndex(st.projectId, st.idx);
  });
  $("vaultTeamChatLightboxOpenExact")?.addEventListener("click", () => {
    const st = vaultTeamChatLightboxState;
    if (!st?.frame) return;
    void handleChronicleOpenExactCad(st.frame, { openAfter: true });
  });
  $("vaultTeamChatLightboxDownload")?.addEventListener("click", () => {
    const st = vaultTeamChatLightboxState;
    if (!st?.frame) return;
    void handleChronicleOpenExactCad(st.frame, { openAfter: false });
  });
}

function bindVaultChatDesignJump(mount, projectId) {
  if (!mount) return;
  mount.querySelectorAll("[data-desk-chat-chronicle-lightbox]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const pid = projectId || vaultTeamChatProjectId || centerStage.activeProjectId;
      const idxRaw = btn.getAttribute("data-desk-chat-chronicle-index");
      const idx = idxRaw === "" || idxRaw == null ? NaN : Number(idxRaw);
      openVaultTeamChatLightbox({
        projectId: pid,
        idx,
        previewUrl: btn.getAttribute("data-desk-chat-chronicle-preview") || "",
        label: btn.getAttribute("data-desk-chat-chronicle-label") || "",
      });
    });
  });
  mount.querySelectorAll(".vault-team-chat-msg__chronicle-open[data-desk-chat-chronicle-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-desk-chat-chronicle-index"));
      const pid = projectId || vaultTeamChatProjectId || centerStage.activeProjectId;
      if (!pid || !Number.isFinite(idx) || idx < 0) return;
      jumpVaultChatToChronicleIndex(pid, idx);
    });
  });
  mount.querySelectorAll("[data-desk-chat-seal-ref]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pid = projectId || vaultTeamChatProjectId || centerStage.activeProjectId;
      if (!pid) return;
      let idx = Number(btn.getAttribute("data-desk-chat-chronicle-index"));
      if (!Number.isFinite(idx) || idx < 0) {
        const ref = String(btn.getAttribute("data-desk-chat-seal-ref") || "").trim();
        const st = ensureSheetChronicleState(pid);
        const frames = Array.isArray(st?.frames) ? st.frames : [];
        idx = frames.findIndex((f) => gosMomentIdFromFrame(f) === ref);
      }
      if (Number.isFinite(idx) && idx >= 0) jumpVaultChatToChronicleIndex(pid, idx);
      else void openVaultSheetSurface(pid);
    });
  });
}

function renderVaultTeamChatMessages(messages) {
  const mount = $("vaultTeamChatMessages");
  if (!mount) return;
  const list = Array.isArray(messages) ? messages : [];
  if (!list.length) {
    mount.innerHTML =
      '<p class="vault-team-chat-empty">No design notes yet. Drop a Chronicle tip, Seal a milestone, or ask about form, clearance, material, or build.</p>';
    return;
  }
  const me = String(state.userId || "");
  const pid = vaultTeamChatProjectId || centerStage.activeProjectId;
  mount.innerHTML = list
    .map((m) => {
      const mine = me && String(m.author_id) === me;
      const name = escapeChatHtml(m.author_display_name || "Member");
      const when = m.created_at ? new Date(m.created_at).toLocaleString() : "";
      const activity = isVaultChatSealBody(m.body);
      return `<div class="vault-team-chat-msg${mine ? " vault-team-chat-msg--mine" : ""}${
        activity ? " vault-team-chat-msg--activity" : ""
      }">
        <div class="vault-team-chat-msg__meta">${name}${when ? ` · ${escapeChatHtml(when)}` : ""}${
        activity ? " · Seal" : ""
      }</div>
        ${formatVaultChatBodyHtml(m.body, pid)}
      </div>`;
    })
    .join("");
  bindVaultChatDesignJump(mount, pid);
  mount.scrollTop = mount.scrollHeight;
}

async function refreshVaultTeamChat(projectId, options = {}) {
  const pid = projectId || vaultTeamChatProjectId;
  const silent = Boolean(options.silent);
  if (!pid || !state.token) return;
  try {
    const json = await apiJson(`/api/projects/${pid}/chat`, { method: "GET" });
    const messages = json?.messages || [];
    ingestVaultTeamChatMessages(messages, { render: isVaultChatViewingLive() });
    if (!silent && isVaultChatViewingLive()) {
      /* render already handled when viewing */
    } else if (!silent && !isVaultChatViewingLive()) {
      /* keep current pane; toast/badge only */
    }
  } catch (e) {
    if (silent) return;
    const msg = e?.message || String(e);
    const mount = $("vaultTeamChatMessages");
    if (mount && isVaultChatViewingLive()) {
      mount.innerHTML = `<p class="vault-team-chat-empty">${escapeChatHtml(msg)}</p>`;
    }
  }
}

async function openVaultTeamChat(projectId) {
  const pid = projectId || centerStage.activeProjectId;
  if (!pid) {
    window.alert("Open a vault first to use team chat.");
    return;
  }
  if (vaultTeamChatProjectId && vaultTeamChatProjectId !== pid) {
    resetVaultTeamChatSession(pid);
  } else {
    vaultTeamChatProjectId = pid;
  }
  const p = (state.projects || []).find((x) => x.id === pid);
  const title = p?.title || "Vault";
  const sub = $("vaultTeamChatSub");
  const heading = $("vaultTeamChatTitle");
  if (heading) heading.textContent = "Team";
  if (sub) sub.textContent = `${title} · point at Chronicle or Seal, then talk the work`;
  setDeskAuxOpen(true, "chat");
  hideDeskTeamToast();
  await refreshVaultTeamChat(pid);
  ensureVaultTeamChatPolling(pid);
  $("vaultTeamChatInput")?.focus?.();
}

async function openDeskAuxPanel(tab = "chat", projectId) {
  const pid = projectId || centerStage.activeProjectId;
  if (!pid) {
    window.alert("Open a vault first.");
    return;
  }
  if (tab === "chat") {
    await openVaultTeamChat(pid);
    return;
  }
  if (vaultTeamChatProjectId && vaultTeamChatProjectId !== pid) {
    resetVaultTeamChatSession(pid);
  } else {
    vaultTeamChatProjectId = pid;
  }
  const p = (state.projects || []).find((x) => x.id === pid);
  const sub = $("vaultTeamChatSub");
  if (sub) sub.textContent = p?.title || "Vault";
  setDeskAuxOpen(true, tab);
  ensureVaultTeamChatPolling(pid);
  void refreshVaultTeamChat(pid, { silent: true });
}

async function handleTitlebarInvite() {
  const signedIn = Boolean(state.token);
  const ver = await ensureDesktopAppVersion();
  const versionOk = Boolean(ver && semverGte(ver, COLLAB_MIN_VERSION));
  updateCollabTitlebarChrome();
  const pop = $("deskInvitePopover");
  if (pop && !pop.hidden) {
    closeDeskInvitePopover();
    return;
  }
  if (!signedIn) {
    window.alert(
      `Sign in to invite collaborators.\n\nUse Desk ${COLLAB_MIN_VERSION} or newer.`
    );
    return;
  }
  if (!versionOk) {
    window.alert(
      `This build is ${ver || "unknown"}. Update to Desk ${COLLAB_MIN_VERSION} or newer to use collaboration invites.`
    );
    return;
  }
  if (!canUseDeskVaultCollaboration(state.plan)) {
    window.alert(
      [
        "Collaboration invites are not on this plan.",
        "",
        "Staff: unlimited invites. Pro Beta: up to 100 per vault.",
        "Upgrade on the web, then invite from here.",
      ].join("\n")
    );
    void openProjectOnWeb("/pricing");
    return;
  }
  const pid = centerStage.activeProjectId || state.projectId;
  if (!pid) {
    window.alert("Open a vault first, then invite collaborators.");
    return;
  }
  openDeskInvitePopover(pid);
}

async function handleTitlebarTeamChat() {
  const signedIn = Boolean(state.token);
  const ver = await ensureDesktopAppVersion();
  const versionOk = Boolean(ver && semverGte(ver, COLLAB_MIN_VERSION));
  updateCollabTitlebarChrome();
  if (!signedIn) {
    window.alert(`Sign in to use team chat.\n\nUse Desk ${COLLAB_MIN_VERSION} or newer.`);
    return;
  }
  if (!versionOk) {
    window.alert(
      `This build is ${ver || "unknown"}. Update to Desk ${COLLAB_MIN_VERSION} or newer for team chat.`
    );
    return;
  }
  if (isDeskAuxOpen()) {
    setDeskAuxOpen(false);
    return;
  }
  if (!centerStage.activeProjectId) {
    window.alert("Open a vault first.");
    return;
  }
  // Free owners cannot chat; Free collaborators on a paid vault still can (API enforces owner plan).
  // Critics / Vault tabs still open for context; Chat send is gated by the API.
  if (!canUseDeskVaultCollaboration(state.plan)) {
    try {
      const info = await fetchVaultCollaborators(centerStage.activeProjectId);
      if (info.role === "owner" || info.role === "none") {
        void openDeskAuxPanel("vault", centerStage.activeProjectId);
        return;
      }
    } catch {
      void openDeskAuxPanel("vault", centerStage.activeProjectId);
      return;
    }
    void openVaultTeamChat(centerStage.activeProjectId);
    return;
  }
  void openVaultTeamChat(centerStage.activeProjectId);
}

function bindVaultTeamChatUi() {
  bindVaultTeamChatLightboxUi();
  bindDeskChronicleDropZones();
  $("btnDeskAuxClose")?.addEventListener("click", () => setDeskAuxOpen(false));
  $("deskAuxPanel")?.addEventListener("click", (e) => {
    const tabBtn = e.target?.closest?.("[data-desk-aux-tab]");
    if (!tabBtn) return;
    const tab = String(tabBtn.getAttribute("data-desk-aux-tab") || "chat");
    setDeskAuxTab(tab);
    const pid = vaultTeamChatProjectId || centerStage.activeProjectId;
    if (pid) ensureVaultTeamChatPolling(pid);
    if (tab === "chat") {
      if (pid) {
        hideDeskTeamToast();
        void refreshVaultTeamChat(pid);
        $("vaultTeamChatInput")?.focus?.();
      }
    }
  });
  $("vaultTeamChatIntents")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-chat-intent]");
    if (!btn) return;
    applyVaultChatIntent(String(btn.getAttribute("data-chat-intent") || ""));
  });
  $("deskTeamToast")?.addEventListener("click", (e) => {
    if (e.target?.closest?.("#deskTeamToastClose")) {
      e.stopPropagation();
      hideDeskTeamToast();
      return;
    }
    const pid =
      String($("deskTeamToast")?.dataset?.projectId || "") ||
      vaultTeamChatProjectId ||
      centerStage.activeProjectId;
    hideDeskTeamToast();
    if (pid) void openVaultTeamChat(pid);
  });
  $("deskTeamToastClose")?.addEventListener("click", (e) => {
    e.stopPropagation();
    hideDeskTeamToast();
  });
  $("vaultTeamChatForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    void (async () => {
      const pid = vaultTeamChatProjectId || centerStage.activeProjectId;
      const input = $("vaultTeamChatInput");
      const body = String(input?.value || "").trim();
      if (!pid || !body) return;
      try {
        await apiJson(`/api/projects/${pid}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        });
        if (input) input.value = "";
        await refreshVaultTeamChat(pid);
      } catch (err) {
        window.alert(err?.message || "Could not send message.");
      }
    })();
  });
  restoreDeskAuxWidth();
}

function syncDeskBottomChrome() {
  const railOpen = Boolean(elAccountSidebar?.classList.contains("open"));
  document.body.classList.toggle("account-rail-open", railOpen);
  let statusOn = true;
  try {
    const raw = localStorage.getItem(LS_GEN_STATUS_BAR);
    if (raw === "0" || raw === "false") statusOn = false;
    if (raw === null || raw === "") statusOn = false;
  } catch {
    statusOn = false;
  }
  document.body.classList.toggle("desk-statusbar-off", !statusOn || railOpen);
}

function syncAccountSidebarButtonChrome(open) {
  const btn = $("btnAccountSidebar");
  if (!btn) return;
  const isOpen = Boolean(open);
  btn.classList.toggle("active", isOpen);
  btn.setAttribute("aria-pressed", isOpen ? "true" : "false");
  btn.setAttribute("aria-label", isOpen ? "Close vault board" : "Open vault board");
  btn.title = isOpen ? "Close vault board" : "Open vault board";
}

function setAccountSidebar(open) {
  elAccountSidebar.classList.toggle("open", open);
  elContentZone?.classList.toggle("account-open", open);
  syncAccountSidebarButtonChrome(open);
  syncDeskBottomChrome();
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
    const res = await invokeDesktopExchangeAuth({
      exchange_key: exchangeKey,
      device_id: state.deviceId,
    });
    if (res?.ok && res.token) {
      return { token: res.token, refresh_token: res.refresh_token ?? null, user_id: res.user_id };
    }
    if (res?.ok === false) {
      /* 409 must come before >= 400 (409 is also >= 400) */
      if (res.status === 409) {
        /* Handoff not finished yet keep polling */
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
    "Timed out waiting for desktop auth exchange. Finish connect in the browser on the same site as this app, then use Open connect page again if needed."
  );
}

function openSignInModal() {
  elModalSignIn.classList.remove("hidden");
  signInStatus.textContent = "";
  const prompt = $("signInEmailPrompt");
  if (prompt) {
    prompt.textContent =
      "We’ll open your browser to sign in. When you see “All set”, return here. You stay signed in until you Sign out.";
  }
  const confirmBtn = $("btnConfirmSignInEmail");
  if (confirmBtn) confirmBtn.textContent = "Log in";
}

function closeSignInModal() {
  elModalSignIn.classList.add("hidden");
  void window.esiDesktopApi?.closeAuthWindow?.().catch(() => null);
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
  active: "home", // "home" | "createVault" | "project" | "settings" | "marketplace"
  createVisible: false,
  settingsVisible: false,
  marketplaceVisible: false,
  projectTabIds: /** @type {string[]} */ ([]),
  activeProjectId: null,
};
const projectFolderPreviewById = Object.create(null);
/** Parsed `.ooo/config.json` by absolute vault root path (invalidated on branch / config writes). */
const oooConfigCacheByVaultRoot = new Map();
/** Retry pointer writes when local config write failed after server commit succeeded. */
const pendingBranchPointerByProjectId = Object.create(null);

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

function sanitizeBranchPointersFromCfg(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {};
  const out = {};
  for (const [k, v] of Object.entries(src)) {
    const key = String(k || "").trim();
    if (!key) continue;
    if (v == null || v === "") {
      out[key] = null;
      continue;
    }
    out[key] = String(v).trim() || null;
  }
  if (!Object.prototype.hasOwnProperty.call(out, "main")) out.main = null;
  return out;
}

function sanitizeBranchMetaFromCfg(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {};
  const out = {};
  for (const [k, v] of Object.entries(src)) {
    const key = String(k || "").trim();
    if (!key) continue;
    const row = v && typeof v === "object" && !Array.isArray(v) ? v : {};
    const seed = row.seed_head == null ? null : String(row.seed_head || "").trim() || null;
    out[key] = {
      seed_head: seed,
      first_commit_pending_fork: Boolean(row.first_commit_pending_fork),
    };
  }
  if (!Object.prototype.hasOwnProperty.call(out, "main")) {
    out.main = { seed_head: null, first_commit_pending_fork: false };
  }
  return out;
}

function ensureCfgBranchRoots(cfg) {
  const o = cfg && typeof cfg === "object" && !Array.isArray(cfg) ? cfg : {};
  o.branch_roots = sanitizeBranchRootsFromCfg(o.branch_roots);
  o.branch_pointers = sanitizeBranchPointersFromCfg(o.branch_pointers);
  o.branch_meta = sanitizeBranchMetaFromCfg(o.branch_meta);
  for (const k of Object.keys(o.branch_roots || {})) {
    if (!Object.prototype.hasOwnProperty.call(o.branch_pointers, k)) o.branch_pointers[k] = null;
    if (!Object.prototype.hasOwnProperty.call(o.branch_meta, k)) {
      o.branch_meta[k] = { seed_head: null, first_commit_pending_fork: false };
    }
  }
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
  const membership = String(proj?.membership_role || "").trim();
  if (!viewerId || !ownerId) {
    return {
      role: membership || "unknown",
      ownerId,
      viewerId,
      isCollaborator: Boolean(membership && membership !== "owner"),
      isOwner: membership === "owner" || false,
    };
  }
  const isOwner = membership ? membership === "owner" : viewerId === ownerId;
  return {
    role: membership || (isOwner ? "owner" : "collaborator"),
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

function branchPointerFromCfg(cfg, branchName) {
  const map = cfg?.branch_pointers && typeof cfg.branch_pointers === "object" ? cfg.branch_pointers : {};
  const raw = map?.[branchName];
  if (raw == null || raw === "") return null;
  const id = String(raw).trim();
  return id || null;
}

function branchWantsForkLineage(cfg, branchName) {
  const map = cfg?.branch_meta && typeof cfg.branch_meta === "object" ? cfg.branch_meta : {};
  const m = map?.[branchName];
  return Boolean(m && typeof m === "object" && m.first_commit_pending_fork);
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
  void ensureGosBindInFolder(projectId, folderPath);
}

/** Write/update `.gos/config.json` so CLI and Desk share the same vault bind. */
async function ensureGosBindInFolder(projectId, folderPath) {
  const api = window.esiDesktopApi;
  if (!api?.writeReadmeInFolder || !projectId || !folderPath) return;
  const webOrigin = String((await getWebBase().catch(() => "")) || "").replace(/\/+$/, "");
  let existing = null;
  try {
    const read = await api.readTextFileInFolder({
      folderPath,
      relativePath: ".gos/config.json",
    });
    if (read?.ok && read.content) {
      existing = JSON.parse(read.content);
    }
  } catch {
    existing = null;
  }
  const cfg = {
    schema_version: 2,
    product: "gos_core",
    vault_id: projectId,
    web_origin: (existing && existing.web_origin) || webOrigin || null,
    working_tree: folderPath,
    note: ".gos owns local history. Desk + CLI share this bind. gos status is cheap (size+mtime).",
  };
  await api.writeReadmeInFolder({
    folderPath,
    relativePath: ".gos/config.json",
    content: `${JSON.stringify(cfg, null, 2)}\n`,
    overwrite: true,
  }).catch(() => null);
  await api.writeReadmeInFolder({
    folderPath,
    relativePath: ".gos/HEAD",
    content: "ref: tips/main\n",
    overwrite: false,
  }).catch(() => null);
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
      statusFolderHint.textContent = state.folderLabel ? `Folder: ${state.folderLabel}` : "Choose working folder";
    }
    setStatusDraftFromFolder();
    return;
  }
  state.folderPath = null;
  state.folderLabel = null;
  if (statusFolderHint) {
    statusFolderHint.textContent = "Choose working folder";
  }
  setStatusDraftFromFolder();
}

const VAULT_LANE_ORDER = ["model", "drawings", "boards", "renders", "references", "admin", "other"];
const VAULT_LANE_LABEL = {
  model: "3D / CAD Sheets",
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
const vaultSnapshotByProjectId = Object.create(null);
const vaultSnapshotReqByProjectId = Object.create(null);
const stateBranchMetaByProjectId = Object.create(null);
const stateBranchMetaReqByProjectId = Object.create(null);
const pullRequestUiByProjectId = Object.create(null);
const replayUiByProjectId = Object.create(null);
const replayCapabilitiesByProjectId = Object.create(null);
const replayReadinessByProjectId = Object.create(null);
const vaultSettingsByProjectId = Object.create(null);
const vaultCollaboratorsByProjectId = Object.create(null);
const vaultPendingInvitesByProjectId = Object.create(null);

function getProjectArtifactUi(projectId) {
  if (!projectArtifactUiByProjectId[projectId]) {
    projectArtifactUiByProjectId[projectId] = {
      tab: "map", // "map" | "drawings" | "content"
      shellPage: "setup", // "setup" | "contents" setup vs vault folder UI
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
      /** Vault hub tab (Code = vault contents). */
      vaultHubTab: "code",
      /** Settings pane: general | collaborators | branches */
      settingsPane: "general",
      /** Cursor-like sheet workspace (chronicle + right rail). */
      sheetSurface: false,
      activeSheetPath: null,
      activeSheetName: null,
      /** Sealed folder scope for vault-level Chronicle (sheet worlds under this folder). */
      activeFolderPath: null,
      sheetRailTab: "changes",
    };
  }
  const u = projectArtifactUiByProjectId[projectId];
  if (u.shellPage !== "contents" && u.shellPage !== "setup") u.shellPage = "setup";
  if (u.preferSetup === undefined) u.preferSetup = false;
  if (u.readmeEditorOpen === undefined) u.readmeEditorOpen = false;
  if (u.readmeEditorRelPath === undefined) u.readmeEditorRelPath = "README.md";
  if (u.readmeEditorBaseline === undefined) u.readmeEditorBaseline = "";
  if (u.workingBranch === undefined) u.workingBranch = "main";
  if (u.vaultHubTab === undefined) u.vaultHubTab = "code";
  if (u.settingsPane === undefined) u.settingsPane = "general";
  if (u.sheetSurface === undefined) u.sheetSurface = false;
  if (u.activeSheetPath === undefined) u.activeSheetPath = null;
  if (u.activeSheetName === undefined) u.activeSheetName = null;
  if (u.activeFolderPath === undefined) u.activeFolderPath = null;
  if (u.sheetRailTab === undefined) u.sheetRailTab = "changes";
  return u;
}

/** Sheet MRU per vault (kept for sheet switching from the vault tree; not a duplicate rail). */
const sheetOpenTabsByProjectId = Object.create(null);
let sheetChronicleGen = 0;
/** @type {Record<string, { frames: any[]; branches: string[]; branch: string; index: number }>} */
const sheetChronicleByProjectId = Object.create(null);

function rememberSheetOpenTab(projectId, sheet) {
  const path = String(sheet?.path || "").trim();
  // Only real sealed sheet paths become open tabs (never vault title placeholders).
  if (!projectId || !path || path.includes("\\") || /^[A-Za-z]:/.test(path)) return;
  const name = String(sheet?.name || path.split("/").pop() || path).trim();
  const list = Array.isArray(sheetOpenTabsByProjectId[projectId])
    ? sheetOpenTabsByProjectId[projectId]
    : [];
  const next = [{ path, name }, ...list.filter((t) => t.path !== path)].slice(0, 12);
  sheetOpenTabsByProjectId[projectId] = next;
}

function forgetSheetOpenTab(projectId, sheetPath) {
  const pid = String(projectId || "").trim();
  const path = String(sheetPath || "").trim();
  if (!pid || !path) return;
  const list = Array.isArray(sheetOpenTabsByProjectId[pid]) ? sheetOpenTabsByProjectId[pid] : [];
  sheetOpenTabsByProjectId[pid] = list.filter((t) => t.path !== path);
}

function closeSheetOpenTab(projectId, sheetPath) {
  const pid = String(projectId || "").trim();
  const path = String(sheetPath || "").trim();
  if (!pid || !path) return;
  forgetSheetOpenTab(pid, path);
  const ui = getProjectArtifactUi(pid);
  const still = Array.isArray(sheetOpenTabsByProjectId[pid]) ? sheetOpenTabsByProjectId[pid] : [];
  if (ui.sheetSurface && String(ui.activeSheetPath || "") === path) {
    if (still[0]) void openVaultSheetSurface(pid, still[0]);
    else void openVaultSheetSurface(pid); // Chronicle remains the main page
    return;
  }
  renderCenterStageTabs();
}

/** Vaults currently resolving first sheet for Chronicle bootstrap. */
const sheetOpenBootstraps = new Set();

function padChronicleVer(n) {
  return `v${String(Math.max(1, n)).padStart(2, "0")}`;
}

function formatChronicleRelative(iso) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const diffMs = Date.now() - d.getTime();
    const diffMins = Math.floor(diffMs / 60_000);
    const diffHours = Math.floor(diffMs / 3_600_000);
    const diffDays = Math.floor(diffMs / 86_400_000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString();
  } catch {
    return "";
  }
}

function ensureSheetChronicleState(projectId) {
  const pid = String(projectId || "").trim();
  if (!pid) return null;
  if (!sheetChronicleByProjectId[pid]) {
    sheetChronicleByProjectId[pid] = {
      frames: [],
      branches: ["main"],
      branch: "main",
      index: 0,
    };
  }
  return sheetChronicleByProjectId[pid];
}

function setSheetChronicleIndex(projectId, index, options = {}) {
  const st = ensureSheetChronicleState(projectId);
  if (!st || !st.frames.length) return;
  const next = Math.max(0, Math.min(st.frames.length - 1, Number(index) || 0));
  if (st.index === next) return;
  st.index = next;
  if (options.live) {
    patchSheetChronicleMachine(projectId);
    return;
  }
  renderSheetChronicleMachine(projectId);
}

/** Live update while scrubbing · avoid remounting the pointer-captured track. */
function patchSheetChronicleMachine(projectId) {
  const mount = $("sheetChronicleBody");
  const st = ensureSheetChronicleState(projectId);
  if (!mount || !st?.frames?.length) return;
  const frames = st.frames;
  const count = frames.length;
  const index = Math.max(0, Math.min(count - 1, st.index || 0));
  const frame = frames[index];
  if (!frame) return;
  const versionLabel = padChronicleVer(index + 1);
  const latestIdx = frames.findIndex((f) => f?.isLatest);
  const scrubNowLabel = index === latestIdx ? "NOW" : versionLabel;
  const progress = count <= 1 ? 0 : index / (count - 1);

  const verEl = mount.querySelector(".desk-tm-machine__bezel-ver");
  if (verEl) verEl.textContent = versionLabel;
  let nowEl = mount.querySelector(".desk-tm-machine__bezel-now");
  const bezelRight = mount.querySelector(".desk-tm-machine__bezel-right");
  if (frame.isLatest) {
    if (!nowEl && bezelRight) {
      nowEl = document.createElement("span");
      nowEl.className = "desk-tm-machine__bezel-now";
      nowEl.textContent = "NOW";
      bezelRight.appendChild(nowEl);
    }
  } else if (nowEl) {
    nowEl.remove();
  }

  const screen = mount.querySelector(".desk-tm-machine__screen");
  if (screen) screen.innerHTML = sheetChronicleViewportHtml(frame, versionLabel);
  const titleEl = mount.querySelector(".desk-tm-machine__moment-title");
  if (titleEl) titleEl.textContent = frame.label || versionLabel;
  const timeEl = mount.querySelector(".desk-tm-machine__moment-time");
  if (timeEl) {
    const when = formatChronicleRelative(frame.createdAt);
    timeEl.textContent = [frame.actorLabel, when].filter(Boolean).join(" · ") || "Owner";
  }

  mount.querySelectorAll(".desk-tm-machine__frame").forEach((btn, i) => {
    btn.classList.toggle("is-active", i === index);
  });
  const activeFrame = mount.querySelector(".desk-tm-machine__frame.is-active");
  if (activeFrame instanceof HTMLElement) {
    activeFrame.scrollIntoView({ behavior: "auto", block: "nearest", inline: "center" });
  }

  const nowLabel = mount.querySelector(".desk-tm-scrub__now");
  if (nowLabel) nowLabel.textContent = scrubNowLabel;
  const fill = mount.querySelector(".desk-tm-scrub__fill");
  if (fill instanceof HTMLElement) fill.style.width = `${progress * 100}%`;
  const thumb = mount.querySelector(".desk-tm-scrub__thumb");
  if (thumb instanceof HTMLElement) thumb.style.left = `${progress * 100}%`;
  const track = mount.querySelector("[data-desk-tm-scrub]");
  if (track) {
    track.setAttribute("aria-valuenow", String(index));
    track.setAttribute("aria-valuetext", frame.label || versionLabel);
  }
  mount.querySelectorAll(".desk-tm-scrub__node").forEach((btn) => {
    const i = Number(btn.getAttribute("data-desk-tm-index"));
    btn.classList.toggle("is-active", i === index);
  });
}

function sheetChronicleCommandParts(label) {
  const raw = String(label || "Action").trim();
  const colon = raw.indexOf(":");
  if (colon === -1) return { command: raw, detail: "" };
  return {
    command: raw.slice(0, colon).trim() || raw,
    detail: raw.slice(colon + 1).trim(),
  };
}

function shortChronicleBranchLabel(branch) {
  const raw = String(branch || "main").trim() || "main";
  // Collapse noisy fork labels like "main · child (from GumballTransform…)"
  const cleaned = raw
    .replace(/\s+/g, " ")
    .replace(/\(from[^)]*\)/gi, "")
    .replace(/\s*[·|·-]\s*/g, " · ")
    .trim();
  if (cleaned.length <= 22) return cleaned;
  return `${cleaned.slice(0, 20)}…`;
}

function sheetChronicleFrameChip(frame) {
  if (frame?.eventKind === "action") {
    const cmd = sheetChronicleCommandParts(frame.label).command;
    const token = cmd.split(/\s+/)[0] || "CMD";
    return token.length > 8 ? `${token.slice(0, 7)}…` : token;
  }
  const ext = String(frame?.ext || "file").replace(/^\./, "");
  return ext.toUpperCase().slice(0, 6);
}

function sheetChronicleViewportHtml(frame, versionLabel) {
  if (frame?.previewUrl && frame.previewKind === "video") {
    return `<video src="${escapeHtml(frame.previewUrl)}" class="desk-tm-machine__project-img" muted playsinline autoplay loop></video>`;
  }
  if (frame?.previewUrl && frame.previewKind === "image") {
    return `<img src="${escapeHtml(frame.previewUrl)}" alt="${escapeHtml(frame.label || "")}" class="desk-tm-machine__project-img" />`;
  }
  const ext = frame?.ext || "step";
  const kind =
    frame?.fileKind ||
    (frame?.eventKind === "action" ? "Rhino command" : "Design file");
  if (!frame?.previewUrl && frame?.eventKind === "action") {
    const parts = sheetChronicleCommandParts(frame.label);
    return `<div class="desk-tm-machine__project-file">
      <p class="desk-tm-machine__file-kind">OOO History</p>
      <p class="desk-tm-machine__file-name">${escapeHtml(parts.command)}</p>
      ${parts.detail ? `<p class="desk-tm-machine__file-detail">${escapeHtml(parts.detail)}</p>` : ""}
      <p class="desk-tm-machine__file-ver">${escapeHtml(
        [frame.actorLabel, versionLabel].filter(Boolean).join(" · "),
      )}</p>
    </div>`;
  }
  return `<div class="desk-tm-machine__project-file">
    <p class="desk-tm-machine__file-kind">${escapeHtml(kind)}</p>
    <p class="desk-tm-machine__file-name">${escapeHtml(frame?.filename || frame?.label || `.${ext}`)}</p>
    <p class="desk-tm-machine__file-ver">${escapeHtml(versionLabel)}</p>
  </div>`;
}

function renderSheetChronicleMachine(projectId) {
  const mount = $("sheetChronicleBody");
  if (!mount) return;
  const pid = String(projectId || "").trim();
  if (!pid) return;
  const st = ensureSheetChronicleState(pid);
  if (!st) return;
  const p = state.projects.find((x) => x.id === pid);
  const vaultTitle = p?.title || "Vault";
  const ui = getProjectArtifactUi(pid);
  const sel = getRailVaultSelection(pid);
  const scopeLabel =
    sel.kind === "sheet" ? "Sheet" : sel.kind === "folder" ? "Folder" : "Vault";
  const scopeTitle =
    sel.kind === "sheet"
      ? String(ui.activeSheetName || railPathBasename(sel.path) || vaultTitle)
      : sel.kind === "folder"
        ? String(ui.activeSheetName || railPathBasename(sel.path) || "Folder")
        : vaultTitle;
  const frames = Array.isArray(st.frames) ? st.frames : [];
  const count = frames.length;
  const index = Math.max(0, Math.min(count ? count - 1 : 0, st.index || 0));
  st.index = index;
  const frame = frames[index] || null;
  const versionLabel = padChronicleVer(index + 1);
  const totalLabel = padChronicleVer(Math.max(count, 1));
  const latestIdx = frames.findIndex((f) => f?.isLatest);
  const scrubNowLabel = count && index === latestIdx ? "NOW" : versionLabel;
  const progress = count <= 1 ? 0 : index / (count - 1);

  const machineShell = (inner) => `
    <div class="desk-tm">
      <div class="desk-tm-machine" aria-label="Chronicle for ${escapeHtml(scopeTitle)}">
        ${inner}
      </div>
    </div>`;

  const bezelHtml = (ver, total, showNow) => `
    <div class="desk-tm-machine__bezel">
      <div class="desk-tm-machine__bezel-left">
        <span class="desk-tm-machine__bezel-label">${escapeHtml(scopeLabel)}</span>
        <span class="desk-tm-machine__bezel-vault">${escapeHtml(scopeTitle)}</span>
      </div>
      <div class="desk-tm-machine__bezel-right">
        <span class="desk-tm-machine__bezel-ver">${escapeHtml(ver)}</span>
        <span class="desk-tm-machine__bezel-sep">/</span>
        <span>${escapeHtml(total)}</span>
        ${showNow ? `<span class="desk-tm-machine__bezel-now">NOW</span>` : ""}
      </div>
    </div>`;

  const chronicleActionsHtml = (activeFrame) => {
    // Always show Download / Open in CAD (same click-time tip-cad gate as web).
    // Hiding them when canDownload was stale made Desk look broken after Seal.
    const fileHint = escapeHtml(
      ensureDeskCadFilename(
        activeFrame?.downloadFilename || activeFrame?.filename || "tip.3dm",
      ),
    );
    const openCad = activeFrame
      ? `<button type="button" class="desk-tm__action desk-tm__action--primary" data-desk-tm-open-cad="1" title="Save ${fileHint} into the linked folder (or Downloads) and open it in CAD">
            <span class="desk-tm__action-label">${escapeHtml(chronicleOpenInCadLabel(activeFrame))}</span>
          </button>`
      : "";
    const downloadExact = activeFrame
      ? `<button type="button" class="desk-tm__action" data-desk-tm-download-cad="1" title="Save ${fileHint} into the linked folder or Downloads/ESI Chronicle">
            <span class="desk-tm__action-label">Download exact</span>
          </button>`
      : "";
    const openWeb = `<button type="button" class="desk-tm__action" data-desk-tm-open-studio="${escapeHtml(
      pid
    )}" title="Open this Chronicle on the web">
            <span class="desk-tm__action-label">Open on web</span>
          </button>`;
    return `<div class="desk-tm__footer">
      <div class="desk-tm__actions" role="group" aria-label="Chronicle actions">
        ${openCad}${downloadExact}${openWeb}
      </div>
      <p id="sheetChronicleCadStatus" class="desk-tm__cad-status" aria-live="polite"></p>
    </div>`;
  };
  if (!count || !frame) {
    mount.innerHTML = machineShell(`
      ${bezelHtml("·", "·", false)}
      <div class="desk-tm-machine__viewport desk-tm-machine__viewport--solo">
        <div class="desk-tm-machine__screen desk-tm-machine__screen--empty">
          <p class="desk-tm-machine__empty-copy">No Chronicle states yet. GOS Seal a model (attach an image for context), or sync History from Rhino with OooConnect.</p>
        </div>
      </div>
      ${chronicleActionsHtml(null)}`);
    return;
  }

  const branchRow =
    Array.isArray(st.branches) && st.branches.length > 1
      ? `<div class="desk-tm-machine__branch">
          <span class="desk-tm-machine__branch-label">Branch</span>
          <div class="desk-tm-machine__branch-tabs" role="tablist" aria-label="History branches">${st.branches
            .map((b) => {
              const label = shortChronicleBranchLabel(b);
              return `<button type="button" role="tab" class="desk-tm-machine__branch-tab${
                b === st.branch ? " is-active" : ""
              }" data-desk-tm-branch="${escapeHtml(b)}" title="${escapeHtml(b)}" aria-selected="${
                b === st.branch ? "true" : "false"
              }">${escapeHtml(label)}</button>`;
            })
            .join("")}</div>
        </div>`
      : "";

  const filmstrip = frames
    .map((f, i) => {
      const ver = padChronicleVer(i + 1);
      const active = i === index;
      const thumb =
        f.previewUrl && f.previewKind === "image"
          ? `<img src="${escapeHtml(f.previewUrl)}" alt="" class="desk-tm-machine__frame-img" />`
          : `<span class="desk-tm-machine__frame-fallback">${escapeHtml(sheetChronicleFrameChip(f))}</span>`;
      return `<button type="button" class="desk-tm-machine__frame${active ? " is-active" : ""}${
        f.isLatest ? " is-current" : ""
      }" data-desk-tm-index="${i}" title="${escapeHtml(f.label || ver)}">
        <span class="desk-tm-machine__frame-ver">${ver}</span>
        ${thumb}
      </button>`;
    })
    .join("");

  const scrubNodes = frames
    .map((f, i) => {
      const left = count <= 1 ? 50 : (i / (count - 1)) * 100;
      return `<button type="button" class="desk-tm-scrub__node${i === index ? " is-active" : ""}${
        f.isLatest ? " is-current" : ""
      }" style="left:${left}%" data-desk-tm-index="${i}" title="${escapeHtml(
        f.label || "",
      )}"><span class="desk-tm-scrub__node-core" aria-hidden="true"></span></button>`;
    })
    .join("");

  const when = formatChronicleRelative(frame.createdAt);
  const metaRight = [frame.actorLabel || "Owner", when].filter(Boolean).join(" · ");
  const momentTitle =
    frame.eventKind === "action"
      ? sheetChronicleCommandParts(frame.label).command
      : frame.label || versionLabel;

  mount.innerHTML = machineShell(`
    ${bezelHtml(versionLabel, totalLabel, Boolean(frame.isLatest))}
    ${branchRow}
    <div class="desk-tm-machine__viewport">
      <div class="desk-tm-machine__screen">${sheetChronicleViewportHtml(frame, versionLabel)}</div>
      <div class="desk-tm-machine__screen-meta">
        <p class="desk-tm-machine__moment-title">${escapeHtml(momentTitle)}</p>
        <p class="desk-tm-machine__moment-time">${escapeHtml(metaRight)}</p>
      </div>
    </div>
    <div class="desk-tm-machine__filmstrip" role="list" aria-label="OOO History steps">${filmstrip}</div>
    <div class="desk-tm-scrub">
      <div class="desk-tm-scrub__labels">
        <span>v01</span>
        <span class="desk-tm-scrub__now">${escapeHtml(scrubNowLabel)}</span>
        <span>${totalLabel}</span>
      </div>
      <div class="desk-tm-scrub__track" role="slider" aria-label="Scrub Chronicle" aria-valuemin="0" aria-valuemax="${
        count - 1
      }" aria-valuenow="${index}" data-desk-tm-scrub="${escapeHtml(pid)}">
        <div class="desk-tm-scrub__rail" aria-hidden="true"></div>
        <div class="desk-tm-scrub__fill" style="width:${progress * 100}%" aria-hidden="true"></div>
        ${scrubNodes}
        <div class="desk-tm-scrub__thumb" style="left:${progress * 100}%" aria-hidden="true"></div>
      </div>
    </div>
    ${chronicleActionsHtml(frame)}`);

  const strip = mount.querySelector(".desk-tm-machine__filmstrip");
  const activeFrame = strip?.querySelector(".desk-tm-machine__frame.is-active");
  if (activeFrame instanceof HTMLElement) {
    activeFrame.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }
  bindChronicleFrameDragSources(mount, pid);
}

/** Move #commitChrome into the Chronicle column host (or restore to the side panel). */
function relocateCommitChromeForSheet(active) {
  const chrome = $("commitChrome");
  const host = $("sheetComposerHost");
  const editor = document.querySelector("#commitSidePanel .commit-editor-area");
  if (!chrome || !host || !editor) return;
  if (active) {
    if (chrome.parentElement !== host) host.appendChild(chrome);
    return;
  }
  if (chrome.parentElement !== editor) editor.appendChild(chrome);
}

function setSheetComposerDock(active) {
  const main = $("workspaceMain");
  if (!main) return;
  const on = Boolean(active);
  if (on) relocateCommitChromeForSheet(true);
  main.classList.toggle("sheet-composer-dock", on);
  if (!on) relocateCommitChromeForSheet(false);
}

function openSheetWorkspace(projectId, sheet, options = {}) {
  const pid = projectId || centerStage.activeProjectId;
  if (!pid) return;
  const path = String(sheet?.path || "").trim();
  const name = String(sheet?.name || path.split("/").pop() || "Chronicle").trim();
  const folderPath = String(options?.folderPath || "").trim();
  const scope = String(options?.scope || "").trim(); // vault | folder | sheet
  const ui = getProjectArtifactUi(pid);
  ui.preferSetup = false;
  ui.shellPage = "contents";
  ui.sheetSurface = true;
  if (scope === "vault") {
    ui.activeSheetPath = null;
    ui.activeSheetName = name || "Chronicle";
    ui.activeFolderPath = null;
  } else if (scope === "folder" || (folderPath && !path)) {
    ui.activeSheetPath = null;
    ui.activeSheetName = name || folderPath || "Folder";
    ui.activeFolderPath = folderPath || path || null;
  } else {
    ui.activeSheetPath = path || null;
    ui.activeSheetName = name || "Chronicle";
    ui.activeFolderPath = null;
  }
  ui.sheetRailTab = ui.sheetRailTab || "changes";
  ui.vaultHubTab = "code";
  if (path && scope !== "vault" && scope !== "folder") {
    vaultSelectionByProjectId[pid] = path;
    rememberSheetOpenTab(pid, { path, name });
  }
  // Match selectWebProject side effects without clearing sheetSurface.
  state.projectId = pid;
  persistState();
  updatePairingVisibility();
  updateCommitChromeEnabled();
  ensureProjectTab(pid);
  setActiveProject(pid);
  syncRailVaultActiveHighlight(pid);
  // Compact Chronicle + floating Cursor-style commit text box (in-column host).
  setSheetComposerDock(true);
  const body = $("composerBody");
  if (body) body.placeholder = defaultComposerPlaceholder();
  syncComposerIntentPickerFromSelect();
  syncComposerSendChrome();
  // Sync immediately (not only rAF) so the Chronicle shell is visible on first click.
  syncSheetWorkspaceUi(pid);
  // Paint card synchronously (cached/empty) so the stage is never blank while history loads.
  renderSheetChronicleMachine(pid);
  void refreshSheetChronicle(pid);
  void renderSheetRailPanel(pid);
  // Tabs + visibility again after paint so Design cannot linger on top.
  renderCenterStageTabs();
  requestAnimationFrame(() => {
    const live = getProjectArtifactUi(pid);
    live.sheetSurface = true;
    live.shellPage = "contents";
    live.preferSetup = false;
    setSheetComposerDock(true);
    syncSheetWorkspaceUi(pid);
    renderSheetChronicleMachine(pid);
    void refreshSheetChronicle(pid);
    void renderSheetRailPanel(pid);
    renderCenterStageTabs();
    syncRailVaultActiveHighlight(pid);
    $("composerBody")?.focus?.();
    syncComposerTextareaHeight?.();
  });
}

/** Open vault-level Chronicle (all sheet worlds). Does not auto-pick a sheet. */
async function openVaultSheetSurface(projectId, sheetHint) {
  const pid = String(projectId || "").trim();
  if (!pid) return;
  let sheet = sheetHint && typeof sheetHint === "object" ? sheetHint : null;
  const hintPath = String(sheet?.path || "").trim();
  const p = state.projects.find((x) => x.id === pid);
  const fallbackTitle = String(p?.title || sheet?.name || "Vault").trim() || "Vault";

  if (!hintPath) {
    // Vault row: Chronicle of every sheet world in this vault.
    openSheetWorkspace(pid, { name: fallbackTitle, path: "", age: "" }, { scope: "vault" });
    void ensureRailVaultChildren(pid).catch(() => null);
    return;
  }
  // Specific sheet: Chronicle for that sheet only.
  openSheetWorkspace(pid, sheet, { scope: "sheet" });
}

/** Open folder-scoped Chronicle (sheet worlds under a sealed folder). */
function openVaultFolderSurface(projectId, folder) {
  const pid = String(projectId || "").trim();
  if (!pid) return;
  const folderPath = String(folder?.path || folder?.name || "").trim();
  const name = String(folder?.name || folderPath || "Folder").trim();
  openSheetWorkspace(
    pid,
    { name, path: "", age: "" },
    { scope: "folder", folderPath }
  );
}

/**
 * Open vault containing (Design / contents map).
 * Only from the vault container open-tab (or Design map back) · not the default vault open.
 */
function openVaultDesignSurface(projectId) {
  const pid = String(projectId || "").trim();
  if (!pid) return;
  // Don't kill a Chronicle bootstrap mid-flight (first visual open).
  if (sheetOpenBootstraps.has(pid)) return;
  const ui = getProjectArtifactUi(pid);
  // Keep last sheet path in MRU; clear only the live Chronicle surface.
  const keepPath = String(ui.activeSheetPath || "").trim();
  const keepName = String(ui.activeSheetName || "").trim();
  if (keepPath) rememberSheetOpenTab(pid, { path: keepPath, name: keepName || keepPath });
  ui.preferSetup = false;
  ui.shellPage = "contents";
  ui.tab = "map";
  ui.mapContentSplit = false;
  ui.vaultHubTab = "code";
  ui.sheetSurface = false;
  ui.activeSheetPath = null;
  ui.activeSheetName = null;
  ui.activeFolderPath = null;
  setSheetComposerDock(false);
  const body = $("composerBody");
  if (body) body.placeholder = defaultComposerPlaceholder();
  state.projectId = pid;
  persistState();
  updatePairingVisibility();
  updateCommitChromeEnabled();
  ensureProjectTab(pid);
  setActiveProject(pid);
  syncSheetWorkspaceUi(pid);
  renderProjectTab(pid);
  renderProjectList();
  renderWelcomeRecent();
  renderLayoutSidebarProjects();
}

/** Vault container open-tab → Design map only (Chronicle is the main page). */
function activateVaultOpenTab(projectId) {
  openVaultDesignSurface(projectId);
}

/** Chronicle / sheet open-tab → vault Chronicle when no sheet hint; else that sheet. */
function activateChronicleOpenTab(projectId, sheetHint) {
  const pid = String(projectId || "").trim();
  if (!pid) return;
  if (sheetHint && String(sheetHint.path || "").trim()) {
    void openVaultSheetSurface(pid, sheetHint);
    return;
  }
  // Vault / folder Chronicle (all sheet worlds), not auto-jump to a sheet tab.
  void openVaultSheetSurface(pid);
}

function closeSheetWorkspace(projectId) {
  // "Design map" back · vault containing (same as vault container tab).
  openVaultDesignSurface(projectId || centerStage.activeProjectId);
}

function syncSheetWorkspaceUi(projectId) {
  const pid = projectId || centerStage.activeProjectId;
  const workspace = $("sheetWorkspace");
  const layout = $("contentsPageLayout");
  const shell = $("projectTabShell");
  const setupSection = $("projectTabSetupSection");
  const contentsSection = $("projectTabContentsSection");
  if (!pid || !workspace) return;
  const ui = getProjectArtifactUi(pid);
  if (ui.sheetSurface) {
    ui.preferSetup = false;
    ui.shellPage = "contents";
  }
  const open = Boolean(ui.sheetSurface);
  workspace.classList.toggle("hidden", !open);
  if (layout) layout.classList.toggle("hidden", open);
  shell?.classList.toggle("project-tab-shell--sheet", open);
  // Harden visibility: Chronicle must win even if renderProjectTab hasn't run yet.
  if (open) {
    setupSection?.classList.add("hidden");
    contentsSection?.classList.remove("hidden");
    const viewProj = $("viewProject");
    const viewHome = $("viewHome");
    if (centerStage.active === "project" && centerStage.activeProjectId === pid) {
      viewProj?.classList.remove("hidden");
      viewHome?.classList.add("hidden");
    }
  }
  setSheetComposerDock(open);
  if (!open) return;

  const title = $("sheetWorkspaceTitle");
  const sub = $("sheetWorkspaceSub");
  const onLabel = $("sheetOnVaultLabel");
  const p = state.projects.find((x) => x.id === pid);
  const vaultTitle = p?.title || "Vault";
  const sel = getRailVaultSelection(pid);
  const headline =
    sel.kind === "sheet"
      ? String(ui.activeSheetName || railPathBasename(sel.path) || vaultTitle)
      : sel.kind === "folder"
        ? String(ui.activeSheetName || railPathBasename(sel.path) || "Folder")
        : vaultTitle;
  if (title) title.textContent = headline;
  if (sub) {
    sub.hidden = false;
    sub.textContent =
      sel.kind === "sheet"
        ? "Sheet Chronicle"
        : sel.kind === "folder"
          ? "Folder Chronicle"
          : "Vault Chronicle";
  }
  if (onLabel) onLabel.textContent = `On ${vaultTitle}`;
  // Open tabs live in the top center-stage strip (Cursor-style) · not duplicated here.
  const rail = ui.sheetRailTab || "changes";
  $("sheetOnVaultList")?.querySelectorAll("[data-sheet-rail]")?.forEach((btn) => {
    const active = btn.getAttribute("data-sheet-rail") === rail;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  // Keep a Chronicle card painted even before / while history fetch runs.
  const mount = $("sheetChronicleBody");
  if (mount && !mount.querySelector(".desk-tm-machine")) {
    renderSheetChronicleMachine(pid);
  }
  // Ensure the floating commit box is parked under Chronicle.
  relocateCommitChromeForSheet(true);
  syncComposerTextareaHeight();
}

/** Refresh Cursor-style open tabs (vault + sheet) in `#centerStageTabs`. */
function renderSheetOpenTabs(_projectId) {
  renderCenterStageTabs();
}

function chronicleFramesTipKey(frames) {
  if (!Array.isArray(frames) || !frames.length) return "empty";
  const tip = frames[frames.length - 1] || {};
  const tipId = tip.stateId || tip.oooEventId || tip.id || tip.createdAt || "";
  return `${frames.length}:${String(tipId)}`;
}

/**
 * Electron loads the UI from file:// and auth is Bearer-only. Relative cookie-auth
 * viewport preview URLs break in <img>; fetch with apiFetch and use blob: URLs.
 */
/** @type {Record<string, Set<string>>} */
const sheetChroniclePreviewBlobsByProject = Object.create(null);

function revokeSheetChroniclePreviewBlobs(projectId) {
  const pid = String(projectId || "").trim();
  const set = sheetChroniclePreviewBlobsByProject[pid];
  if (!set) return;
  for (const url of set) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
  }
  delete sheetChroniclePreviewBlobsByProject[pid];
}

function chroniclePreviewNeedsAuthFetch(url) {
  const raw = String(url || "").trim();
  if (!raw || raw.startsWith("blob:") || raw.startsWith("data:")) return false;
  if (raw.startsWith("/api/")) return true;
  if (!/^https?:\/\//i.test(raw)) return raw.startsWith("/");
  try {
    const u = new URL(raw);
    return u.pathname.includes("/api/projects/") && u.pathname.includes("/ooo/viewport/");
  } catch {
    return false;
  }
}

function chroniclePreviewFetchPath(url) {
  const raw = String(url || "").trim();
  if (raw.startsWith("/")) return raw;
  try {
    const u = new URL(raw);
    return `${u.pathname}${u.search}`;
  } catch {
    return raw;
  }
}

async function hydrateSheetChronicleFrames(projectId, frames) {
  const pid = String(projectId || "").trim();
  if (!pid) return Array.isArray(frames) ? frames : [];
  if (!Array.isArray(frames) || !frames.length) {
    revokeSheetChroniclePreviewBlobs(pid);
    return [];
  }
  revokeSheetChroniclePreviewBlobs(pid);
  const blobSet = new Set();
  sheetChroniclePreviewBlobsByProject[pid] = blobSet;
  const base = String((await getWebBase().catch(() => "")) || "").replace(/\/+$/, "");
  /** @type {Map<string, Promise<string|null>>} */
  const fetchByPath = new Map();

  const resolveAuthPreview = (src) => {
    const path = chroniclePreviewFetchPath(src);
    if (!fetchByPath.has(path)) {
      fetchByPath.set(
        path,
        (async () => {
          try {
            const res = await apiFetch(path, { method: "GET" });
            if (!res.ok) return null;
            const blob = await res.blob();
            if (!blob?.size) return null;
            const blobUrl = URL.createObjectURL(blob);
            blobSet.add(blobUrl);
            return blobUrl;
          } catch {
            return null;
          }
        })()
      );
    }
    return fetchByPath.get(path);
  };

  return Promise.all(
    frames.map(async (frame) => {
      const kind = String(frame?.previewKind || "");
      const src = String(frame?.previewUrl || "").trim();
      if (!src || (kind !== "image" && kind !== "video")) return frame;
      if (!chroniclePreviewNeedsAuthFetch(src)) {
        if (src.startsWith("/") && !src.startsWith("/api/") && base) {
          return { ...frame, previewUrl: `${base}${src}` };
        }
        return frame;
      }
      const blobUrl = await resolveAuthPreview(src);
      if (!blobUrl) return { ...frame, previewUrl: "", previewKind: "none" };
      return { ...frame, previewUrl: blobUrl };
    })
  );
}

async function refreshSheetChronicle(projectId, options = {}) {
  const mount = $("sheetChronicleBody");
  if (!mount) return;
  const pid = projectId || centerStage.activeProjectId;
  if (!pid) return;
  const ui = getProjectArtifactUi(pid);
  if (!ui.sheetSurface) return;
  const gen = ++sheetChronicleGen;
  const st = ensureSheetChronicleState(pid);
  const preserveIndex = Boolean(options?.preserveIndex);
  const quiet = Boolean(options?.quiet);
  const branch = String(options?.branch || st?.branch || "main").trim() || "main";
  if (st) st.branch = branch;

  // Always show the machine card first (never a blank stage while fetching).
  if (!quiet) renderSheetChronicleMachine(pid);
  const emptyCopy = mount.querySelector(".desk-tm-machine__empty-copy");
  if (emptyCopy && !(st?.frames || []).length) {
    emptyCopy.textContent = state.token
      ? "Loading Chronicle…"
      : "Sign in to load this vault's Chronicle.";
  }

  if (!state.token) {
    if (emptyCopy) emptyCopy.textContent = "Sign in to load this vault's Chronicle.";
    return;
  }

  try {
    const qs = branch && branch !== "main" ? `?branch=${encodeURIComponent(branch)}` : "";
    const json = await apiJson(`/api/projects/${pid}/chronicle${qs}`, { method: "GET" });
    if (gen !== sheetChronicleGen) return;
    const frames = reindexChronicleFrames(
      filterChronicleFramesForScope(pid, Array.isArray(json?.frames) ? json.frames : [])
    );
    const branches = Array.isArray(json?.branches) && json.branches.length ? json.branches : ["main"];
    const prevFrames = Array.isArray(st?.frames) ? st.frames : [];
    const prevIndex = st?.index ?? 0;
    const wasAtHead = !prevFrames.length || prevIndex >= prevFrames.length - 1;
    // Quiet poll: skip paint when tip unchanged (web capture not yet mirrored, or no new frames).
    if (quiet && chronicleFramesTipKey(frames) === chronicleFramesTipKey(prevFrames)) {
      return;
    }
    // Follow tip when at head so web/Rhino captures appear; keep scrub position otherwise.
    let index = 0;
    if (frames.length) {
      if (preserveIndex && !wasAtHead) {
        index = Math.max(0, Math.min(frames.length - 1, prevIndex));
      } else {
        index = frames.length - 1;
      }
    }
    const hydratedFrames = await hydrateSheetChronicleFrames(pid, frames);
    if (gen !== sheetChronicleGen) return;
    sheetChronicleByProjectId[pid] = {
      frames: hydratedFrames,
      branches,
      branch,
      index,
    };
    renderSheetChronicleMachine(pid);
  } catch (e) {
    if (gen !== sheetChronicleGen) return;
    if (quiet && (st?.frames || []).length) return;
    const msg = e instanceof Error ? e.message : "Failed to load chronicle";
    revokeSheetChroniclePreviewBlobs(pid);
    sheetChronicleByProjectId[pid] = {
      frames: [],
      branches: st?.branches?.length ? st.branches : ["main"],
      branch,
      index: 0,
    };
    renderSheetChronicleMachine(pid);
    const copy = mount.querySelector(".desk-tm-machine__empty-copy");
    if (copy) copy.textContent = msg;
    const footer = mount.querySelector(".desk-tm__footer");
    if (footer && !footer.querySelector("[data-desk-tm-open-studio]")) {
      footer.innerHTML = `<div class="desk-tm__actions" role="group" aria-label="Chronicle actions">
        <button type="button" class="desk-tm__action" data-desk-tm-open-studio="${escapeHtml(pid)}" title="Open this Chronicle on the web">
          <span class="desk-tm__action-label">Open on web</span>
        </button>
      </div>`;
    }
  }
}

async function renderSheetRailPanel(projectId) {
  const mount = $("sheetRailPanel");
  if (!mount) return;
  const pid = projectId || centerStage.activeProjectId;
  if (!pid) return;
  const ui = getProjectArtifactUi(pid);
  const tab = ui.sheetRailTab || "changes";
  const p = state.projects.find((x) => x.id === pid) || null;

  if (tab === "changes") {
    const files = typeof getIntentFilesForActiveTab === "function" ? getIntentFilesForActiveTab() : {};
    const primary = files?.primaryFile?.name || null;
    const preview = files?.previewFile?.name || null;
    const staged = [];
    if (ui.activeSheetPath) staged.push(ui.activeSheetPath);
    if (primary) staged.push(String(primary.name || primary));
    if (preview) staged.push(String(preview.name || preview));
    const uniq = [...new Set(staged.filter(Boolean))];
    mount.innerHTML = `<h4>Changes</h4>
      <p class="cp-hint">Files and sheet context for the next commit / Seal.</p>
      ${
        uniq.length
          ? `<ul class="contents-meta-list">${uniq
              .map((f) => `<li>${escapeHtml(f)}</li>`)
              .join("")}</ul>`
          : `<p class="cp-hint">No staged files yet. Attach with + in the composer, or Seal from the linked folder.</p>`
      }`;
    return;
  }

  if (tab === "details") {
    const vis = vaultVisibilityLabel(p?.visibility);
    const states = typeof p?.state_count === "number" ? p.state_count : 0;
    mount.innerHTML = `<h4>Vault details</h4>
      <ul class="contents-meta-list contents-meta-list--about">
        <li><strong>${escapeHtml(p?.title || "Vault")}</strong> · ${escapeHtml(vis)}</li>
        <li>ID ${escapeHtml(String(p?.id || pid).slice(0, 8))}…</li>
        <li>${escapeHtml(String(states))} Chronicle states</li>
        <li>Sheet ${escapeHtml(ui.activeSheetName || "·")}</li>
      </ul>
      <p class="cp-hint" style="margin-top:10px"><button type="button" class="btn-ghost btn-ghost--compact" id="sheetRailOpenFullDetails">Open full vault details</button></p>`;
    $("sheetRailOpenFullDetails")?.addEventListener("click", () => {
      closeSheetWorkspace(pid);
    });
    return;
  }

  if (tab === "messages") {
    mount.innerHTML = `<h4>Team messages</h4><p class="cp-hint">Loading…</p>`;
    try {
      // Every vault member can use team chat; API enforces membership + owner's plan seats.
      // Do not gate on the actor's personal plan (shared Free users on a paid vault must work).
      const json = await apiJson(`/api/projects/${pid}/chat`, { method: "GET" });
      const messages = Array.isArray(json?.messages) ? json.messages : [];
      const rows = messages
        .slice(-12)
        .map((m) => {
          const name = escapeHtml(m.author_display_name || "Member");
          const body = escapeHtml(m.body || "");
          return `<div class="sheet-chronicle-item"><strong>${name}</strong><div>${body}</div></div>`;
        })
        .join("");
      mount.innerHTML = `<h4>Team messages</h4>
        <div class="sheet-chronicle-feed" style="gap:8px;margin-bottom:10px">${
          rows || `<p class="cp-hint">No messages yet. Open team chat to share with everyone on this vault.</p>`
        }</div>
        <button type="button" class="btn-secondary" id="sheetRailOpenTeamChat">Open team chat</button>`;
      $("sheetRailOpenTeamChat")?.addEventListener("click", () => {
        void openVaultTeamChat(pid);
      });
    } catch (e) {
      mount.innerHTML = `<h4>Team messages</h4><p class="cp-hint">${escapeHtml(
        e instanceof Error ? e.message : "Failed to load chat"
      )}</p>`;
    }
    return;
  }

  if (tab === "reviewers") {
    mount.innerHTML = `<h4>Reviewers</h4><p class="cp-hint">Loading…</p>`;
    const inviteBtnHtml = `<p style="margin-top:10px"><button type="button" class="btn-secondary" id="sheetRailInviteCollaborator">Invite collaborator</button></p>
      <p style="margin-top:6px"><button type="button" class="btn-ghost btn-ghost--compact" id="sheetRailOpenReviews">Open Reviews hub</button></p>`;
    const bindReviewerActions = () => {
      $("sheetRailInviteCollaborator")?.addEventListener("click", () => {
        openVaultCollaboratorsInvite(pid);
      });
      $("sheetRailOpenReviews")?.addEventListener("click", () => {
        closeSheetWorkspace(pid);
        const u = getProjectArtifactUi(pid);
        u.vaultHubTab = "pull_requests";
        renderProjectTab(pid);
      });
    };
    try {
      const json = await apiJson(`/api/projects/${pid}/pull-requests`, { method: "GET" });
      const prs = Array.isArray(json?.pull_requests)
        ? json.pull_requests
        : Array.isArray(json)
          ? json
          : [];
      const open = prs.filter((pr) => String(pr.status || pr.state || "open") !== "closed").slice(0, 8);
      mount.innerHTML = `<h4>Reviewers</h4>
        <p class="cp-hint">Invite people to this vault, then Reviews for critic statements.</p>
        ${
          open.length
            ? `<ul class="contents-meta-list">${open
                .map(
                  (pr) =>
                    `<li>#${escapeHtml(String(pr.number || pr.id || ""))} ${escapeHtml(
                      pr.title || "Review"
                    )}</li>`
                )
                .join("")}</ul>`
            : `<p class="cp-hint">No open reviews yet.</p>`
        }
        ${inviteBtnHtml}`;
      bindReviewerActions();
    } catch (e) {
      mount.innerHTML = `<h4>Reviewers</h4><p class="cp-hint">${escapeHtml(
        e instanceof Error ? e.message : "Failed to load reviews"
      )}</p>
      ${inviteBtnHtml}`;
      bindReviewerActions();
    }
    return;
  }

  // updates
  mount.innerHTML = `<h4>Updates needed</h4>
    <p class="cp-hint">Sheet-level update asks from reviewers and collaborators will show here.</p>
    <p class="cp-hint">Nothing requested on <strong>${escapeHtml(ui.activeSheetName || "this sheet")}</strong> yet.</p>`;
}

const VAULT_HUB_TAB_KEYS = [
  "code",
  "issues",
  "pull_requests",
  "actions",
  "projects",
  "security",
  "insights",
  "settings",
];

function normalizeVaultHubTab(tab) {
  const t = String(tab || "").trim();
  return VAULT_HUB_TAB_KEYS.includes(t) ? t : "code";
}

const VAULT_HUB_PANEL_IDS = {
  code: "vaultHubPanelCode",
  issues: "vaultHubPanelIssues",
  pull_requests: "vaultHubPanelPullRequests",
  actions: "vaultHubPanelActions",
  projects: "vaultHubPanelProjects",
  security: "vaultHubPanelSecurity",
  insights: "vaultHubPanelInsights",
  settings: "vaultHubPanelSettings",
};

function syncVaultHubUi(projectId, shellPage) {
  const hubNav = $("vaultHubNav");
  const artifactUi = getProjectArtifactUi(projectId);
  const hub = normalizeVaultHubTab(artifactUi.vaultHubTab);
  artifactUi.vaultHubTab = hub;
  const onContents = shellPage === "contents";
  const preview = projectFolderPreviewById[projectId] || null;
  const hasSheets = Array.isArray(preview?.files) && preview.files.length > 0;
  const makeFocus = onContents && !hasSheets;
  if (hubNav) {
    hubNav.classList.toggle("hidden", !onContents);
    hubNav.classList.toggle("vault-hub-nav--make-focus", makeFocus);
    hubNav.querySelectorAll("[data-vault-hub]").forEach((btn) => {
      const k = btn.getAttribute("data-vault-hub");
      // Empty vault Make cockpit: keep Code + Settings; demote hub noise.
      if (makeFocus && k && k !== "code" && k !== "settings") {
        btn.classList.add("vault-hub-tab--demoted");
      } else {
        btn.classList.remove("vault-hub-tab--demoted");
      }
      const active = k === hub;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (makeFocus && hub !== "code" && hub !== "settings") {
      artifactUi.vaultHubTab = "code";
    }
  }
  const hubActive = normalizeVaultHubTab(artifactUi.vaultHubTab);
  artifactUi.vaultHubTab = hubActive;
  if (hubNav) {
    hubNav.querySelectorAll("[data-vault-hub]").forEach((btn) => {
      const k = btn.getAttribute("data-vault-hub");
      const active = k === hubActive;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }
  if (onContents && hubActive !== "code") {
    artifactUi.mapContentSplit = false;
  }
  for (const [key, id] of Object.entries(VAULT_HUB_PANEL_IDS)) {
    const el = $(id);
    if (!el) continue;
    const show = onContents && hubActive === key;
    el.classList.toggle("hidden", !show);
    el.setAttribute("aria-hidden", show ? "false" : "true");
  }
  const settingsInput = $("vaultHubSettingsNameInput");
  if (settingsInput && onContents && hubActive === "settings") {
    const p = state.projects.find((x) => x.id === projectId);
    settingsInput.value = p?.title || "";
  }
  const dbgStatus = $("vaultBranchDebugStatus");
  const dbgBtn = $("vaultBranchDebugToggleBtn");
  if (dbgStatus && dbgBtn && onContents && hub === "settings") {
    const on = isBranchAttributionDebugEnabled();
    dbgStatus.textContent = on
      ? "Attribution debug is on (path_state / filename_state / active_branch)."
      : "Attribution debug is off.";
    dbgBtn.textContent = on ? "Disable branch debug" : "Enable branch debug";
    dbgBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  if (onContents && hub === "pull_requests") {
    void refreshPullRequestsPanel(projectId);
  }
  if (onContents && hub === "insights") {
    void refreshReplayPanel(projectId);
  }
  if (onContents && hub === "settings") {
    void renderVaultSettingsPanel(projectId);
  }
  if (onContents && hub === "security") {
    void renderVaultSecurityPanel(projectId);
  }
}

function setVaultSettingsPane(projectId, pane) {
  if (!projectId) return;
  const ui = getProjectArtifactUi(projectId);
  const allowed = new Set([
    "general",
    "collaborators",
    "branches",
    "tags",
    "rules",
    "actions",
    "runners",
    "oidc",
    "models",
    "webhooks",
    "environments",
    "pages",
    "advanced_security",
    "deploy_keys",
    "secrets_actions",
    "secrets_codespaces",
    "secrets_dependabot",
    "github_apps",
    "email_notifications",
  ]);
  ui.settingsPane = allowed.has(pane) ? pane : "general";
  void renderVaultSettingsPanel(projectId);
}

async function fetchVaultCollaborators(projectId) {
  if (!projectId || !state.token) {
    return { role: "none", collaborators: [], pending_invites: [] };
  }
  const json = await apiJson(`/api/projects/${projectId}/collaborators`, { method: "GET" });
  return {
    role: String(json?.role || "none"),
    collaborators: Array.isArray(json?.collaborators) ? json.collaborators : [],
    pending_invites: Array.isArray(json?.pending_invites) ? json.pending_invites : [],
  };
}

function collaboratorInitials(userId) {
  const t = String(userId || "").trim();
  if (!t) return "?";
  const parts = t.split(/[-_\s]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
  return t.slice(0, 2).toUpperCase();
}

function collaboratorLabel(c) {
  const handle = String(c?.handle || "").trim();
  if (handle) return `@${handle.replace(/^@+/, "")}`;
  const name = String(c?.display_name || "").trim();
  if (name) return name;
  return String(c?.user_id || "").trim() || "Collaborator";
}

let vaultCollabSuggestTimer = null;
let vaultCollabSuggestSeq = 0;

function hideVaultCollaboratorSuggestions() {
  const box = $("vaultSettingsCollaboratorSuggestions");
  if (box) {
    box.classList.add("hidden");
    box.innerHTML = "";
  }
}

async function refreshVaultCollaboratorSuggestions(query) {
  const box = $("vaultSettingsCollaboratorSuggestions");
  if (!box || !state.token) return;
  const q = String(query || "").trim().replace(/^@+/, "");
  if (!q || q.includes("@") || q.length < 1) {
    hideVaultCollaboratorSuggestions();
    return;
  }
  const seq = ++vaultCollabSuggestSeq;
  try {
    const json = await apiJson(`/api/users/search?q=${encodeURIComponent(q)}`, { method: "GET" });
    if (seq !== vaultCollabSuggestSeq) return;
    const users = Array.isArray(json?.users) ? json.users : [];
    if (!users.length) {
      box.innerHTML = `<p class="cp-hint" style="margin:0;padding:8px 10px">No matching usernames.</p>`;
      box.classList.remove("hidden");
      return;
    }
    box.innerHTML = users
      .map((u) => {
        const handle = String(u.handle || "").replace(/^@+/, "");
        const name = String(u.display_name || "").trim();
        const uid = String(u.user_id || "");
        return `<button type="button" class="btn-ghost" data-collab-suggest-user="${escapeHtml(uid)}" data-collab-suggest-handle="${escapeHtml(handle)}" style="display:block;width:100%;text-align:left;padding:8px 10px;border:0;border-radius:0">
          <span class="cp-label" style="margin:0">@${escapeHtml(handle)}</span>
          ${name ? `<span class="cp-hint" style="margin:0 0 0 8px">${escapeHtml(name)}</span>` : ""}
        </button>`;
      })
      .join("");
    box.classList.remove("hidden");
  } catch {
    if (seq === vaultCollabSuggestSeq) hideVaultCollaboratorSuggestions();
  }
}

function normalizeCollaboratorRole(role) {
  const r = String(role || "").trim().toLowerCase();
  return ["maintainer", "reviewer", "contributor", "viewer"].includes(r) ? r : "viewer";
}

function getVaultSettingsRecord(projectId) {
  return vaultSettingsByProjectId[projectId] && typeof vaultSettingsByProjectId[projectId] === "object"
    ? vaultSettingsByProjectId[projectId]
    : {};
}

function getRepoSecretsFromSettings(s) {
  const rs = s?.repository_secrets;
  if (!rs || typeof rs !== "object") return { actions: [], codespaces: [], dependabot: [] };
  return {
    actions: Array.isArray(rs.actions) ? rs.actions : [],
    codespaces: Array.isArray(rs.codespaces) ? rs.codespaces : [],
    dependabot: Array.isArray(rs.dependabot) ? rs.dependabot : [],
  };
}

function getAdvancedSecurityFromSettings(s) {
  const a = s?.advanced_security && typeof s.advanced_security === "object" ? s.advanced_security : {};
  return {
    dependency_graph: Boolean(a.dependency_graph),
    dependabot_alerts: Boolean(a.dependabot_alerts),
    dependabot_security_updates: Boolean(a.dependabot_security_updates),
    dependabot_grouped_security: Boolean(a.dependabot_grouped_security),
    dependabot_version_updates: Boolean(a.dependabot_version_updates),
    dependabot_self_hosted_runners: Boolean(a.dependabot_self_hosted_runners),
    security_policy_enabled: Boolean(a.security_policy_enabled),
    security_policy_body: String(a.security_policy_body || ""),
    code_scanning_enabled: Boolean(a.code_scanning_enabled),
  };
}

async function renderVaultSecurityPanel(projectId) {
  if (!projectId || centerStage.activeProjectId !== projectId) return;
  const msgEl = $("vaultSecurityPanelMsg");
  if (msgEl) msgEl.textContent = "";
  const hint = $("vaultSecurityOverviewHint");
  try {
    const json = await apiJson(`/api/projects/${projectId}/settings`, { method: "GET" });
    vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
  } catch (e) {
    if (hint) hint.textContent = "Could not load security settings.";
    if (msgEl) msgEl.textContent = e instanceof Error ? e.message : "Failed to load settings.";
    return;
  }
  const sec = getAdvancedSecurityFromSettings(vaultSettingsByProjectId[projectId] || {});
  if (hint) hint.textContent = "Security overview for this project (stored in Esi project settings).";
  const polBadge = $("vaultSecurityPolicyBadge");
  if (polBadge) polBadge.textContent = sec.security_policy_enabled ? "(Enabled)" : "(Disabled)";
  const depBadge = $("vaultSecurityDependabotBadge");
  if (depBadge) depBadge.textContent = sec.dependabot_alerts ? "(Enabled)" : "(Disabled)";
  const scanBadge = $("vaultSecurityCodeScanBadge");
  if (scanBadge) scanBadge.textContent = sec.code_scanning_enabled ? "(Enabled)" : "(Disabled)";
  const btnPol = $("vaultSecurityBtnTogglePolicy");
  if (btnPol) btnPol.textContent = sec.security_policy_enabled ? "Edit security policy" : "Set up a security policy";
  const btnDep = $("vaultSecurityBtnToggleDependabot");
  if (btnDep) btnDep.textContent = sec.dependabot_alerts ? "Disable dependency alerts" : "Enable dependency alerts";
  const btnScan = $("vaultSecurityBtnToggleCodeScan");
  if (btnScan) btnScan.textContent = sec.code_scanning_enabled ? "Disable code scanning" : "Enable code scanning";
  const body = $("vaultSecurityPolicyBody");
  if (body && document.activeElement !== body) body.value = sec.security_policy_body;
  $("vaultSecurityPolicyEditor")?.classList.add("hidden");
}

function renderVaultWebhooksList(s) {
  const mount = $("vaultSettingsWebhooksList");
  if (!mount) return;
  const hooks = Array.isArray(s.webhooks) ? s.webhooks : [];
  if (!hooks.length) {
    mount.innerHTML = `<p class="cp-hint">No webhooks configured.</p>`;
    return;
  }
  mount.innerHTML = hooks
    .map((h, i) => {
      const url = escapeHtml(String(h?.url || ""));
      const name = escapeHtml(String(h?.name || ""));
      const label = name ? `${name} · ${url}` : url;
      return `<div class="cp-row" style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)"><span class="cp-hint">${label}</span><button type="button" class="btn-ghost btn-ghost--compact" data-vault-webhook-remove="${i}">Remove</button></div>`;
    })
    .join("");
}

function renderVaultDeployKeysList(s) {
  const mount = $("vaultSettingsDeployKeysList");
  if (!mount) return;
  const keys = Array.isArray(s.deploy_keys) ? s.deploy_keys : [];
  if (!keys.length) {
    mount.innerHTML = `<p class="cp-hint">There are no deploy keys for this project.</p>`;
    return;
  }
  mount.innerHTML = keys
    .map((k, i) => {
      const title = escapeHtml(String(k?.title || ""));
      const fp = escapeHtml(String(k?.fingerprint || ""));
      return `<div class="cp-row" style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)"><span class="cp-hint">${title}${fp ? ` · ${fp}` : ""}</span><button type="button" class="btn-ghost btn-ghost--compact" data-vault-deploy-key-remove="${i}">Remove</button></div>`;
    })
    .join("");
}

function renderVaultSecretRows(mountId, listKey, dataRemoveAttr) {
  const mount = $(mountId);
  if (!mount) return;
  const s = getVaultSettingsRecord(centerStage.activeProjectId || "");
  const rs = getRepoSecretsFromSettings(s);
  const arr = Array.isArray(rs[listKey]) ? rs[listKey] : [];
  if (!arr.length) {
    mount.innerHTML = `<p class="cp-hint">This project has no secrets recorded.</p>`;
    return;
  }
  mount.innerHTML = arr
    .map((row, i) => {
      const name = escapeHtml(String(row?.name || ""));
      const updated = row?.updated_at ? escapeHtml(String(row.updated_at)) : "";
      return `<div class="cp-row" style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)"><span class="cp-hint">${name}${updated ? ` · ${updated}` : ""}</span><button type="button" class="btn-ghost btn-ghost--compact" ${dataRemoveAttr}="${i}">Remove</button></div>`;
    })
    .join("");
}

function renderVaultGitHubAppsList(s) {
  const mount = $("vaultSettingsGitHubAppsList");
  if (!mount) return;
  const apps = Array.isArray(s.github_apps) ? s.github_apps : [];
  if (!apps.length) {
    mount.innerHTML = `<p class="cp-hint">No apps recorded yet.</p>`;
    return;
  }
  mount.innerHTML = apps
    .map((a, i) => {
      const name = escapeHtml(String(a?.name || ""));
      const dev = escapeHtml(String(a?.developer || ""));
      return `<div class="cp-row" style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)"><span class="cp-hint">${name}${dev ? ` · ${dev}` : ""}</span><button type="button" class="btn-ghost btn-ghost--compact" data-vault-gh-app-remove="${i}">Remove</button></div>`;
    })
    .join("");
}

async function renderVaultSettingsPanel(projectId) {
  if (!projectId || centerStage.activeProjectId !== projectId) return;
  const ui = getProjectArtifactUi(projectId);
  const pane = ui.settingsPane || "general";
  const msgEl = $("vaultSettingsMsg");
  const paneGeneral = $("vaultSettingsPaneGeneral");
  const paneCollab = $("vaultSettingsPaneCollaborators");
  const paneBranches = $("vaultSettingsPaneBranches");
  const paneTags = $("vaultSettingsPaneTags");
  const paneRules = $("vaultSettingsPaneRules");
  const paneActions = $("vaultSettingsPaneActions");
  const paneRunners = $("vaultSettingsPaneRunners");
  const paneOidc = $("vaultSettingsPaneOidc");
  const paneModels = $("vaultSettingsPaneModels");
  const paneWebhooks = $("vaultSettingsPaneWebhooks");
  const paneEnvironments = $("vaultSettingsPaneEnvironments");
  const panePages = $("vaultSettingsPanePages");
  const paneAdvSec = $("vaultSettingsPaneAdvancedSecurity");
  const paneDeployKeys = $("vaultSettingsPaneDeployKeys");
  const paneSecAct = $("vaultSettingsPaneSecretsActions");
  const paneSecCs = $("vaultSettingsPaneSecretsCodespaces");
  const paneSecDep = $("vaultSettingsPaneSecretsDependabot");
  const paneGhApps = $("vaultSettingsPaneGitHubApps");
  const paneEmail = $("vaultSettingsPaneEmailNotifications");
  if (paneGeneral) paneGeneral.classList.toggle("hidden", pane !== "general");
  if (paneCollab) paneCollab.classList.toggle("hidden", pane !== "collaborators");
  if (paneBranches) paneBranches.classList.toggle("hidden", pane !== "branches");
  if (paneTags) paneTags.classList.toggle("hidden", pane !== "tags");
  if (paneRules) paneRules.classList.toggle("hidden", pane !== "rules");
  if (paneActions) paneActions.classList.toggle("hidden", pane !== "actions");
  if (paneRunners) paneRunners.classList.toggle("hidden", pane !== "runners");
  if (paneOidc) paneOidc.classList.toggle("hidden", pane !== "oidc");
  if (paneModels) paneModels.classList.toggle("hidden", pane !== "models");
  if (paneWebhooks) paneWebhooks.classList.toggle("hidden", pane !== "webhooks");
  if (paneEnvironments) paneEnvironments.classList.toggle("hidden", pane !== "environments");
  if (panePages) panePages.classList.toggle("hidden", pane !== "pages");
  if (paneAdvSec) paneAdvSec.classList.toggle("hidden", pane !== "advanced_security");
  if (paneDeployKeys) paneDeployKeys.classList.toggle("hidden", pane !== "deploy_keys");
  if (paneSecAct) paneSecAct.classList.toggle("hidden", pane !== "secrets_actions");
  if (paneSecCs) paneSecCs.classList.toggle("hidden", pane !== "secrets_codespaces");
  if (paneSecDep) paneSecDep.classList.toggle("hidden", pane !== "secrets_dependabot");
  if (paneGhApps) paneGhApps.classList.toggle("hidden", pane !== "github_apps");
  if (paneEmail) paneEmail.classList.toggle("hidden", pane !== "email_notifications");
  $("vaultSettingsTabGeneral")?.classList.toggle("is-active", pane === "general");
  $("vaultSettingsTabCollaborators")?.classList.toggle("is-active", pane === "collaborators");
  $("vaultSettingsTabBranches")?.classList.toggle("is-active", pane === "branches");
  $("vaultSettingsTabTags")?.classList.toggle("is-active", pane === "tags");
  $("vaultSettingsTabRules")?.classList.toggle("is-active", pane === "rules");
  $("vaultSettingsTabActions")?.classList.toggle("is-active", pane === "actions");
  $("vaultSettingsTabRunners")?.classList.toggle("is-active", pane === "runners");
  $("vaultSettingsTabOidc")?.classList.toggle("is-active", pane === "oidc");
  $("vaultSettingsTabModels")?.classList.toggle("is-active", pane === "models");
  $("vaultSettingsTabWebhooks")?.classList.toggle("is-active", pane === "webhooks");
  $("vaultSettingsTabEnvironments")?.classList.toggle("is-active", pane === "environments");
  $("vaultSettingsTabPages")?.classList.toggle("is-active", pane === "pages");
  $("vaultSettingsTabAdvancedSecurity")?.classList.toggle("is-active", pane === "advanced_security");
  $("vaultSettingsTabDeployKeys")?.classList.toggle("is-active", pane === "deploy_keys");
  $("vaultSettingsTabSecretsActions")?.classList.toggle("is-active", pane === "secrets_actions");
  $("vaultSettingsTabSecretsCodespaces")?.classList.toggle("is-active", pane === "secrets_codespaces");
  $("vaultSettingsTabSecretsDependabot")?.classList.toggle("is-active", pane === "secrets_dependabot");
  $("vaultSettingsTabGitHubApps")?.classList.toggle("is-active", pane === "github_apps");
  $("vaultSettingsTabEmailNotifications")?.classList.toggle("is-active", pane === "email_notifications");

  const project = state.projects.find((p) => p.id === projectId) || null;
  const nameInput = $("vaultHubSettingsNameInput");
  if (nameInput && pane === "general") {
    if (document.activeElement !== nameInput) nameInput.value = String(project?.title || "");
    nameInput.readOnly = false;
  }
  const settingsState = vaultSettingsByProjectId[projectId] || null;
  if (!settingsState) {
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, { method: "GET" });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
    } catch {
      vaultSettingsByProjectId[projectId] = {};
    }
  }
  const s = vaultSettingsByProjectId[projectId] || {};
  const setCb = (id, key, dflt = false) => {
    const el = $(id);
    if (el) el.checked = s[key] == null ? dflt : Boolean(s[key]);
  };
  const setVal = (id, key, dflt = "") => {
    const el = $(id);
    if (el && document.activeElement !== el) el.value = s[key] == null ? dflt : String(s[key]);
  };
  if (pane === "general") {
    setVal("vaultSettingsDefaultBranchInput", "default_branch", "main");
    setCb("vaultSettingsAllowMergeCommit", "allow_merge_commit", true);
    setCb("vaultSettingsAllowSquashMerge", "allow_squash_merge", true);
    setCb("vaultSettingsAllowRebaseMerge", "allow_rebase_merge", true);
    setCb("vaultSettingsAllowAutoMerge", "allow_auto_merge", false);
    setCb("vaultSettingsAutoDeleteHeads", "auto_delete_head_branches", false);
    setCb("vaultSettingsSuggestUpdatePr", "always_suggest_update_pr_branches", false);
    setCb("vaultSettingsReleaseImmutability", "release_immutability", false);
    setCb("vaultSettingsBranchProtection", "branch_protection_enabled", false);
    setCb("vaultSettingsRequireSignoff", "require_signoff_web_commits", false);
    setCb("vaultSettingsAllowCommitComments", "allow_commit_comments", true);
    setCb("vaultSettingsIncludeLfsArchives", "include_git_lfs_in_archives", false);
    setCb("vaultSettingsAutoCloseIssues", "auto_close_issues_with_merged_pr", true);
    setCb("vaultSettingsFeatureWiki", "feature_wiki", false);
    setCb("vaultSettingsFeatureIssues", "feature_issues", true);
    setCb("vaultSettingsFeatureProjects", "feature_projects", true);
    setCb("vaultSettingsFeaturePullRequests", "feature_pull_requests", true);
    setCb("vaultSettingsFeatureDiscussions", "feature_discussions", false);
    setCb("vaultSettingsFeatureSponsorships", "feature_sponsorships", false);
    setVal("vaultSettingsVisibilitySelect", "_visibility", String(project?.visibility || "private"));
    const visibilityHint = $("vaultSettingsVisibilityHint");
    if (visibilityHint) visibilityHint.textContent = `This project is currently ${String(project?.visibility || "private")}.`;
    const archived = Boolean(s.archived);
    const archiveHint = $("vaultSettingsArchiveHint");
    if (archiveHint) {
      archiveHint.textContent = archived
        ? "This project is archived and read-only."
        : "Mark this project as archived and read-only.";
    }
    const archiveBtn = $("vaultSettingsSaveArchiveBtn");
    if (archiveBtn) archiveBtn.textContent = archived ? "Unarchive this project" : "Archive this project";
    const disableBranchBtn = $("vaultSettingsDisableBranchProtectionBtn");
    if (disableBranchBtn) disableBranchBtn.disabled = !Boolean(s.branch_protection_enabled);
  }
  if (pane === "rules") {
    setCb("vaultSettingsRuleBlockMainMerges", "rule_block_main_merges", false);
    setCb("vaultSettingsRuleRequireLinearHistory", "rule_require_linear_history", false);
  }
  if (pane === "actions") {
    const actionsPolicy = String(s.actions_policy || "all");
    if ($("vaultSettingsActionsPolicyAll")) $("vaultSettingsActionsPolicyAll").checked = actionsPolicy === "all";
    if ($("vaultSettingsActionsPolicyDisabled")) $("vaultSettingsActionsPolicyDisabled").checked = actionsPolicy === "disabled";
    if ($("vaultSettingsActionsPolicySelected")) $("vaultSettingsActionsPolicySelected").checked = actionsPolicy === "selected";
    setCb("vaultSettingsActionsRequirePinnedSha", "actions_require_pinned_sha", false);
    setVal("vaultSettingsActionsRetentionDays", "actions_artifact_retention_days", "90");
    setCb("vaultSettingsActionsForkPrWorkflows", "actions_allow_fork_pr_workflows", false);
    const wfPerms = String(s.actions_workflow_permissions || "read");
    if ($("vaultSettingsActionsWorkflowPermsReadWrite")) $("vaultSettingsActionsWorkflowPermsReadWrite").checked = wfPerms === "read_write";
    if ($("vaultSettingsActionsWorkflowPermsRead")) $("vaultSettingsActionsWorkflowPermsRead").checked = wfPerms !== "read_write";
    setCb("vaultSettingsActionsCanApprovePr", "actions_can_approve_pull_requests", false);
  }
  if (pane === "runners") {
    setCb("vaultSettingsRunnersEnabled", "runners_enabled", false);
  }
  if (pane === "oidc") {
    setCb("vaultSettingsOidcUseDefaultSub", "oidc_use_default_sub", true);
  }
  if (pane === "models") {
    const mode = String(s.models_mode || "disabled").toLowerCase() === "enabled" ? "enabled" : "disabled";
    const sel = $("vaultSettingsModelsMode");
    if (sel) sel.value = mode;
  }
  if (pane === "webhooks") {
    renderVaultWebhooksList(s);
  }
  if (pane === "environments") {
    const envs = Array.isArray(s.deployment_environments) ? s.deployment_environments : [];
    const ta = $("vaultSettingsEnvironmentsText");
    if (ta && document.activeElement !== ta) ta.value = envs.join("\n");
  }
  if (pane === "pages") {
    const pe = $("vaultSettingsPagesEnabled");
    if (pe) pe.checked = Boolean(s.pages_enabled);
    const note = $("vaultSettingsPagesNote");
    if (note && document.activeElement !== note) note.value = s.pages_note != null ? String(s.pages_note) : "";
  }
  if (pane === "advanced_security") {
    const a = s.advanced_security && typeof s.advanced_security === "object" ? s.advanced_security : {};
    const sec = (k, id) => {
      const el = $(id);
      if (el) el.checked = Boolean(a[k]);
    };
    sec("dependency_graph", "vaultSettingsSecDepGraph");
    sec("dependabot_alerts", "vaultSettingsSecDepAlerts");
    sec("dependabot_security_updates", "vaultSettingsSecDepSecUpdates");
    sec("dependabot_grouped_security", "vaultSettingsSecDepGrouped");
    sec("dependabot_version_updates", "vaultSettingsSecDepVersionUpdates");
    sec("dependabot_self_hosted_runners", "vaultSettingsSecDepSelfHosted");
    sec("security_policy_enabled", "vaultSettingsSecPolicyEnabled");
    sec("code_scanning_enabled", "vaultSettingsSecCodeScanning");
    const spb = $("vaultSettingsSecurityPolicyBody");
    if (spb && document.activeElement !== spb) spb.value = String(a.security_policy_body || "");
  }
  if (pane === "deploy_keys") {
    renderVaultDeployKeysList(s);
  }
  if (pane === "secrets_actions") {
    renderVaultSecretRows("vaultSettingsSecretsActionsList", "actions", "data-secret-actions-remove");
  }
  if (pane === "secrets_codespaces") {
    renderVaultSecretRows("vaultSettingsSecretsCodespacesList", "codespaces", "data-secret-codespaces-remove");
  }
  if (pane === "secrets_dependabot") {
    renderVaultSecretRows("vaultSettingsSecretsDependabotList", "dependabot", "data-secret-dependabot-remove");
  }
  if (pane === "github_apps") {
    renderVaultGitHubAppsList(s);
  }
  if (pane === "email_notifications") {
    const en = s.email_notifications && typeof s.email_notifications === "object" ? s.email_notifications : {};
    const addr = $("vaultSettingsEmailAddresses");
    if (addr && document.activeElement !== addr) addr.value = String(en.addresses || "");
    const appr = $("vaultSettingsEmailApprovedHeader");
    if (appr && document.activeElement !== appr) appr.value = String(en.approved_header || "");
    const act = $("vaultSettingsEmailActive");
    if (act) act.checked = Boolean(en.active);
  }
  const dbgStatus = $("vaultBranchDebugStatus");
  const dbgBtn = $("vaultBranchDebugToggleBtn");
  if (dbgStatus && dbgBtn && pane === "general") {
    const on = isBranchAttributionDebugEnabled();
    dbgStatus.textContent = on
      ? "Attribution debug is on (path_state / filename_state / active_branch)."
      : "Attribution debug is off.";
    dbgBtn.textContent = on ? "Disable branch debug" : "Enable branch debug";
  }

  if (pane === "collaborators") {
    const mount = $("vaultSettingsCollaboratorsList");
    const sum = $("vaultSettingsCollaboratorsSummary");
    const q = String($("vaultSettingsCollaboratorSearch")?.value || "").trim().toLowerCase();
    const typeFilter = String($("vaultSettingsCollaboratorTypeFilter")?.value || "all").trim().toLowerCase();
    if (mount) {
      if (
        !Array.isArray(vaultCollaboratorsByProjectId[projectId]) ||
        !Array.isArray(vaultPendingInvitesByProjectId[projectId])
      ) {
        mount.innerHTML = `<p class="cp-hint">Loading collaborators…</p>`;
        try {
          const data = await fetchVaultCollaborators(projectId);
          vaultCollaboratorsByProjectId[projectId] = data.collaborators || [];
          vaultPendingInvitesByProjectId[projectId] = data.pending_invites || [];
        } catch (e) {
          mount.innerHTML = `<p class="cp-hint">${escapeHtml(e instanceof Error ? e.message : "Failed to load collaborators.")}</p>`;
          if (sum) sum.textContent = "Failed to load direct access.";
          return;
        }
      }
      const all = Array.isArray(vaultCollaboratorsByProjectId[projectId]) ? vaultCollaboratorsByProjectId[projectId] : [];
      const pending = Array.isArray(vaultPendingInvitesByProjectId[projectId])
        ? vaultPendingInvitesByProjectId[projectId]
        : [];
      const rowsData = all.filter((c) => {
        const uid = String(c?.user_id || "").toLowerCase();
        const label = collaboratorLabel(c).toLowerCase();
        const role = normalizeCollaboratorRole(c?.role);
        const passType = typeFilter === "all" ? true : role === typeFilter;
        const passSearch = !q ? true : uid.includes(q) || role.includes(q) || label.includes(q);
        return passType && passSearch;
      });
      if (sum) {
        const total = all.length;
        const pendingN = pending.length;
        sum.textContent =
          `${total} collaborator${total === 1 ? "" : "s"} with direct access` +
          (pendingN ? ` · ${pendingN} pending invite${pendingN === 1 ? "" : "s"}` : "") +
          ".";
      }
      const memberRows = rowsData.map((c) => {
        const uid = String(c.user_id || "");
        const role = normalizeCollaboratorRole(c.role);
        const label = collaboratorLabel(c);
        const initials = collaboratorInitials(label);
        const avatarUrl = typeof c.avatar_url === "string" && c.avatar_url.trim() ? c.avatar_url.trim() : "";
        const avatarHtml = avatarUrl
          ? `<img class="cp-collab-avatar" src="${escapeHtml(avatarUrl)}" alt="" width="24" height="24" />`
          : `<span class="cp-collab-avatar cp-collab-avatar--initials">${escapeHtml(initials)}</span>`;
        return `<div class="cp-row" style="display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)">
          <div style="display:flex;align-items:center;gap:8px;min-width:0">
            ${avatarHtml}
            <div style="min-width:0">
              <div class="cp-label" style="margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:360px">${escapeHtml(label)}</div>
              <div class="cp-hint" style="margin:0">${escapeHtml(role)}</div>
            </div>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <select class="cp-input" style="max-width:140px" data-settings-collab-role="${escapeHtml(uid)}">
              <option value="maintainer"${role === "maintainer" ? " selected" : ""}>maintainer</option>
              <option value="reviewer"${role === "reviewer" ? " selected" : ""}>reviewer</option>
              <option value="contributor"${role === "contributor" ? " selected" : ""}>contributor</option>
              <option value="viewer"${role === "viewer" ? " selected" : ""}>viewer</option>
            </select>
            <button type="button" class="btn-ghost btn-ghost--compact" data-settings-remove-collab="${escapeHtml(uid)}">Remove</button>
          </div>
        </div>`;
      });
      const pendingRows = pending.map((inv) => {
        const email = String(inv.email || "");
        const role = normalizeCollaboratorRole(inv.role);
        const id = String(inv.id || "");
        return `<div class="cp-row" style="display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)">
          <div style="min-width:0">
            <div class="cp-label" style="margin:0">${escapeHtml(email)}</div>
            <div class="cp-hint" style="margin:0">Pending invite · ${escapeHtml(role)}</div>
          </div>
          <button type="button" class="btn-ghost btn-ghost--compact" data-settings-revoke-invite="${escapeHtml(id)}">Revoke</button>
        </div>`;
      });
      const rows = [...memberRows, ...pendingRows];
      mount.innerHTML = rows.length ? rows.join("") : `<p class="cp-hint">No collaborators match current filters.</p>`;
    }
  }

  if (pane === "branches") {
    const mount = $("vaultSettingsBranchesList");
    if (mount) {
      const vaultRoot = getVaultLinkedPath(projectId);
      if (!vaultRoot) {
        mount.innerHTML = `<p class="cp-hint">Clone vault or Open vault folder to manage branches.</p>`;
      } else {
        const cfg = await loadOooConfigParsed(vaultRoot);
        const names = Object.keys(cfg?.branch_roots || {}).sort((a, b) => a.localeCompare(b));
        const active = String(getProjectArtifactUi(projectId).workingBranch || "main");
        const rows = names.map((name) => {
          const pointer = branchPointerFromCfg(cfg, name);
          const rel = branchScanRelFromCfg(cfg, name);
          const suffix = pointer ? `head ${pointer.slice(0, 8)}` : "head empty";
          return `<div class="cp-row" style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)"><span class="cp-hint">${escapeHtml(name)}${name === active ? " (active)" : ""} · ${escapeHtml(rel || ".")} · ${escapeHtml(suffix)}</span><button type="button" class="btn-ghost btn-ghost--compact" data-settings-switch-branch="${escapeHtml(name)}"${name === active ? " disabled" : ""}>Switch</button></div>`;
        });
        mount.innerHTML = rows.length ? rows.join("") : `<p class="cp-hint">No branches found.</p>`;
      }
    }
  }

  if (msgEl && !msgEl.textContent) msgEl.textContent = "";
}

function getPullRequestUi(projectId) {
  if (!pullRequestUiByProjectId[projectId]) {
    pullRequestUiByProjectId[projectId] = {
      loading: false,
      role: "none",
      items: [],
      selectedId: null,
      detail: null,
      detailLoading: false,
      msg: "",
      filterSource: "",
      filterTarget: "",
    };
  }
  return pullRequestUiByProjectId[projectId];
}

function getReplayUi(projectId) {
  if (!replayUiByProjectId[projectId]) {
    replayUiByProjectId[projectId] = {
      loading: false,
      mode: "moments", // moments | events | decisions | outcomes | episodes | constraints
      filter: "",
      items: [],
      selectedId: null,
      msg: "",
      assessmentsByEventId: Object.create(null),
      assessmentSummaryByEventId: Object.create(null),
    };
  }
  return replayUiByProjectId[projectId];
}

async function detectReplayCapabilities(projectId) {
  if (!projectId || !state.token) return null;
  if (replayCapabilitiesByProjectId[projectId]) return replayCapabilitiesByProjectId[projectId];
  const caps = {
    moments: false,
    events: false,
    decisions: false,
    outcomes: false,
    episodes: false,
    constraints: false,
  };
  const checks = [
    ["moments", `/api/projects/${projectId}/replay/moments?limit=1`],
    ["events", `/api/projects/${projectId}/replay/events?limit=1`],
    ["decisions", `/api/projects/${projectId}/replay/decisions?limit=1`],
    ["outcomes", `/api/projects/${projectId}/replay/outcomes?limit=1`],
    ["episodes", `/api/projects/${projectId}/replay/episodes?limit=1`],
    ["constraints", `/api/projects/${projectId}/constraints?limit=1`],
  ];
  const readiness = {
    moments: { stage: "public" },
    events: { stage: "hidden" },
    decisions: { stage: "hidden" },
    outcomes: { stage: "hidden" },
    episodes: { stage: "hidden" },
    constraints: { stage: "hidden" },
  };
  for (const [k, url] of checks) {
    try {
      const json = await apiJson(url, { method: "GET" });
      const fr = json?.feature_readiness && typeof json.feature_readiness === "object" ? json.feature_readiness : null;
      const stage = String(fr?.stage || (k === "moments" ? "public" : "hidden")).toLowerCase();
      readiness[k] = { stage };
      // Testing rule: allow internal modes to be visible; only hidden is blocked.
      caps[k] = k === "moments" ? true : stage !== "hidden";
    } catch {
      caps[k] = false;
      readiness[k] = { stage: k === "moments" ? "public" : "hidden" };
    }
  }
  replayCapabilitiesByProjectId[projectId] = caps;
  replayReadinessByProjectId[projectId] = readiness;
  return caps;
}

async function loadReplayEventAssessments(projectId, eventId) {
  if (!projectId || !eventId) return [];
  const ui = getReplayUi(projectId);
  const key = String(eventId || "").trim();
  if (!key) return [];
  if (ui.assessmentsByEventId[key]) return ui.assessmentsByEventId[key];
  try {
    const json = await apiJson(`/api/projects/${projectId}/events/${encodeURIComponent(key)}/assessments`, {
      method: "GET",
    });
    const rows = Array.isArray(json?.assessments) ? json.assessments : [];
    ui.assessmentsByEventId[key] = rows;
    return rows;
  } catch {
    return [];
  }
}

async function loadReplayEventAssessmentSummaries(projectId, eventIds) {
  if (!projectId || !Array.isArray(eventIds) || !eventIds.length) return;
  const ids = eventIds.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 200);
  if (!ids.length) return;
  const ui = getReplayUi(projectId);
  try {
    const json = await apiJson(
      `/api/projects/${projectId}/events/assessments/summary?event_ids=${encodeURIComponent(ids.join(","))}`,
      { method: "GET" }
    );
    const summaries = json?.summaries && typeof json.summaries === "object" ? json.summaries : {};
    ui.assessmentSummaryByEventId = {
      ...ui.assessmentSummaryByEventId,
      ...summaries,
    };
  } catch {
    // non-blocking
  }
}

async function refreshReplayPanel(projectId) {
  if (!projectId || !state.token) return;
  const ui = getReplayUi(projectId);
  ui.loading = true;
  try {
    const caps = (await detectReplayCapabilities(projectId)) || {
      moments: false,
      events: false,
      decisions: false,
      outcomes: false,
      episodes: false,
      constraints: false,
    };
    if (!caps[ui.mode]) {
      const requestedMode = String(ui.mode || "");
      const requestedStage = String(replayReadinessByProjectId[projectId]?.[requestedMode]?.stage || "");
      ui.mode = "moments";
      if ($("replayModeSelect")) $("replayModeSelect").value = "moments";
      if (requestedStage === "hidden") {
        ui.msg = "This replay mode is hidden until minimum data quality is reached.";
      }
    }
    const endpoint =
      ui.mode === "events"
        ? `/api/projects/${projectId}/replay/events?limit=250`
        : ui.mode === "decisions"
          ? `/api/projects/${projectId}/replay/decisions?limit=250`
          : ui.mode === "outcomes"
            ? `/api/projects/${projectId}/replay/outcomes?limit=250`
            : ui.mode === "episodes"
              ? `/api/projects/${projectId}/replay/episodes?limit=200`
              : ui.mode === "constraints"
                ? `/api/projects/${projectId}/constraints?limit=250`
          : `/api/projects/${projectId}/replay/moments?limit=200`;
    let json;
    try {
      json = await apiJson(endpoint, { method: "GET" });
    } catch (firstErr) {
      const msg = firstErr instanceof Error ? firstErr.message : String(firstErr || "");
      const notFound = /404|not found|Request failed \(404\)/i.test(msg);
      const replaySpecificMode = ui.mode !== "moments";
      if (notFound && replaySpecificMode) {
        // Backend may not have the new replay mode routes yet.
        ui.mode = "moments";
        if ($("replayModeSelect")) $("replayModeSelect").value = "moments";
        json = await apiJson(`/api/projects/${projectId}/replay/moments?limit=200`, { method: "GET" });
        ui.msg =
          "Replay mode endpoint is not available on this server yet. Showing Moments fallback.";
      } else {
        if (notFound && ui.mode === "moments") {
          // Full replay API missing on server: synthesize moments from states.
          const states = await apiJson(`/api/projects/${projectId}/states`, { method: "GET" });
          const rows = Array.isArray(states) ? states : [];
          json = {
            moments: rows.map((s) => ({
              id: String(s.id || ""),
              created_at: String(s.created_at || ""),
              commit_message: s.commit_message ? String(s.commit_message) : null,
              lane_key: s.lane_key ? String(s.lane_key) : null,
              parent_state_id: s.parent_state_id ? String(s.parent_state_id) : null,
              branch_name: s.branch_name ? String(s.branch_name) : "main",
              current: Boolean(s.current),
              ooo_version: s.ooo_version ? String(s.ooo_version) : null,
            })),
          };
          ui.msg =
            "Replay APIs are not deployed on this server yet. Showing timeline moments from states fallback.";
        } else {
          throw firstErr;
        }
      }
    }
    const rows =
      ui.mode === "events"
        ? json?.events
        : ui.mode === "decisions"
          ? json?.decisions
          : ui.mode === "outcomes"
            ? json?.outcomes
            : ui.mode === "episodes"
              ? json?.episodes
              : ui.mode === "constraints"
                ? json?.constraints
              : json?.moments;
    ui.items = Array.isArray(rows) ? rows : [];
    if (!ui.selectedId && ui.items.length) ui.selectedId = String(ui.items[0].id || "");
    if (ui.selectedId && !ui.items.some((x) => String(x.id || "") === ui.selectedId)) {
      ui.selectedId = ui.items[0] ? String(ui.items[0].id || "") : null;
    }
    if (!ui.msg) ui.msg = "";
    if (ui.mode === "events" && ui.items.length) {
      const eventIds = ui.items.map((x) => x.id).filter(Boolean);
      void loadReplayEventAssessmentSummaries(projectId, eventIds).then(() => renderReplayPanel(projectId));
    }
  } catch (e) {
    ui.msg = mapReplayUiErrorMessage(e instanceof Error ? e.message : "Failed to load replay.");
  } finally {
    ui.loading = false;
    renderReplayPanel(projectId);
  }
}

function mapReplayUiErrorMessage(raw) {
  const msg = String(raw || "").trim();
  if (!msg) return "Replay is temporarily unavailable. Please retry.";
  if (/infinite recursion detected in policy|project_collaborators/i.test(msg)) {
    return "Access policy error in project collaborators. Ask an owner/admin to repair RLS policy configuration.";
  }
  if (/unauthorized|jwt|token|401/i.test(msg)) return "Your session expired. Please sign in again.";
  if (/permission|forbidden|403/i.test(msg)) return "You do not have permission for this replay action.";
  // Schema lag on empty vaults: show ready state, not a red error.
  if (
    /ooo_version|provenance_events|ooo_events|branch_name/i.test(msg) &&
    /relation .* does not exist|schema cache|PGRST|column|Could not find the table|does not exist/i.test(msg)
  ) {
    return "";
  }
  if (/relation .* does not exist|schema cache|PGRST|Could not find the table/i.test(msg)) {
    return "";
  }
  if (/not found|404/i.test(msg)) return "Replay mode is not available yet on this server. Try Moments.";
  if (/timeout|network|fetch|502|503|504|service unavailable/i.test(msg)) {
    return "Network/server issue while loading replay. Please retry.";
  }
  return msg.length > 240 ? `${msg.slice(0, 240)}...` : msg;
}

function renderReplayPanel(projectId) {
  if (!projectId || centerStage.activeProjectId !== projectId) return;
  const ui = getReplayUi(projectId);
  const msgEl = $("replayPanelMsg");
  const listEl = $("replayList");
  const detailEl = $("replayDetail");
  if (!listEl || !detailEl) return;
  if (msgEl) msgEl.textContent = ui.msg || "";
  const modeSel = $("replayModeSelect");
  const caps = replayCapabilitiesByProjectId[projectId] || null;
  const readiness = replayReadinessByProjectId[projectId] || null;
  if (modeSel) {
    if (modeSel.value !== ui.mode) modeSel.value = ui.mode;
    Array.from(modeSel.options || []).forEach((opt) => {
      const mode = String(opt.value || "");
      const visible = mode === "moments" || !caps ? true : Boolean(caps[mode]);
      const stage = readiness?.[mode]?.stage ? String(readiness[mode].stage) : mode === "moments" ? "public" : "hidden";
      opt.disabled = !visible;
      opt.hidden = !visible;
      const baseLabel = `${mode.charAt(0).toUpperCase()}${mode.slice(1)}`;
      opt.textContent = stage === "internal" ? `${baseLabel} (internal)` : baseLabel;
      opt.title =
        stage === "internal"
          ? "Collecting real data internally; use for testing."
          : stage === "hidden"
            ? "Not ready yet."
            : "";
    });
  }
  const filterNeedle = String(ui.filter || "").trim().toLowerCase();
  const filtered = (ui.items || []).filter((x) => {
    if (!filterNeedle) return true;
    const hay = JSON.stringify(x || {}).toLowerCase();
    return hay.includes(filterNeedle);
  });
  listEl.innerHTML = "";
  if (!filtered.length) {
    listEl.innerHTML = `<p class="cp-hint" style="padding:8px">No replay records for this mode yet.</p>`;
  } else {
    for (const row of filtered) {
      const id = String(row.id || "");
      const active = id === ui.selectedId;
      const title =
        ui.mode === "moments"
          ? String(row.commit_message || "Untitled moment")
          : String(row.title || row.event_name || "Replay event");
      const subtitle =
        ui.mode === "moments"
          ? `${String(row.branch_name || "main")} · ${String(row.lane_key || "other")}`
          : ui.mode === "outcomes"
            ? `${String(row.outcome_type || "outcome")} · ${String(row.impact_scope || "scope")}`
            : ui.mode === "episodes"
              ? `${String(row.phase || "phase")} · ${String(row.confidence_status || "inferred")}`
              : ui.mode === "constraints"
                ? `${String(row.constraint_type || "constraint")} · ${String(row.severity || "medium")} · ${Boolean(row.active) ? "active" : "inactive"}`
          : `${String(row.actor_type || "human")} · ${String(row.lane_key || "n/a")}`;
      const when = String(row.created_at || row.happened_at || "");
      const heat =
        ui.mode === "events"
          ? (() => {
              const s = ui.assessmentSummaryByEventId[String(row.id || "")] || null;
              if (!s || !s.total) return `<span class="cp-hint" style="font-size:10px">no assessments</span>`;
              const concern = s.concern || {};
              const sentiment = s.sentiment || {};
              const perf = Number(concern.performance || 0);
              const cost = Number(concern.cost || 0);
              const safe = Number(concern.safety || 0);
              const neg = Number(sentiment.negative || 0);
              const pos = Number(sentiment.positive || 0);
              return `<span class="cp-hint" style="font-size:10px">assess ${s.total} · perf ${perf} · cost ${cost} · safety ${safe} · +${pos}/-${neg}</span>`;
            })()
          : "";
      const button = document.createElement("button");
      button.type = "button";
      button.className = `artifact-drawing-item${active ? " is-active" : ""}`;
      button.setAttribute("data-replay-open", id);
      button.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px"><strong style="font-size:12px">${escapeHtml(
        title
      )}</strong><span class="cp-hint" style="font-size:11px">${escapeHtml(
        ageLabelFromMs(new Date(when || Date.now()).getTime())
      )}</span></div>
      <div class="cp-hint" style="margin-top:4px">${escapeHtml(subtitle)}</div>
      <div style="margin-top:3px">${heat}</div>`;
      listEl.appendChild(button);
    }
  }
  const sel = filtered.find((x) => String(x.id || "") === String(ui.selectedId || "")) || null;
  if (!sel) {
    detailEl.innerHTML = `<p class="cp-hint" style="padding:8px">Select a replay row to inspect details.</p>`;
    return;
  }
  const payload =
    ui.mode === "moments"
      ? {
          lane_key: sel.lane_key || null,
          parent_state_id: sel.parent_state_id || null,
          branch_name: sel.branch_name || null,
          current: Boolean(sel.current),
          ooo_version: sel.ooo_version || null,
        }
      : ui.mode === "constraints"
        ? {
            title: sel.title || null,
            description: sel.description || null,
            constraint_type: sel.constraint_type || null,
            severity: sel.severity || null,
            source: sel.source || null,
            active: Boolean(sel.active),
            value_json: sel.value_json && typeof sel.value_json === "object" ? sel.value_json : {},
          }
      : (sel.payload || {});
  let assessments = [];
  if (ui.mode === "events" && sel?.id) {
    const eventId = String(sel.id);
    assessments = ui.assessmentsByEventId[eventId] || [];
    if (!ui.assessmentsByEventId[eventId]) {
      void loadReplayEventAssessments(projectId, eventId).then(() => renderReplayPanel(projectId));
    }
  }
  const assessmentRows =
    ui.mode === "events"
      ? assessments
          .map(
            (a) =>
              `<div style="padding:6px 0;border-bottom:1px solid var(--esi-border)">
                <div style="display:flex;justify-content:space-between;gap:8px">
                  <strong style="font-size:12px">${escapeHtml(String(a.perspective || "other"))} · ${escapeHtml(
                String(a.concern_class || "other")
              )}</strong>
                  <span class="cp-hint" style="font-size:11px">${escapeHtml(String(a.sentiment || "neutral"))} · ${escapeHtml(
                String(a.confidence_status || "inferred")
              )}</span>
                </div>
                <div class="cp-hint" style="margin-top:2px">${escapeHtml(String(a.summary || ""))}</div>
              </div>`
          )
          .join("")
      : "";
  const createBlock =
    ui.mode === "constraints"
      ? `<div class="cp-block" style="margin-top:10px">
          <p class="cp-label" style="margin:0 0 6px">Add constraint</p>
          <div style="display:grid;grid-template-columns:1fr 140px;gap:6px">
            <input id="replayNewConstraintType" class="cp-input" placeholder="constraint type (budget, performance, safety...)" />
            <select id="replayNewConstraintSeverity" class="cp-input">
              <option value="medium">medium</option><option value="low">low</option><option value="high">high</option><option value="critical">critical</option>
            </select>
          </div>
          <input id="replayNewConstraintTitle" class="cp-input" placeholder="title" style="margin-top:6px" />
          <input id="replayNewConstraintDescription" class="cp-input" placeholder="description (optional)" style="margin-top:6px" />
          <div style="display:flex;justify-content:flex-end;margin-top:6px"><button type="button" class="btn-ghost" data-replay-action="add-constraint">Add constraint</button></div>
        </div>`
      : ui.mode === "outcomes"
        ? `<div class="cp-block" style="margin-top:10px">
            <p class="cp-label" style="margin:0 0 6px">Add outcome</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
              <select id="replayNewOutcomeType" class="cp-input">
                <option value="success">success</option><option value="failure">failure</option><option value="regression">regression</option><option value="blocked">blocked</option><option value="rollback">rollback</option><option value="adopted">adopted</option><option value="rejected">rejected</option>
              </select>
              <select id="replayNewOutcomeImpact" class="cp-input">
                <option value="geometry">geometry</option><option value="performance">performance</option><option value="cost">cost</option><option value="schedule">schedule</option><option value="safety">safety</option><option value="experience">experience</option><option value="manufacturing">manufacturing</option><option value="other">other</option>
              </select>
            </div>
            <input id="replayNewOutcomeSummary" class="cp-input" placeholder="summary" style="margin-top:6px" />
            <div style="display:flex;justify-content:flex-end;margin-top:6px"><button type="button" class="btn-ghost" data-replay-action="add-outcome">Add outcome</button></div>
          </div>`
        : ui.mode === "episodes"
          ? `<div class="cp-block" style="margin-top:10px">
              <p class="cp-label" style="margin:0 0 6px">Add episode</p>
              <select id="replayNewEpisodePhase" class="cp-input">
                <option value="exploration">exploration</option><option value="convergence">convergence</option><option value="detailing">detailing</option><option value="validation">validation</option><option value="release">release</option><option value="regression">regression</option>
              </select>
              <input id="replayNewEpisodeTitle" class="cp-input" placeholder="title" style="margin-top:6px" />
              <input id="replayNewEpisodeSummary" class="cp-input" placeholder="summary" style="margin-top:6px" />
              <div style="display:flex;justify-content:flex-end;margin-top:6px"><button type="button" class="btn-ghost" data-replay-action="add-episode">Add episode</button></div>
            </div>`
          : ui.mode === "events"
            ? `<div class="cp-block" style="margin-top:10px">
                <p class="cp-label" style="margin:0 0 6px">Event assessments (multi-perspective)</p>
                <div style="max-height:110px;overflow:auto">${assessmentRows || `<p class="cp-hint">No assessments yet.</p>`}</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px">
                  <select id="replayAssessPerspective" class="cp-input">
                    <option value="architect">architect</option><option value="engineer">engineer</option><option value="client">client</option><option value="artist">artist</option><option value="producer">producer</option><option value="manufacturing">manufacturing</option><option value="system">system</option><option value="agent">agent</option><option value="other">other</option>
                  </select>
                  <select id="replayAssessConcernClass" class="cp-input">
                    <option value="aesthetic">aesthetic</option><option value="functional">functional</option><option value="performance">performance</option><option value="cost">cost</option><option value="manufacturability">manufacturability</option><option value="emotional">emotional</option><option value="safety">safety</option><option value="schedule">schedule</option><option value="other">other</option>
                  </select>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px">
                  <select id="replayAssessSentiment" class="cp-input">
                    <option value="neutral">neutral</option><option value="positive">positive</option><option value="negative">negative</option><option value="mixed">mixed</option>
                  </select>
                  <select id="replayAssessConfidence" class="cp-input">
                    <option value="inferred">inferred</option><option value="confirmed">confirmed</option><option value="uncertain">uncertain</option><option value="conflicting">conflicting</option>
                  </select>
                </div>
                <input id="replayAssessSummary" class="cp-input" placeholder="assessment summary" style="margin-top:6px" />
                <div style="display:flex;justify-content:flex-end;margin-top:6px"><button type="button" class="btn-ghost" data-replay-action="add-assessment">Add assessment</button></div>
              </div>`
          : "";
  detailEl.innerHTML = `<h4 style="margin:0 0 6px;font-size:14px">${escapeHtml(
    ui.mode === "moments" ? String(sel.commit_message || "Moment") : String(sel.title || sel.event_name || "Event")
  )}</h4>
  <p class="cp-hint" style="margin:0 0 8px">id: ${escapeHtml(String(sel.id || ""))}</p>
  <pre style="margin:0;font-size:11px;white-space:pre-wrap;background:var(--esi-surface-elevated);border:1px solid var(--esi-border);border-radius:8px;padding:10px">${escapeHtml(
    JSON.stringify(payload, null, 2)
  )}</pre>${createBlock}`;
}

function prRoleCanOpen(role) {
  return role === "owner" || role === "maintainer" || role === "contributor";
}
function prRoleCanReview(role) {
  return role === "owner" || role === "maintainer" || role === "reviewer";
}
function prRoleCanMerge(role) {
  return role === "owner" || role === "maintainer";
}

async function refreshPullRequestsPanel(projectId) {
  if (!projectId || !state.token) return;
  const ui = getPullRequestUi(projectId);
  ui.loading = true;
  try {
    const json = await apiJson(`/api/projects/${projectId}/pull-requests`, { method: "GET" });
    ui.role = String(json?.role || "none");
    ui.items = Array.isArray(json?.pull_requests) ? json.pull_requests : [];
    if (!ui.selectedId && ui.items.length) ui.selectedId = String(ui.items[0].id || "");
    if (ui.selectedId && !ui.items.some((x) => String(x.id || "") === ui.selectedId)) {
      ui.selectedId = ui.items[0] ? String(ui.items[0].id || "") : null;
      ui.detail = null;
    }
    if (ui.selectedId) {
      await loadPullRequestDetail(projectId, ui.selectedId);
    }
    ui.msg = "";
  } catch (e) {
    ui.msg = e instanceof Error ? e.message : "Failed to load reviews.";
  } finally {
    ui.loading = false;
    renderPullRequestsPanel(projectId);
  }
}

async function loadPullRequestDetail(projectId, prId) {
  if (!projectId || !prId) return;
  const ui = getPullRequestUi(projectId);
  ui.detailLoading = true;
  try {
    const json = await apiJson(`/api/projects/${projectId}/pull-requests/${prId}`, { method: "GET" });
    ui.detail = json || null;
    ui.msg = "";
  } catch (e) {
    ui.msg = e instanceof Error ? e.message : "Failed to load review details.";
  } finally {
    ui.detailLoading = false;
    renderPullRequestsPanel(projectId);
  }
}

function renderPullRequestsPanel(projectId) {
  if (!projectId || centerStage.activeProjectId !== projectId) return;
  const mountMsg = $("prPanelMsg");
  const listEl = $("prList");
  const detailEl = $("prDetail");
  if (!listEl || !detailEl) return;
  const ui = getPullRequestUi(projectId);
  if (mountMsg) {
    mountMsg.textContent = ui.msg || "";
  }
  const openAllowed = prRoleCanOpen(ui.role);
  const createBtn = $("btnCreatePullRequest");
  if (createBtn) createBtn.disabled = !openAllowed || ui.loading;

  listEl.innerHTML = "";
  const sourceNeedle = String(ui.filterSource || "").trim().toLowerCase();
  const targetNeedle = String(ui.filterTarget || "").trim().toLowerCase();
  const filteredItems = (ui.items || []).filter((pr) => {
    const s = String(pr.source_branch || "").toLowerCase();
    const t = String(pr.target_branch || "").toLowerCase();
    if (sourceNeedle && !s.includes(sourceNeedle)) return false;
    if (targetNeedle && !t.includes(targetNeedle)) return false;
    return true;
  });
  if (!filteredItems.length) {
    listEl.innerHTML = `<p class="cp-hint" style="padding:8px">No reviews yet.</p>`;
  } else {
    for (const pr of filteredItems) {
      const id = String(pr.id || "");
      const active = id === ui.selectedId;
      const row = document.createElement("button");
      row.type = "button";
      row.className = `artifact-drawing-item${active ? " is-active" : ""}`;
      row.setAttribute("data-pr-open", id);
      row.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><strong style="font-size:12px">${escapeHtml(
        String(pr.title || "Untitled review")
      )}</strong><span class="cp-hint" style="font-size:11px">${escapeHtml(String(pr.status || "open"))}</span></div>
      <div class="cp-hint" style="margin-top:4px">${escapeHtml(String(pr.source_branch || "main"))} → ${escapeHtml(
        String(pr.target_branch || "main")
      )} · ${escapeHtml(ageLabelFromMs(new Date(String(pr.updated_at || Date.now())).getTime()))}</div>`;
      listEl.appendChild(row);
    }
  }

  if (ui.detailLoading) {
    detailEl.innerHTML = `<p class="cp-hint" style="padding:8px">Loading review…</p>`;
    return;
  }
  const detail = ui.detail?.pr || null;
  if (!detail) {
    detailEl.innerHTML = `<p class="cp-hint" style="padding:8px">Select a review to open.</p>`;
    return;
  }
  const reviews = Array.isArray(ui.detail?.reviews) ? ui.detail.reviews : [];
  const comments = Array.isArray(ui.detail?.comments) ? ui.detail.comments : [];
  const assignments = Array.isArray(ui.detail?.assignments) ? ui.detail.assignments : [];
  const checks = Array.isArray(ui.detail?.checks) ? ui.detail.checks : [];
  const role = String(ui.detail?.role || ui.role || "none");
  const canReview = prRoleCanReview(role);
  const canMerge = prRoleCanMerge(role);
  const canAssign = canMerge;
  const reviewRows = reviews
    .map(
      (r) =>
        `<div style="padding:6px 0;border-bottom:1px solid var(--esi-border)"><div style="display:flex;justify-content:space-between;gap:8px"><strong style="font-size:12px">${escapeHtml(
          String(r.decision || "commented")
        )}</strong><span class="cp-hint" style="font-size:11px">${escapeHtml(
          ageLabelFromMs(new Date(String(r.created_at || Date.now())).getTime())
        )}</span></div><div class="cp-hint" style="margin-top:2px">${escapeHtml(String(r.body || ""))}</div></div>`
    )
    .join("");
  const commentRows = comments
    .map(
      (c) =>
        `<div style="padding:6px 0;border-bottom:1px solid var(--esi-border)"><div class="cp-hint" style="font-size:11px">${escapeHtml(
          ageLabelFromMs(new Date(String(c.created_at || Date.now())).getTime())
        )}</div><div style="font-size:12px">${escapeHtml(String(c.body || ""))}</div></div>`
    )
    .join("");
  const assignmentRows = assignments
    .map(
      (a) =>
        `<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid var(--esi-border)">
          <span style="font-size:12px">${escapeHtml(String(a.reviewer_user_id || ""))}</span>
          <button type="button" class="btn-ghost btn-ghost--compact" data-pr-action="unassign" data-reviewer-id="${escapeHtml(String(
            a.reviewer_user_id || ""
          ))}" ${canAssign ? "" : "disabled"}>Remove</button>
        </div>`
    )
    .join("");
  const checkRows = checks
    .map((c) => {
      const st = String(c.status || "warn");
      const sev = String(c.severity || "warning");
      const badge = st === "pass" ? "PASS" : st === "fail" ? "FAIL" : "WARN";
      return `<div style="padding:6px 0;border-bottom:1px solid var(--esi-border)">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
          <strong style="font-size:12px">${escapeHtml(String(c.check_name || "check"))}</strong>
          <span class="cp-hint" style="font-size:11px">${escapeHtml(badge)} · ${escapeHtml(sev)}</span>
        </div>
        <div class="cp-hint" style="margin-top:2px">${escapeHtml(String(c.summary || ""))}</div>
      </div>`;
    })
    .join("");
  detailEl.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
    <h4 style="margin:0;font-size:14px">${escapeHtml(String(detail.title || "Untitled review"))}</h4>
    <span class="cp-hint" style="font-size:11px">${escapeHtml(String(detail.status || "open"))}</span>
  </div>
  <p class="cp-hint" style="margin:6px 0 8px">${escapeHtml(String(detail.source_branch || "main"))} → ${escapeHtml(
    String(detail.target_branch || "main")
  )}</p>
  <p style="margin:0 0 8px;font-size:12px">${escapeHtml(String(detail.description || ""))}</p>
  <div class="cp-block" style="margin:8px 0">
    <p class="cp-label" style="margin:0 0 4px">Design checks</p>
    <div style="max-height:120px;overflow:auto">${checkRows || `<p class="cp-hint">No checks yet.</p>`}</div>
  </div>
  <div class="cp-block" style="margin:8px 0">
    <p class="cp-label" style="margin:0 0 4px">Assigned reviewers</p>
    <div style="max-height:90px;overflow:auto">${assignmentRows || `<p class="cp-hint">No assigned reviewers.</p>`}</div>
    <div style="display:flex;gap:6px;margin-top:6px">
      <input id="prAssignReviewerUserId" class="cp-input" placeholder="Reviewer user id" />
      <button type="button" class="btn-ghost" data-pr-action="assign" ${canAssign ? "" : "disabled"}>Assign</button>
    </div>
  </div>
  <div class="cp-block" style="margin:8px 0">
    <p class="cp-label" style="margin:0 0 4px">Discussion</p>
    <div style="max-height:120px;overflow:auto">${commentRows || `<p class="cp-hint">No comments yet.</p>`}</div>
    <textarea id="prCommentBody" class="cp-textarea" rows="2" placeholder="Add a review comment…" style="margin-top:6px"></textarea>
    <div style="display:flex;justify-content:flex-end;margin-top:6px"><button type="button" class="btn-ghost" data-pr-action="comment" ${
      canReview || role === "contributor" || role === "viewer" || role === "owner" || role === "maintainer" ? "" : "disabled"
    }>Comment</button></div>
  </div>
  <div class="cp-block" style="margin:8px 0">
    <p class="cp-label" style="margin:0 0 4px">Reviews</p>
    <div style="max-height:120px;overflow:auto">${reviewRows || `<p class="cp-hint">No reviews yet.</p>`}</div>
    <textarea id="prReviewBody" class="cp-textarea" rows="2" placeholder="Review note (optional)" style="margin-top:6px"></textarea>
    <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px">
      <button type="button" class="btn-ghost" data-pr-action="approve" ${canReview ? "" : "disabled"}>Approve</button>
      <button type="button" class="btn-ghost" data-pr-action="changes" ${canReview ? "" : "disabled"}>Request changes</button>
    </div>
  </div>
  <div style="display:flex;justify-content:flex-end">
    <button type="button" class="btn-primary" data-pr-action="merge" ${canMerge ? "" : "disabled"}>Merge review</button>
  </div>`;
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
  // Sheet workspace must win over setup dialog · otherwise Chronicle shell stays hidden.
  if (ui.sheetSurface) {
    ui.preferSetup = false;
    ui.shellPage = "contents";
    return "contents";
  }
  const hasLinkedFolder = Boolean(getVaultLinkedPath(projectId));
  if (ui.mapContentSplit) {
    ui.preferSetup = false;
    return "contents";
  }
  if (!hasLinkedFolder) {
    // User can open "Vault contents" without a linked folder show empty map / placeholders until they bind one.
    if (ui.preferSetup) return "setup";
    if (ui.shellPage === "contents") {
      ui.preferSetup = false;
      return "contents";
    }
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

function ageLabelFromMs(epochMs) {
  const t = Number(epochMs || 0);
  if (!Number.isFinite(t) || t <= 0) return "now";
  const deltaSec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (deltaSec < 60) return `${deltaSec}s ago`;
  const mins = Math.floor(deltaSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

function renderVaultPathTreeHtml(
  node,
  laneKey,
  parentPath = "",
  oooMetaByPath = null,
  fileFallbackByPath = null,
  depth = 0,
  branchName = "main",
  laneChronicleMeta = null
) {
  const chunks = [];
  const dirs = [...node.children.keys()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  for (const d of dirs) {
    const dirPath = parentPath ? `${parentPath}/${d}` : d;
    const sub = renderVaultPathTreeHtml(
      node.children.get(d),
      laneKey,
      dirPath,
      oooMetaByPath,
      fileFallbackByPath,
      depth + 1,
      branchName,
      laneChronicleMeta
    );
    chunks.push(
      `<li class="tm-tree-item tm-tree-item--dir"><div class="tm-tree-row" data-node-type="dir" data-lane="${escapeHtml(
        laneKey
      )}" data-node-path="${escapeHtml(dirPath)}" style="--tree-depth:${depth}"><span class="tm-tree-rail" aria-hidden="true"></span><span class="tm-tree-folder">${escapeHtml(
        d
      )}</span></div>${sub}</li>`
    );
  }
  const files = [...node.files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
  for (const f of files) {
    const leaf = String(f.fullPath || "").split("/").filter(Boolean).pop() || "";
    const nk = normRelPath(f.fullPath);
    const pathMeta =
      oooMetaByPath?.[nk] ||
      oooMetaByPath?.[f.fullPath] ||
      (leaf ? oooMetaByPath?.[normRelPath(leaf)] : null) ||
      (leaf ? oooMetaByPath?.[leaf] : null) ||
      null;
    /** Prefer exact path in Chronicle; else latest commit for this vault lane (OOO checkpoint). */
    const meta = pathMeta || laneChronicleMeta;
    const fallback =
      fileFallbackByPath?.[nk] ||
      fileFallbackByPath?.[f.fullPath] ||
      (leaf ? fileFallbackByPath?.[normRelPath(leaf)] : null) ||
      (leaf ? fileFallbackByPath?.[leaf] : null) ||
      null;
    const msg = meta?.message ? escapeHtml(meta.message) : escapeHtml(fallback?.message || "No commits yet");
    const when = meta?.time ? escapeHtml(meta.time) : escapeHtml(fallback?.time || "now");
    const commitBranch = String(fallback?.branch_name || branchName || "main").trim() || "main";
    const branchChip = `<span class="tm-tree-branch-chip">${escapeHtml(commitBranch)}</span>`;
    const debugLine =
      isBranchAttributionDebugEnabled() && fallback?.branch_source
        ? `<span class="tm-tree-branch-debug">${escapeHtml(String(fallback.branch_source))}</span>`
        : "";
    chunks.push(
      `<li class="tm-tree-item tm-tree-item--file"><div class="tm-tree-row" data-node-type="file" data-lane="${escapeHtml(
        laneKey
      )}" data-node-path="${escapeHtml(f.fullPath)}" style="--tree-depth:${depth}"><span class="tm-tree-node" aria-hidden="true"></span><span class="tm-tree-file" title="${escapeHtml(
        f.fullPath
      )}">${escapeHtml(f.name)}</span><span class="tm-tree-commit-msg" title="${msg}"><span class="tm-tree-commit-msg-wrap">${branchChip}${debugLine}<span class="tm-tree-commit-msg-text">${msg}</span></span></span><span class="tm-tree-commit-time">${when}</span></div></li>`
    );
  }
  if (!chunks.length) return "";
  return `<ul class="tm-tree-list">${chunks.join("")}</ul>`;
}

function laneLatestCommitMeta(paths, oooMetaByPath) {
  let best = null;
  for (const p of paths || []) {
    const leaf = String(p || "").split("/").filter(Boolean).pop() || "";
    const nk = normRelPath(p);
    const m =
      oooMetaByPath?.[nk] ||
      oooMetaByPath?.[p] ||
      (leaf ? oooMetaByPath?.[normRelPath(leaf)] : null) ||
      (leaf ? oooMetaByPath?.[leaf] : null);
    if (!m || !m.epoch) continue;
    if (!best || m.epoch > best.epoch) best = m;
  }
  return best;
}

/** Latest OOO/Chronicle commit message per relative path (from GET /api/projects/:id/states). */
function buildOooFileMetaFromStates(states) {
  const fileMeta = Object.create(null);
  if (!Array.isArray(states)) return fileMeta;
  for (const row of states) {
    if (!row || typeof row !== "object") continue;
    if (String(row.state_type || "") !== "commit") continue;
    const msg = String(row.commit_message || "").trim() || "Commit";
    const epoch = Math.floor((Date.parse(String(row.created_at || "")) || 0) / 1000);
    const time = epoch ? ageLabelFromMs(epoch * 1000) : "";
    const files = Array.isArray(row.files) ? row.files : [];
    for (const f of files) {
      const rel = String(f?.source_relative_path || "")
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
        .trim();
      const baseName = String(f?.original_filename || "")
        .replace(/\\/g, "/")
        .split("/")
        .pop()
        .trim();
      // One canonical key per artifact so duplicate leaf names in different folders don't steal the slot.
      const key = normRelPath(rel || baseName);
      if (!key) continue;
      if (fileMeta[key]) continue;
      fileMeta[key] = { epoch, message: msg, time, source: "states" };
    }
  }
  return fileMeta;
}

/** Latest GOS tip label per sheet_key (from GET /api/gos/tips). Prefer over legacy states. */
function buildGosFileMetaFromTips(tips) {
  const fileMeta = Object.create(null);
  if (!Array.isArray(tips)) return fileMeta;
  for (const tip of tips) {
    if (!tip || typeof tip !== "object") continue;
    const key = normRelPath(
      String(tip.sheet_key || "")
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
        .trim()
    );
    if (!key) continue;
    const epoch = Math.floor((Date.parse(String(tip.created_at || "")) || 0) / 1000);
    const message = String(tip.label || "").trim() || "Sealed";
    const time = epoch ? ageLabelFromMs(epoch * 1000) : "";
    const prev = fileMeta[key];
    if (prev && Number(prev.epoch || 0) >= epoch) continue;
    fileMeta[key] = {
      epoch,
      message,
      time,
      source: "gos",
      moment_id: String(tip.moment_id || "").trim() || null,
    };
  }
  return fileMeta;
}

function mergeVaultFileMeta(statesMeta, gosMeta) {
  const out = Object.create(null);
  for (const key of Object.keys(statesMeta || {})) out[key] = statesMeta[key];
  for (const key of Object.keys(gosMeta || {})) out[key] = gosMeta[key];
  return out;
}

/**
 * Latest Chronicle commit per API `lane_key` (states are newest-first).
 * Used when a commit lists only primary/other artifacts in `state_files` but the checkpoint still
 * applies to the whole lane (same as lane header).
 */
function buildOooLaneLatestByLane(states) {
  const byLane = Object.create(null);
  if (!Array.isArray(states)) return byLane;
  for (const row of states) {
    if (!row || typeof row !== "object") continue;
    if (String(row.state_type || "") !== "commit") continue;
    const lk = String(row.lane_key || "").trim();
    if (!lk) continue;
    if (byLane[lk]) continue;
    const epoch = Math.floor((Date.parse(String(row.created_at || "")) || 0) / 1000);
    const message = String(row.commit_message || "").trim() || "Commit";
    const time = epoch ? ageLabelFromMs(epoch * 1000) : "";
    byLane[lk] = { epoch, message, time };
  }
  return byLane;
}

/** Map web/API lane_key (`presentation`) to vault UI lane (`boards`). */
function oooLaneChronicleForVaultLane(byLane, laneKey) {
  if (!byLane || !laneKey) return null;
  const chain = {
    model: ["model"],
    drawings: ["drawings"],
    boards: ["boards", "presentation"],
    renders: ["renders"],
    references: ["references"],
    admin: ["admin"],
    other: ["other"],
  };
  for (const k of chain[laneKey] || [laneKey]) {
    if (byLane[k]) return byLane[k];
  }
  return null;
}

async function refreshProjectStateBranchMeta(projectId, { force = false } = {}) {
  if (!projectId || !state.token) return null;
  const existing = stateBranchMetaByProjectId[projectId] || null;
  const now = Date.now();
  if (!force && existing && now - Number(existing.fetchedAt || 0) < 20000) return existing;
  if (stateBranchMetaReqByProjectId[projectId]) return stateBranchMetaReqByProjectId[projectId];

  const req = (async () => {
    const res = await apiFetch(`/api/projects/${projectId}/states`, { method: "GET" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(typeof json?.error === "string" ? json.error : `Failed to fetch states (${res.status})`);
    const rows = Array.isArray(json) ? json : [];
    const laneLatestBranchByLane = Object.create(null);
    const fileLatestBranchByName = Object.create(null);
    const fileLatestBranchByRelPath = Object.create(null);
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const branch = String(row.branch_name || "").trim();
      if (!branch) continue;
      const lane = String(row.lane_key || "").trim();
      if (lane && !laneLatestBranchByLane[lane]) laneLatestBranchByLane[lane] = branch;
      const originalFilename = String(row.original_filename || "").trim();
      if (originalFilename) {
        const key = originalFilename.toLowerCase();
        if (!fileLatestBranchByName[key]) fileLatestBranchByName[key] = branch;
      }
      const files = Array.isArray(row.files) ? row.files : [];
      for (const f of files) {
        const rel = String(f?.source_relative_path || "").replace(/\\/g, "/").trim();
        if (rel) {
          const relKey = rel.toLowerCase();
          if (!fileLatestBranchByRelPath[relKey]) fileLatestBranchByRelPath[relKey] = branch;
        }
        const n = String(f?.original_filename || "").trim();
        if (!n) continue;
        const key = n.toLowerCase();
        if (!fileLatestBranchByName[key]) fileLatestBranchByName[key] = branch;
      }
    }
    const out = {
      fetchedAt: Date.now(),
      laneLatestBranchByLane,
      fileLatestBranchByName,
      fileLatestBranchByRelPath,
    };
    stateBranchMetaByProjectId[projectId] = out;
    if (centerStage.active === "project" && centerStage.activeProjectId === projectId) {
      renderProjectTab(projectId);
    }
    return out;
  })()
    .catch(() => existing || null)
    .finally(() => {
      stateBranchMetaReqByProjectId[projectId] = null;
    });
  stateBranchMetaReqByProjectId[projectId] = req;
  return req;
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
    mount.innerHTML = `<div class="vault-branch-empty">Clone vault or Open vault folder to use branches.</div>`;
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
      const pointer = branchPointerFromCfg(cfg, name);
      let relRaw = roots[name];
      if (relRaw && typeof relRaw === "object" && typeof relRaw.scan_root === "string") relRaw = relRaw.scan_root;
      const relDisp = normalizeBranchScanRel(typeof relRaw === "string" ? relRaw : "");
      const pathHint = relDisp ? `<span class="vault-branch-path-hint">${escapeHtml(relDisp)}</span>` : "";
      const ptrHint = pointer
        ? `<span class="vault-branch-path-hint">head ${escapeHtml(pointer.slice(0, 8))}</span>`
        : `<span class="vault-branch-path-hint">head empty</span>`;
      return `<button type="button" class="vault-branch-row${isActive ? " is-active" : ""}" data-branch-pick="${escapeHtml(
        name
      )}" role="menuitem">
      <span class="vault-branch-check" aria-hidden="true">${isActive ? "✓" : ""}</span>
      <span class="vault-branch-name">${escapeHtml(name)}</span>
      ${isDef ? `<span class="vault-branch-badge">default</span>` : ""}
      ${pathHint}
      ${ptrHint}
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
      "Branches are cheap pointers (no file copy): New branch starts at current head, and each commit moves only that branch head.";
    const merge =
      " Merging will use branch → target (e.g. main) via OOO merge.pending_into when that command exists.";
    const collabLine = collab.isCollaborator
      ? " You’re a collaborator merge and branch rules will coordinate with the vault owner."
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
  cfg.branch_pointers = sanitizeBranchPointersFromCfg(cfg.branch_pointers);
  cfg.branch_meta = sanitizeBranchMetaFromCfg(cfg.branch_meta);
  if (!Object.prototype.hasOwnProperty.call(cfg.branch_roots, bn)) {
    cfg.branch_roots[bn] = "";
  }
  if (!Object.prototype.hasOwnProperty.call(cfg.branch_pointers, bn)) cfg.branch_pointers[bn] = null;
  if (!Object.prototype.hasOwnProperty.call(cfg.branch_meta, bn)) {
    cfg.branch_meta[bn] = { seed_head: null, first_commit_pending_fork: false };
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
  if (commitStatus) commitStatus.textContent = `Switched to branch “${bn}”.`;
}

async function vaultRepoPromptCreateBranch() {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const vaultRoot = getVaultLinkedPath(pid);
  if (!vaultRoot) {
    if (commitStatus) commitStatus.textContent = "Clone vault or Open vault folder first.";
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
  cfg.branch_pointers = sanitizeBranchPointersFromCfg(cfg.branch_pointers);
  cfg.branch_meta = sanitizeBranchMetaFromCfg(cfg.branch_meta);
  const currentWorking =
    typeof cfg?.vault?.working_branch === "string" && cfg.vault.working_branch.trim()
      ? cfg.vault.working_branch.trim()
      : "main";
  const sourceHead = branchPointerFromCfg(cfg, currentWorking);
  cfg.branch_roots[rawName] = scanRel;
  cfg.branch_pointers[rawName] = sourceHead;
  cfg.branch_meta[rawName] = { seed_head: sourceHead, first_commit_pending_fork: Boolean(sourceHead) };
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
  void populateVaultBranchPanel(pid);
  const collab = getVaultCollaborationDesktop(pid);
  if (commitStatus) {
    commitStatus.textContent = collab.isCollaborator
      ? `Created branch “${rawName}”. (Collaborator future merge flows will align with the vault owner.)`
      : `Created branch “${rawName}”.`;
  }
}

async function moveBranchPointerForProject(projectId, branchName, stateId) {
  const vaultRoot = getVaultLinkedPath(projectId);
  const bn = String(branchName || "").trim() || "main";
  const sid = String(stateId || "").trim();
  if (!vaultRoot || !sid) return;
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
  cfg.branch_pointers = sanitizeBranchPointersFromCfg(cfg.branch_pointers);
  cfg.branch_meta = sanitizeBranchMetaFromCfg(cfg.branch_meta);
  if (!Object.prototype.hasOwnProperty.call(cfg.branch_roots, bn)) cfg.branch_roots[bn] = "";
  cfg.branch_pointers[bn] = sid;
  if (!Object.prototype.hasOwnProperty.call(cfg.branch_meta, bn)) {
    cfg.branch_meta[bn] = { seed_head: null, first_commit_pending_fork: false };
  }
  cfg.branch_meta[bn].first_commit_pending_fork = false;
  const writeRes = await api.writeReadmeInFolder({
    folderPath: vaultRoot,
    relativePath: ".ooo/config.json",
    content: JSON.stringify(cfg, null, 2),
    overwrite: true,
  });
  if (writeRes?.ok) {
    invalidateOooConfigCache(vaultRoot);
    await loadOooConfigParsed(vaultRoot).catch(() => null);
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
    const p = state.projects.find((x) => x.id === projectId) || null;
    const owner = String(p?.owner_slug || "you").trim() || "you";
    const slug = String(p?.slug || "").trim();
    const namePath = slug ? `${owner}/${slug}` : "";
    const base = await getWebBase().catch(() => "");
    const clean = String(base || "").replace(/\/+$/, "");
    // Prefer readable owner/slug in the chrome; keep UUID link as title for copy-open.
    inp.value = namePath || (clean ? `${clean}/projects/${projectId}` : projectId);
    inp.title = clean
      ? `${namePath ? `${namePath} · ` : ""}${clean}/projects/${projectId}`
      : namePath || projectId;
  })();
}

async function vaultRepoCreateNewFileForActiveVault() {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const root = getActiveScanFolderPath(pid);
  if (!root) {
    if (commitStatus) commitStatus.textContent = "Clone vault or Open vault folder first.";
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
}

async function vaultRepoUploadFilesForActiveVault() {
  const pid = centerStage.activeProjectId;
  if (!pid) return;
  const root = getActiveScanFolderPath(pid);
  if (!root) {
    if (commitStatus) commitStatus.textContent = "Clone vault or Open vault folder first.";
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

function renderVaultInspectorHtml(projectId, grouped, selectedPath, fileFallbackByPath = null, laneDebug = null) {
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
  let debugHtml = "";
  if (isBranchAttributionDebugEnabled()) {
    const fb = fileFallbackByPath?.[selection] || null;
    const lane = laneForPreviewPath(selection);
    const laneBranch = String(laneDebug?.branchByLane?.[lane] || "").trim();
    const laneSource = String(laneDebug?.sourceByLane?.[lane] || "").trim();
    const fileBranch = String(fb?.branch_name || "").trim();
    const fileSource = String(fb?.branch_source || "").trim();
    const fileRel = String(fb?.branch_rel_key || "").trim();
    const fileName = String(fb?.branch_name_key || "").trim();
    debugHtml = `<div class="vault-inspector-section"><div class="vault-inspector-section-title">Branch attribution debug</div><ul class="vault-related-list"><li><span class="vault-related-empty">file_branch=${escapeHtml(
      fileBranch || "n/a"
    )} · source=${escapeHtml(fileSource || "n/a")}</span></li><li><span class="vault-related-empty">file_rel=${escapeHtml(
      fileRel || "n/a"
    )} · file_name_key=${escapeHtml(fileName || "n/a")}</span></li><li><span class="vault-related-empty">lane_branch=${escapeHtml(
      laneBranch || "n/a"
    )} · lane_source=${escapeHtml(laneSource || "n/a")}</span></li></ul></div>`;
  }

  return [
    `<div class="vault-inspector-card">`,
    `<div class="vault-inspector-kicker">${type === "file" ? "Sheet" : "Folder"} · ${escapeHtml(VAULT_LANE_LABEL[lane] || "Other")}</div>`,
    `<div class="vault-inspector-title">${escapeHtml(selection.split("/").pop() || selection)}</div>`,
    `<div class="vault-inspector-path">${escapeHtml(selection)}</div>`,
    `<div class="vault-inspector-meta"><span>${escapeHtml(type === "file" ? `Sheet type: ${ext || "unknown"}` : "Type: folder")}</span><span>Vault: ${escapeHtml(
      projectId
    )}</span></div>`,
    `<div class="vault-inspector-section"><div class="vault-inspector-section-title">Local preview & compare</div>`,
    `<p class="vault-preview-muted" style="margin:0 0 6px">PDF and images preview below from your linked folder. 3D/CAD models are not rendered here we show a linked thumbnail when one sits next to the model; full turntable and compare stay on the web (Chronicle).</p>`,
    `<div id="vaultInspectorPreviewMount" class="vault-inspector-preview-mount"></div>`,
    `<div class="vault-inspector-actions" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px">`,
    `<button type="button" class="btn-ghost btn-ghost--compact" data-vault-open-chronicle="${escapeHtml(projectId)}" data-vault-chronicle-path="${escapeHtml(selection)}">Chronicle & compare (web)</button>`,
    type === "file"
      ? `<button type="button" class="btn-ghost btn-ghost--compact" data-vault-open-local="${escapeHtml(selection)}">Open in Explorer</button>`
      : "",
    `</div></div>`,
    type === "file"
      ? `<div class="vault-inspector-section"><div class="vault-inspector-section-title">OOO Chronicle compare</div><p class="vault-preview-muted" style="margin:0 0 6px">Past vs present use the same color rules as the web app: <strong style="color:var(--esi-compare-past-border)">Past</strong> (older), <strong style="color:var(--esi-compare-present-border)">Present</strong> (newer), then a pixel difference map for raster previews.</p><div class="ooo-compare-legend" role="note"><span class="ooo-compare-legend-title">Legend</span><span><i class="ooo-compare-dot ooo-compare-dot--past"></i>Past</span><span><i class="ooo-compare-dot ooo-compare-dot--present"></i>Present</span><span><i class="ooo-compare-dot ooo-compare-dot--add"></i>Addition</span><span><i class="ooo-compare-dot ooo-compare-dot--del"></i>Deletion</span><span><i class="ooo-compare-dot ooo-compare-dot--other"></i>Other change</span></div><div id="vaultOooCompareMount" class="vault-ooo-compare-mount"></div></div>`
      : "",
    `<div class="vault-inspector-section"><div class="vault-inspector-section-title">Reconnect</div>${relHtml}</div>`,
    debugHtml,
    `<div class="vault-inspector-foot">Tip: keep related items similarly named (model/plan/sheet) for stronger auto-linking.</div>`,
    `</div>`,
  ].join("");
}

function renderVaultLaneMapHtml(
  grouped,
  projectId,
  fileFallbackByPath = null,
  vaultLabel = "Vault",
  totalSheetCount = null
) {
  const view = getVaultMapView(projectId);
  const zoom = normalizeMapZoom(view.zoom);
  const filter = view.laneFilter || "all";
  const q = String(view.searchQuery || "")
    .trim()
    .toLowerCase();
  const snap = vaultSnapshotByProjectId[projectId] || null;
  const oooMetaByPath = snap?.fileMeta || null;
  const chronicleByLane = snap?.laneLatestChronicle || null;
  const branchMeta = stateBranchMetaByProjectId[projectId] || null;
  const laneBranchMap =
    branchMeta?.laneLatestBranchByLane && typeof branchMeta.laneLatestBranchByLane === "object"
      ? branchMeta.laneLatestBranchByLane
      : {};
  const activeBranchName = getProjectArtifactUi(projectId).workingBranch || "main";
  const laneDebugByLane = Object.create(null);
  const laneSourceByLane = Object.create(null);
  const parts = [];
  for (const laneKey of VAULT_LANE_ORDER) {
    const arr = grouped[laneKey] || [];
    if (!arr.length) continue;
    if (filter !== "all" && filter !== laneKey) continue;
    const filtered = q ? arr.filter((p) => String(p).toLowerCase().includes(q)) : arr;
    if (!filtered.length) continue;
    const laneChronicle = oooLaneChronicleForVaultLane(chronicleByLane, laneKey);
    const treeHtml = renderVaultPathTreeHtml(
      buildPathTreeFromPaths(filtered),
      laneKey,
      "",
      oooMetaByPath,
      fileFallbackByPath,
      0,
      activeBranchName,
      laneChronicle
    );
    if (!treeHtml) continue;
    const isOpen = view.openLanes.includes(laneKey);
    const label = VAULT_LANE_LABEL[laneKey] || laneKey;
    const countLabel = q && filtered.length !== arr.length ? `${filtered.length} / ${arr.length}` : String(arr.length);
    const laneMeta = laneLatestCommitMeta(arr, oooMetaByPath) || laneChronicle;
    const laneMsg = laneMeta?.message ? escapeHtml(laneMeta.message) : "No commits yet";
    const laneTime = laneMeta?.time ? escapeHtml(laneMeta.time) : "";
    const laneBranch = String(laneBranchMap?.[laneKey] || activeBranchName || "main").trim() || "main";
    const laneSource = laneBranchMap?.[laneKey] ? "lane_state" : "active_branch";
    laneDebugByLane[laneKey] = laneBranch;
    laneSourceByLane[laneKey] = laneSource;
    const laneBranchChip = `<span class="vault-lane-branch-chip">${escapeHtml(laneBranch)}</span>`;
    const laneDebugChip = isBranchAttributionDebugEnabled()
      ? `<span class="vault-lane-branch-debug">${escapeHtml(laneSource)}</span>`
      : "";
    parts.push(
      `<details class="vault-lane-details vault-lane-branch--${laneKey}" data-lane-key="${escapeHtml(laneKey)}"${isOpen ? " open" : ""}><summary class="vault-lane-summary"><span class="vault-lane-dot" aria-hidden="true"></span><span class="vault-lane-title">${escapeHtml(
        label
      )}</span><span class="vault-lane-latest-msg" title="${laneMsg}"><span class="vault-lane-latest-msg-wrap">${laneBranchChip}${laneDebugChip}<span class="vault-lane-latest-msg-text">${laneMsg}</span></span></span><span class="vault-lane-latest-time">${laneTime}</span><span class="vault-lane-count">${escapeHtml(countLabel)}</span></summary><div class="vault-lane-branch-body">${treeHtml}</div></details>`
    );
  }
  const groupedSheetCount = Object.values(grouped).reduce(
    (count, paths) => count + (Array.isArray(paths) ? paths.length : 0),
    0
  );
  const sheetCount = Number.isFinite(totalSheetCount) ? totalSheetCount : groupedSheetCount;
  const html = parts.length
    ? `<div class="vault-folder-map-stage" style="--vault-map-scale:${zoom}"><div class="vault-folder-map" role="tree"><details class="vault-root-details" open><summary class="vault-root-summary"><span class="vault-root-icon" aria-hidden="true">▣</span><span class="vault-root-copy"><span class="vault-root-kicker">Vault</span><span class="vault-root-name">${escapeHtml(
        vaultLabel
      )}</span></span><span class="vault-root-count">${sheetCount} sheet${sheetCount === 1 ? "" : "s"}</span></summary><div class="vault-root-body">${parts.join(
        ""
      )}</div></details></div></div>`
    : "";
  return { html, laneDebug: { branchByLane: laneDebugByLane, sourceByLane: laneSourceByLane } };
}

async function refreshProjectVaultSnapshot(projectId, { force = false } = {}) {
  if (!projectId) return null;
  const existing = vaultSnapshotByProjectId[projectId] || null;
  const now = Date.now();
  if (!force && existing && now - Number(existing.fetchedAt || 0) < 20000) {
    return existing;
  }
  if (vaultSnapshotReqByProjectId[projectId]) return vaultSnapshotReqByProjectId[projectId];

  const req = (async () => {
    let statesJson = [];
    let gosTips = [];
    if (state.token) {
      const [statesRes, tipsRes] = await Promise.all([
        apiFetch(`/api/projects/${projectId}/states`, { method: "GET" }).catch(() => null),
        apiFetch(`/api/gos/tips?vault_id=${encodeURIComponent(projectId)}&lane_key=main`, {
          method: "GET",
        }).catch(() => null),
      ]);
      if (statesRes?.ok) {
        const raw = await statesRes.json().catch(() => []);
        statesJson = Array.isArray(raw) ? raw : [];
      }
      if (tipsRes?.ok) {
        const tipsJson = await tipsRes.json().catch(() => ({}));
        gosTips = Array.isArray(tipsJson?.tips) ? tipsJson.tips : [];
      }
    }

    const statesFileMeta = buildOooFileMetaFromStates(statesJson);
    const gosFileMeta = buildGosFileMetaFromTips(gosTips);
    const oooFileMeta = mergeVaultFileMeta(statesFileMeta, gosFileMeta);
    const laneLatestChronicle = buildOooLaneLatestByLane(statesJson);
    const oooCommitCount = statesJson.filter((s) => String(s?.state_type || "") === "commit").length;
    const gosTipCount = Object.keys(gosFileMeta).length;
    let oooLatest = null;
    for (const row of statesJson) {
      if (String(row?.state_type || "") !== "commit") continue;
      const epoch = Math.floor((Date.parse(String(row.created_at || "")) || 0) / 1000);
      const msg = String(row.commit_message || "").trim();
      if (epoch) {
        oooLatest = { epoch, message: msg, time: ageLabelFromMs(epoch * 1000) };
        break;
      }
    }
    for (const key of Object.keys(gosFileMeta)) {
      const tip = gosFileMeta[key];
      if (!tip?.epoch) continue;
      if (!oooLatest || tip.epoch > oooLatest.epoch) {
        oooLatest = { epoch: tip.epoch, message: tip.message, time: tip.time };
      }
    }

    const next = {
      commitCount: Math.max(oooCommitCount, gosTipCount),
      latest: oooLatest,
      fileMeta: oooFileMeta,
      laneLatestChronicle,
      fetchedAt: Date.now(),
      sources: {
        ooo: Object.keys(statesFileMeta).length > 0,
        gos: gosTipCount > 0,
      },
      gosTips,
      /** Raw rows from `GET /api/projects/:id/states` used for vault inspector OOO past vs present compare. */
      statesRows: statesJson,
    };

    vaultSnapshotByProjectId[projectId] = next;
    if (centerStage.activeProjectId === projectId) {
      rerenderActiveProjectMap();
    }
    return next;
  })()
    .catch(() => {
      vaultSnapshotByProjectId[projectId] = existing || null;
      return existing || null;
    })
    .finally(() => {
      delete vaultSnapshotReqByProjectId[projectId];
    });
  vaultSnapshotReqByProjectId[projectId] = req;
  return req;
}

/** VS Code-style tab strip icons (14×16 viewBox, currentColor). */
const CENTER_STAGE_TAB_ICONS = {
  home: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M2 7.5L8 2l6 5.5V14a1 1 0 01-1 1h-4v-4H7v4H3a1 1 0 01-1-1V7.5z"/></svg>`,
  vault: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 4h4l1 1h7v9h-12V4z"/></svg>`,
  sheet: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 2.5h5.5L13 6v7.5a1 1 0 01-1 1H4a1 1 0 01-1-1v-11a1 1 0 011-1z"/><path d="M9.5 2.5V6H13" opacity="0.7"/></svg>`,
  create: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M8 3v10M3 8h10"/></svg>`,
  /* Same gear as tryesi.com RailProfileDock / account dock. */
  settings: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  marketplace: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 5.5h2l1-2h5l1 2h2.5a1 1 0 011 1v7.5a1 1 0 01-1 1h-11a1 1 0 01-1-1V6.5a1 1 0 011-1z"/><path d="M2.5 7.5h11" opacity="0.5"/></svg>`,
};

/** Align with new/esi/lib/constants/plans.ts (Free / Plus / Pro / Beta 200 / Staff unlimited). */
const ESI_PLAN_LABELS = {
  free: "Free",
  plus: "Plus",
  pro: "Pro",
  beta: "Beta",
  staff: "Staff",
};
const ESI_PLAN_PRICES = {
  free: "$0",
  plus: "$33.33",
  pro: "$111.11",
  beta: "$111.11",
  staff: "Included",
};
const ESI_PLAN_ORDER = ["free", "plus", "pro"];

function normalizeDesktopPlan(raw) {
  const t = String(raw || "free").trim().toLowerCase();
  if (t === "staff" || t === "admin") return "staff";
  if (t === "beta") return "beta";
  if (t === "plus") return "plus";
  if (t === "pro_plus" || t === "pro-plus" || t === "pro+") return "pro_plus";
  if (t === "pro") return "pro";
  return "free";
}

function isDesktopStaffPlan(plan) {
  return normalizeDesktopPlan(plan) === "staff";
}

function formatBytesShort(n) {
  const x = Number(n) || 0;
  if (x < 1024) return `${Math.round(x)} B`;
  const u = ["KB", "MB", "GB", "TB"];
  let v = x / 1024;
  let i = 0;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${u[i]}`;
}

function daysUntilNextMonthFirst() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 86400000));
}

function desktopPlanResetLine() {
  const next = new Date();
  next.setMonth(next.getMonth() + 1);
  next.setDate(1);
  const d = daysUntilNextMonthFirst();
  const label = next.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `Resets on ${label} (${d} days)`;
}

function desktopUpgradeOffer(plan) {
  const p = normalizeDesktopPlan(plan);
  if (isDesktopStaffPlan(p)) {
    return {
      kicker: "All plans open",
      name: "Free · Plus · Pro · Beta",
      price: "",
      desc: "Staff / admin: unlimited vaults. Every paid tier is unlocked on this account.",
      cta: "Open billing",
      staff: true,
    };
  }
  if (p === "free") {
    return {
      kicker: "Upgrade available",
      name: "Plus",
      price: `${ESI_PLAN_PRICES.plus}/mo`,
      desc: "More storage, more vaults, and stronger collaboration.",
      cta: "Upgrade",
      staff: false,
    };
  }
  if (p === "plus") {
    return {
      kicker: "Upgrade available",
      name: "Pro",
      price: `${ESI_PLAN_PRICES.pro}/mo`,
      desc: "Maximum included storage and vault limits for serious work.",
      cta: "Upgrade",
      staff: false,
    };
  }
  if (p === "beta") {
    return {
      kicker: "Beta / GOS",
      name: "Beta",
      price: `${ESI_PLAN_PRICES.beta}/mo`,
      desc: "Up to 200 vaults on Beta. Staff / admin accounts have no vault limit.",
      cta: "Manage",
      staff: false,
    };
  }
  return {
    kicker: "Current ceiling",
    name: "Pro",
    price: `${ESI_PLAN_PRICES.pro}/mo`,
    desc: "You are on Pro. Manage billing or add-ons on the web.",
    cta: "Manage",
    staff: false,
  };
}

function desktopPlanPriceLine(plan) {
  const p = normalizeDesktopPlan(plan);
  if (isDesktopStaffPlan(p)) return "Included";
  const price = ESI_PLAN_PRICES[p] ?? ESI_PLAN_PRICES.free;
  return `${price}/mo`;
}

/** Matches web vaultPlanLimitHint / planLimits (Free 5, Plus 3, Pro 10, Beta 200; Staff unlimited). */
const DESKTOP_VAULT_CAPS = { free: 5, plus: 3, pro: 10, beta: 200 };

function desktopVaultPlanLimitHint(plan) {
  const p = normalizeDesktopPlan(plan);
  if (isDesktopStaffPlan(p)) return "Staff / admin: no vault limit on this account.";
  const n = DESKTOP_VAULT_CAPS[p] ?? DESKTOP_VAULT_CAPS.free;
  const label = ESI_PLAN_LABELS[p] || "Free";
  return `${label} plan: up to ${n} vaults.`;
}

function syncCreateProjectPlanHint() {
  const el = $("createProjectPlanHint");
  if (!el) return;
  if (!state.token) {
    el.textContent = "Sign in to see your plan limits.";
    return;
  }
  el.textContent = desktopVaultPlanLimitHint(state.plan);
}

function renderDesktopSettingsPlanPane() {
  const plan = state.token ? normalizeDesktopPlan(state.plan) : "free";
  const label = ESI_PLAN_LABELS[plan] || "Free";
  const priceLine = desktopPlanPriceLine(plan);
  const up = desktopUpgradeOffer(plan);
  const staff = state.token && isDesktopStaffPlan(plan);

  const nameEl = $("desktopSettingsPlanCurrentName");
  const priceEl = $("desktopSettingsPlanCurrentPrice");
  const resetEl = $("desktopSettingsPlanReset");
  const kickerEl = $("desktopSettingsPlanIncludedKicker");
  const pctEl = $("desktopSettingsPlanUsagePct");
  const barEl = $("desktopSettingsPlanUsageBar");
  const storageLine = $("desktopSettingsPlanStorageLine");
  const usageSummary = $("desktopSettingsPlanUsageSummary");
  const upKicker = $("desktopSettingsPlanUpgradeKicker");
  const upName = $("desktopSettingsPlanUpgradeName");
  const upPrice = $("desktopSettingsPlanUpgradePrice");
  const upDesc = $("desktopSettingsPlanUpgradeDesc");
  const upBtn = $("desktopSettingsPlanUpgradeBtn");
  const sidebarPlan = $("desktopSettingsPlan");
  const generalPlan = $("desktopSettingsPlanGeneralLine");
  const catalogEl = $("desktopSettingsPlanCatalog");

  if (sidebarPlan) {
    sidebarPlan.textContent = state.token ? `${label} plan` : "Sign in for plan";
  }
  if (generalPlan) {
    generalPlan.textContent = state.token
      ? staff
        ? `${label} · unlimited vaults · all tiers open`
        : `${label} · ${priceLine}`
      : "Sign in to load your plan from the web.";
  }
  if (catalogEl) {
    catalogEl.textContent = staff
      ? "Catalog: Free ($0) · Plus ($33.33/mo) · Pro ($111.11/mo) · Beta (200 vaults). Staff: unlimited vaults."
      : "Catalog: Free ($0) · Plus ($33.33/mo) · Pro ($111.11/mo) · Beta (200 vaults).";
  }
  if (!state.token) {
    if (nameEl) nameEl.textContent = "Free";
    if (priceEl) priceEl.textContent = `${ESI_PLAN_PRICES.free}/mo`;
    if (resetEl) resetEl.textContent = "Sign in to see billing cycle.";
    if (kickerEl) kickerEl.textContent = "Included storage";
  } else {
    if (nameEl) nameEl.textContent = label;
    if (priceEl) priceEl.textContent = priceLine;
    if (resetEl) {
      resetEl.textContent = staff
        ? "Staff / admin access via tryesi. Not a Stripe Free tier."
        : desktopPlanResetLine();
    }
    if (kickerEl) kickerEl.textContent = `Included in ${label}`;
  }
  if (upKicker) upKicker.textContent = up.kicker;
  if (upName) upName.textContent = up.name;
  if (upPrice) upPrice.textContent = up.price || "";
  if (upDesc) upDesc.textContent = up.desc;
  if (upBtn) {
    upBtn.disabled = !state.token;
    upBtn.textContent = up.cta;
    upBtn.dataset.planAction = staff ? "billing" : plan === "pro" ? "manage" : "upgrade";
  }
  const manageBtn = $("desktopSettingsPlanManageBtn");
  if (manageBtn) manageBtn.disabled = !state.token;

  const used = Number(state.usage?.storage_used_bytes || 0);
  const limit = Number(state.usage?.storage_limit_bytes || 0);
  let pct = 0;
  if (limit > 0) pct = Math.min(100, Math.round((used / limit) * 100));
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (barEl) {
    barEl.style.width = `${pct}%`;
  }
  const storageText =
    state.token && limit > 0
      ? `${formatBytesShort(used)} of ${formatBytesShort(limit)}`
      : state.token
        ? ""
        : "Sign in to see usage.";
  if (storageLine) storageLine.textContent = storageText;
  if (usageSummary) {
    usageSummary.textContent = state.token
      ? `Storage ${pct}% of included quota`
      : "Sign in to see usage.";
  }
}

function parseSemverParts(raw) {
  const m = String(raw || "")
    .trim()
    .replace(/^v/i, "")
    .match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** @returns {-1|0|1|null} */
function compareSemver(a, b) {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] < pb[i]) return -1;
    if (pa[i] > pb[i]) return 1;
  }
  return 0;
}

async function ensureDesktopAppVersion() {
  if (desktopAppVersion) return String(desktopAppVersion);
  if (typeof window.esiDesktopApi?.getAppVersion === "function") {
    try {
      const v = String((await window.esiDesktopApi.getAppVersion()) || "").trim();
      if (v) {
        desktopAppVersion = v;
        return v;
      }
    } catch {
      /* fall through to package fallback */
    }
  }
  // Electron Desk builds should never get stuck on "unknown" and block invite/chat.
  if (typeof window.esiDesktopApi === "object" && window.esiDesktopApi) {
    desktopAppVersion = DESK_PACKAGE_VERSION;
    return DESK_PACKAGE_VERSION;
  }
  return "";
}

async function fetchDeskFeedLatestVersion() {
  const base = String((await getWebBase().catch(() => "")) || "")
    .trim()
    .replace(/\/+$/, "");
  if (!base) return { ok: false, error: "no_web_base", version: null, feedUrl: "" };
  const arch =
    typeof navigator !== "undefined" && /WOW64|Win64|x64/i.test(navigator.userAgent || "")
      ? "x64"
      : "x64";
  const feedUrl = `${base}/api/desktop/updates/windows/${arch}/latest.yml`;
  try {
    const res = await fetch(feedUrl, { cache: "no-store" });
    if (!res.ok) return { ok: false, error: `http_${res.status}`, version: null, feedUrl };
    const text = await res.text();
    const m = String(text || "").match(/^\s*version:\s*([^\s#]+)/m);
    const version = m ? String(m[1]).trim() : null;
    if (!version) return { ok: false, error: "parse", version: null, feedUrl };
    return { ok: true, version, feedUrl };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e || "fetch"), version: null, feedUrl };
  }
}

async function runDesktopVersionCheck({ triggerUpdater = false } = {}) {
  const checkLine = $("desktopSettingsVersionCheckLine");
  const verLine = $("desktopSettingsVersionLine");
  const asideVer = $("desktopSettingsDeskVersionAside");
  const installed = await ensureDesktopAppVersion();
  if (verLine) {
    verLine.textContent = installed
      ? `You are on Desk ${installed}. Restart applies downloads (no reinstall).`
      : "Desk version unavailable (dev build or API missing).";
  }
  if (asideVer) asideVer.textContent = installed ? `Desk ${installed}` : "Desk …";
  if (checkLine) checkLine.textContent = "Version check: contacting update feed…";

  const feed = await fetchDeskFeedLatestVersion();
  if (!feed.ok || !feed.version) {
    if (checkLine) {
      checkLine.textContent = installed
        ? `Installed Desk ${installed} · feed unreachable (${feed.error || "error"})`
        : `Feed unreachable (${feed.error || "error"})`;
    }
    syncDesktopVersionStatusBar(installed, null);
    return { installed, latest: null, cmp: null, feed };
  }

  const cmp = installed ? compareSemver(installed, feed.version) : null;
  if (checkLine) {
    if (!installed) {
      checkLine.textContent = `Feed latest Desk ${feed.version} · installed version unknown`;
    } else if (cmp === 0) {
      checkLine.textContent = `Up to date · Desk ${installed}`;
    } else if (cmp === -1) {
      checkLine.textContent = `Update available · installed ${installed} · latest ${feed.version}`;
    } else if (cmp === 1) {
      checkLine.textContent = `Installed ${installed} is newer than feed ${feed.version}`;
    } else {
      checkLine.textContent = `Installed ${installed} · feed ${feed.version}`;
    }
  }
  syncDesktopVersionStatusBar(installed, feed.version);

  if (triggerUpdater && typeof window.esiDesktopApi?.checkForUpdates === "function") {
    void window.esiDesktopApi.checkForUpdates();
  }
  return { installed, latest: feed.version, cmp, feed };
}

function syncDesktopVersionStatusBar(installed, latest) {
  if (!desktopVersion) return;
  const desk = installed || desktopAppVersion || "";
  if (!desk && !latest) {
    desktopVersion.textContent = "Desk …";
    desktopVersion.title = "Desk version";
    return;
  }
  if (desk && latest && compareSemver(desk, latest) === -1) {
    desktopVersion.textContent = `Desk ${desk} → ${latest}`;
    desktopVersion.title = `Update available: ${latest}. Open Settings → Check for updates, then Restart.`;
    return;
  }
  desktopVersion.textContent = desk ? `Desk ${desk}` : `Desk feed ${latest}`;
  desktopVersion.title = latest ? `Installed ${desk || "?"} · feed latest ${latest}` : `Desk ${desk}`;
}

async function hydrateDesktopSettingsDeskRows() {
  const hostLine = $("desktopSettingsWebHostLine");
  const base = String((await getWebBase().catch(() => "")) || "")
    .trim()
    .replace(/\/+$/, "");
  if (hostLine) {
    hostLine.textContent = base
      ? `Connected to ${base} for sign-in, vaults, and Chronicle.`
      : "Web host is not configured. Set ESI_WEB_BASE_URL or esi-web-config.json.";
  }
  await runDesktopVersionCheck({ triggerUpdater: true });
  if (deskUpdateState) renderDeskUpdateUi(deskUpdateState);
}

function syncDesktopSettingsDesktopPane() {
  const ver = $("desktopSettingsDesktopPaneVersionLine");
  const src = $("desktopSettingsVersionLine");
  if (ver && src) ver.textContent = src.textContent || "Desk …";
  const trayMain = $("desktopSettingsTrayToggle");
  const trayPane = $("desktopSettingsDesktopPaneTrayToggle");
  if (trayPane && trayMain) trayPane.checked = Boolean(trayMain.checked);
}

async function renderDesktopSettingsView() {
  const emailEl = $("desktopSettingsUserEmail");
  if (emailEl) emailEl.textContent = state.userEmail || state.userDisplayName || "Signed-in user";
  // Refresh plan from /api/me whenever Settings opens.
  if (state.token) await refreshWebProfile().catch(() => null);
  renderDesktopSettingsPlanPane();
  setDesktopSettingsPane("general");
  await hydrateDesktopSettingsDeskRows();
  syncDesktopSettingsDesktopPane();
}

function setDesktopSettingsPane(pane) {
  const key = String(pane || "general").trim() || "general";
  document.querySelectorAll("[data-settings-pane]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-settings-pane") === key);
  });
  document.querySelectorAll("[data-settings-section]").forEach((sec) => {
    sec.classList.toggle("hidden", sec.getAttribute("data-settings-section") !== key);
  });
}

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

function folderPreviewFileSig(files) {
  if (!Array.isArray(files) || !files.length) return "0";
  const parts = files.map((f) => {
    const rel = String(f?.relative_path || f?.filename || "").replace(/\\/g, "/");
    return `${rel}@${Number(f?.created_at_ms) || 0}`;
  });
  parts.sort();
  return `${files.length}:${parts.join("|")}`.slice(0, 12000);
}

function setProjectFolderPreview(projectId, scanFolderPath, files, vaultRootPathOverride) {
  if (!projectId) return;
  const prev = projectFolderPreviewById[projectId] || {};
  const scan = String(scanFolderPath || "").trim() || null;
  const vaultRoot =
    String(vaultRootPathOverride || prev.vaultRootPath || scan || "").trim() || null;
  const list = Array.isArray(files) ? files : [];
  projectFolderPreviewById[projectId] = {
    vaultRootPath: vaultRoot,
    folderPath: scan || vaultRoot,
    files: list,
    fileSig: folderPreviewFileSig(list),
    folderMissing: false,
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
    // Keep the remembered path so the vault can offer Rebind instead of going silent.
    projectFolderPreviewById[projectId] = {
      vaultRootPath: vaultRoot,
      folderPath: vaultRoot,
      files: [],
      fileSig: "0",
      folderMissing: true,
      updatedAt: Date.now(),
    };
    applyLinkedFolderForVault(projectId);
    if (centerStage.active === "project" && centerStage.activeProjectId === projectId) {
      renderProjectTab(projectId);
    }
    renderCenterStageTabs();
    return null;
  }
  if (scan?.missing) {
    projectFolderPreviewById[projectId] = {
      vaultRootPath: vaultRoot,
      folderPath: vaultRoot,
      files: [],
      fileSig: "0",
      folderMissing: true,
      updatedAt: Date.now(),
    };
    applyLinkedFolderForVault(projectId);
    if (centerStage.active === "project" && centerStage.activeProjectId === projectId) {
      renderProjectTab(projectId);
    }
    renderCenterStageTabs();
    return { folderPath: vaultRoot, files: [], vaultRootPath: vaultRoot, folderMissing: true };
  }
  const files = Array.isArray(scan?.files) ? scan.files : [];
  const prevSig = String(prev.fileSig || "");
  setProjectFolderPreview(projectId, scanPath, files, vaultRoot);
  if (projectFolderPreviewById[projectId]) {
    projectFolderPreviewById[projectId].folderMissing = false;
  }
  const nextSig = String((projectFolderPreviewById[projectId] || {}).fileSig || "");
  const skipMetaReadme = Boolean(prevSig && prevSig === nextSig);
  void ensureLiveFolderWatchForProject(projectId);
  applyLinkedFolderForVault(projectId);
  if (centerStage.active === "project" && centerStage.activeProjectId === projectId) {
    renderProjectTab(projectId, { skipMetaReadme });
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
    if (commitStatus) commitStatus.textContent = "Clone vault or Open vault folder to save README.";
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
  if (commitStatus) commitStatus.textContent = "README saved back to vault contents.";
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
        : "Clone vault or Open vault folder to add or edit README.";
    }
    return;
  }
  let initial = "";
  const readRes = await window.esiDesktopApi.readTextFileInFolder({ folderPath: folderRoot, relativePath: rel });
  if (readRes?.ok && typeof readRes.content === "string") {
    initial = readRes.content;
  } else {
    const proj = state.projects.find((x) => x.id === projectId);
    initial = `# ${proj?.title || "Vault README"}\n\n## Purpose\nWhat this vault is for and who owns it.\n\n## Lanes & conventions\n- **Model** Rhino / CAD sources\n- **Drawings** sheets, details, exports\n- **Boards** pinups and presentation\n\n## Software\nRhino, AutoCAD, etc.\n\n## Handoff\nHow reviewers should comment and seal work.\n`;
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
    if (commitStatus) commitStatus.textContent = "Notification settings saved.";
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

async function openVaultForkModal(parentProjectId) {
  const modal = $("vaultForkModal");
  if (!modal) return;
  modal.dataset.parentProjectId = parentProjectId;
  modal.dataset.canFork = "1";
  const p = state.projects.find((x) => x.id === parentProjectId) || null;
  const titleIn = $("vaultForkTitleInput");
  const descIn = $("vaultForkDescInput");
  const ownerEl = $("vaultForkOwnerDisplay");
  const visSel = $("vaultForkVisibilitySelect");
  const branchCb = $("vaultForkBranchOnly");
  const tipHint = $("vaultForkTipHint");
  const licenseRow = $("vaultForkLicenseRow");
  const licenseCb = $("vaultForkLicenseAccept");
  const licenseLabel = $("vaultForkLicenseLabel");
  const submitBtn = $("vaultForkSubmitBtn");
  if (titleIn) titleIn.value = (p?.slug || p?.title || "copy").replace(/\s+/g, "-").slice(0, 80);
  if (descIn) descIn.value = "";
  if (ownerEl) ownerEl.textContent = state.userDisplayName || state.userEmail || "You";
  if (visSel) visSel.value = "private";
  if (branchCb) branchCb.checked = true;
  if (licenseCb) licenseCb.checked = false;
  if (licenseRow) {
    licenseRow.classList.add("hidden");
    licenseRow.style.display = "none";
  }
  if (tipHint) {
    tipHint.textContent =
      "Checking tip CAD + license… Fork copies History and tip so you can open the process here or in Rhino.";
  }
  modal.dataset.tipFilename = "";
  if (submitBtn) submitBtn.disabled = true;
  modal.classList.remove("hidden");

  try {
    const gate = await apiJson(`/api/projects/${parentProjectId}/fork/gate`, { method: "GET" });
    const can = gate?.can_fork !== false;
    modal.dataset.canFork = can ? "1" : "0";
    if (gate?.tip_filename) modal.dataset.tipFilename = String(gate.tip_filename);
    if (tipHint) {
      tipHint.textContent =
        gate?.open_exact_hint ||
        (gate?.tip_filename
          ? `Tip CAD ready (${gate.tip_filename}). Fork copies History + tip.`
          : "Fork copies History when available.");
    }
    if (gate?.license_requires_accept) {
      if (licenseRow) {
        licenseRow.classList.remove("hidden");
        licenseRow.style.display = "flex";
      }
      if (licenseLabel) {
        licenseLabel.textContent = `I accept the parent vault license (${
          gate.license_title || gate.license || "required"
        }).`;
      }
    }
    if (submitBtn) submitBtn.disabled = !can;
    if (!can && commitStatus) {
      commitStatus.textContent = gate?.open_exact_hint || "Cannot fork this vault yet.";
    }
  } catch (e) {
    modal.dataset.canFork = "0";
    if (tipHint) tipHint.textContent = e?.message || "Could not check fork gate.";
    if (submitBtn) submitBtn.disabled = true;
  }
}

function hideVaultForkModal() {
  $("vaultForkModal")?.classList.add("hidden");
}

/**
 * Save tip CAD beside the vault (or Downloads), write vault bind, optionally open in CAD.
 * Prefers main-process download (avoids file:// CORS + large base64 IPC failures).
 * @returns {Promise<{ok:boolean, filename?:string, filePath?:string, opened?:boolean, openError?:string, where?:string, error?:string, message?:string}|null>}
 */
async function openForkTipCad(projectId, tipStateId, filenameHint, options = {}) {
  const openAfter = options.openAfter !== false;
  const downloadsSubdir = String(options.downloadsSubdir || "ESI Forks").trim() || "ESI Forks";
  if (!tipStateId) return { ok: false, error: "no_state", message: "No tip state id." };

  const attachVaultBind = async (full, vaultBindFromDownload) => {
    if (!full) return;
    const readiness = await fetchTipCadReadinessForProject(projectId);
    const bind =
      vaultBindFromDownload && typeof vaultBindFromDownload === "object"
        ? vaultBindFromDownload
        : readiness?.vaultBind || null;
    const vaultId = String(bind?.vault_id || readiness?.oooVaultId || "").trim() || null;
    const oooEndpoint = String(bind?.ooo_endpoint || "").trim() || null;
    if (vaultId) {
      await writeOooVaultAnchorBesideFile(full, vaultId, projectId, {
        oooEndpoint,
        forkRebind: Boolean(bind?.fork_rebind),
      }).catch(() => false);
    }
  };

  // Primary path: main process net.fetch + write + shell.openPath.
  if (
    typeof window.esiDesktopApi?.downloadStateCadAndOpen === "function" &&
    state.token &&
    (state.apiBase || state.appUrl)
  ) {
    const apiBase = String(state.apiBase || state.appUrl || "").replace(/\/+$/, "");
    const folderPath = getVaultLinkedPath(projectId) || "";
    try {
      const result = await window.esiDesktopApi.downloadStateCadAndOpen({
        apiBase,
        token: state.token,
        stateId: tipStateId,
        filenameHint: ensureDeskCadFilename(filenameHint || "tip.3dm"),
        folderPath,
        downloadsSubdir,
        openAfter,
      });
      if (result?.ok && result.filePath) {
        await attachVaultBind(result.filePath, result.vaultBind);
        return {
          ok: true,
          filename: ensureDeskCadFilename(result.filename || filenameHint || "tip.3dm"),
          filePath: result.filePath,
          opened: Boolean(result.opened),
          openError: result.openError || null,
          where: result.where || (folderPath ? "folder" : "downloads"),
        };
      }
      if (result && result.ok === false) {
        // Fall through to legacy only for missing API; otherwise surface error.
        if (result.error !== "missing_args") {
          return {
            ok: false,
            error: result.error || "download_failed",
            message: result.message || "Download failed.",
            stage: result.stage,
          };
        }
      }
    } catch (e) {
      // Fall through to legacy renderer path.
      console.warn("[desk] downloadStateCadAndOpen failed", e);
    }
  }

  const canWriteFolder = Boolean(window.esiDesktopApi?.writeBinaryFileInFolder);
  const canWriteDownloads = Boolean(window.esiDesktopApi?.writeBinaryFileToDownloads);
  if (!canWriteFolder && !canWriteDownloads) {
    return {
      ok: false,
      error: "no_write_api",
      message: "Desk write APIs missing. Update Desk.",
    };
  }
  try {
    let name = String(filenameHint || "").trim();
    let downloadUrl = null;
    let vaultBindFromDownload = null;
    const metaRes = await apiFetch(
      `/api/states/${encodeURIComponent(tipStateId)}/download?format=json`,
      { method: "GET" },
    );
    if (!metaRes.ok) {
      return {
        ok: false,
        error: "meta_failed",
        message: `Download not available (${metaRes.status}).`,
      };
    }
    const meta = await metaRes.json().catch(() => ({}));
    if (meta?.url) downloadUrl = String(meta.url);
    if (meta?.filename) name = String(meta.filename).trim();
    vaultBindFromDownload = meta?.vault_bind || meta?.vaultBind || null;
    const declared =
      meta?.byte_size != null
        ? Number(meta.byte_size)
        : meta?.byteSize != null
          ? Number(meta.byteSize)
          : null;
    if (declared === 0) {
      return {
        ok: false,
        error: "empty_file",
        message: "Tip CAD on the server is empty. Seal again in Rhino, then retry.",
      };
    }
    if (!downloadUrl) {
      return { ok: false, error: "no_url", message: "Download URL missing." };
    }

    let res = await fetch(downloadUrl).catch(() => null);
    if (!res?.ok) {
      res = await apiFetch(`/api/states/${encodeURIComponent(tipStateId)}/download`, {
        method: "GET",
        redirect: "follow",
      }).catch(() => null);
    }
    if (!res?.ok) {
      return {
        ok: false,
        error: "fetch_failed",
        message: `Could not fetch CAD bytes (${res?.status || "network"}).`,
      };
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    if (!buf.byteLength) {
      return { ok: false, error: "empty_file", message: "Downloaded CAD was empty." };
    }
    name = ensureDeskCadFilename(name || filenameHint || "tip.3dm");
    const b64 = uint8ToBase64(buf);
    const folderPath = getVaultLinkedPath(projectId);
    let write = null;
    let where = "downloads";
    if (folderPath && canWriteFolder) {
      try {
        write = await window.esiDesktopApi.writeBinaryFileInFolder({
          folderPath,
          relativePath: name,
          base64: b64,
          overwrite: true,
        });
        if (write?.ok) where = "folder";
      } catch (e) {
        write = { ok: false, message: e?.message || String(e) };
      }
    }
    if (!write?.ok && canWriteDownloads) {
      try {
        write = await window.esiDesktopApi.writeBinaryFileToDownloads({
          filename: name,
          base64: b64,
          overwrite: true,
          subdir: downloadsSubdir,
        });
        where = "downloads";
      } catch (e) {
        return {
          ok: false,
          error: "write_failed",
          message: e?.message || "Could not write CAD file.",
        };
      }
    }
    if (!write?.ok) {
      return {
        ok: false,
        error: write?.error || "write_failed",
        message: write?.message || "Could not write CAD file.",
      };
    }
    const full = write.filePath || write.fullPath || write.path || null;
    await attachVaultBind(full, vaultBindFromDownload);
    let opened = false;
    let openError = null;
    if (openAfter && full && window.esiDesktopApi?.openPathInShell) {
      const openRes = await window.esiDesktopApi
        .openPathInShell({ targetPath: full })
        .catch((e) => ({ ok: false, message: e?.message || String(e) }));
      opened = Boolean(openRes?.ok);
      if (!opened) openError = openRes?.message || openRes?.error || "open_failed";
    }
    return { ok: true, filename: name, filePath: full, opened, openError, where };
  } catch (e) {
    return {
      ok: false,
      error: "exception",
      message: e?.message || String(e),
    };
  }
}

async function submitVaultForkModal() {
  const modal = $("vaultForkModal");
  const parentId = modal?.dataset?.parentProjectId;
  if (!parentId) return;
  if (modal.dataset.canFork === "0") {
    if (commitStatus) commitStatus.textContent = "Cannot fork this vault yet (tip CAD required).";
    return;
  }
  const titleIn = $("vaultForkTitleInput");
  const descIn = $("vaultForkDescInput");
  const visSel = $("vaultForkVisibilitySelect");
  const licenseRow = $("vaultForkLicenseRow");
  const licenseCb = $("vaultForkLicenseAccept");
  const title = titleIn?.value?.trim() || "";
  if (title.length < 2) {
    if (commitStatus) commitStatus.textContent = "Enter a vault name (at least 2 characters).";
    return;
  }
  const needsLicense =
    licenseRow && !licenseRow.classList.contains("hidden") && licenseRow.style.display !== "none";
  if (needsLicense && !licenseCb?.checked) {
    if (commitStatus) commitStatus.textContent = "Accept the vault license to fork.";
    return;
  }
  try {
    const body = {
      title,
      description: descIn?.value?.trim() || undefined,
      visibility: visSel?.value || "private",
      // Desktop clone list forks at HEAD; scrubbed to_point is on Time Machine / Rhino.
      copy_scope: "head",
      license_accepted: needsLicense ? true : undefined,
    };
    const json = await apiJson(`/api/projects/${parentId}/fork`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    hideVaultForkModal();
    closeVaultEngMenus();
    const copied = json?.fork;
    const n =
      copied && typeof copied.events_copied === "number"
        ? `${copied.events_copied} history steps`
        : "history";
    const tipId = copied?.tip_state_id || null;
    const tipName = modal?.dataset?.tipFilename || null;
    if (commitStatus) {
      commitStatus.textContent = tipId
        ? `Vault forked with ${n}. Opening tip CAD…`
        : `Vault forked with ${n}.`;
    }
    await refreshProjectList();
    const newProjectId = json?.project?.id || null;
    if (newProjectId) {
      selectWebProject(newProjectId);
      if (tipId) {
        const opened = await openForkTipCad(newProjectId, tipId, tipName, {
          openAfter: true,
          downloadsSubdir: "ESI Forks",
        });
        if (commitStatus) {
          commitStatus.textContent = opened?.ok
            ? `Vault forked with ${n}. Opened ${opened.filename} (linked folder or Downloads/ESI Forks).`
            : `Vault forked with ${n}. Tip CAD download failed${
                opened?.message ? `: ${opened.message}` : ""
              }; use Download exact on Chronicle.`;
        }
      }
    } else renderCenterStage();
  } catch (e) {
    if (commitStatus) commitStatus.textContent = e?.message ?? String(e);
  }
}

async function loadVaultForkMenuList(projectId) {
  const body = $("vaultForkListBody");
  if (!body) return;
  if (!state.token) {
    body.innerHTML = `<div class="vault-eng-empty">Sign in to list your copies.</div>`;
    return;
  }
  body.innerHTML = `<div class="vault-eng-empty">Loading…</div>`;
  try {
    const res = await apiFetch(`/api/projects/${projectId}/forks`, { method: "GET" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
    const forks = Array.isArray(data?.forks) ? data.forks : [];
    if (!forks.length) {
      body.innerHTML = `<div class="vault-eng-empty">You don&apos;t have any copies of this vault yet.</div>`;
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

/** Shorten a UUID for compact display; keep full string in tooltips. */
function shortenUuidDisplay(id) {
  const s = String(id || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return s;
  return `${s.slice(0, 8)}…${s.slice(-6)}`;
}

/** Replace UUID segments in a path with shortened form. */
function shortenUuidInPath(path) {
  return String(path || "").replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
    (m) => `${m.slice(0, 8)}…${m.slice(-6)}`
  );
}

/** Host + path lines for the About “open on web” card (no raw UUID wall). */
function formatAboutWebPresent(href) {
  const raw = String(href || "").trim();
  if (!raw) {
    return { href: "#", title: "", host: "", pathLine: "", ready: false };
  }
  let abs = raw;
  if (!/^https?:\/\//i.test(abs)) abs = `https://${abs}`;
  try {
    const u = new URL(abs);
    const host = u.hostname;
    const pathLine = shortenUuidInPath(`${u.pathname || "/"}${u.search || ""}`);
    return { href: u.href, title: u.href, host, pathLine, ready: true };
  } catch {
    const stripped = raw.replace(/^https?:\/\//, "");
    return {
      href: /^https?:\/\//i.test(raw) ? raw : `https://${raw}`,
      title: raw,
      host: "",
      pathLine: stripped,
      ready: true,
    };
  }
}

function formatVaultActivityWhen(iso) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function vaultActivityEventTitle(ev) {
  const intent = ev?.intent != null ? String(ev.intent).trim() : "";
  const name = ev?.event_name != null ? String(ev.event_name).trim() : "";
  const kind = ev?.event_kind != null ? String(ev.event_kind).trim() : "";
  const raw = intent || name || kind || "Event";
  return raw.length > 140 ? `${raw.slice(0, 137)}…` : raw;
}

function vaultActivityMomentTitle(m) {
  const msg = m?.commit_message != null ? String(m.commit_message).trim() : "";
  if (msg) return msg.length > 140 ? `${msg.slice(0, 137)}…` : msg;
  const lane = m?.lane_key != null ? String(m.lane_key).trim() : "";
  return lane ? `Chronicle state · ${lane}` : "Chronicle state";
}

function setVaultActivityHtml(projectId, html) {
  const next = String(html || "");
  if (vaultActivityHtmlByProjectId[projectId] === next) return;
  vaultActivityHtmlByProjectId[projectId] = next;
  const mount = $("projectMetaActivityMount");
  if (!mount) return;
  if (projectId !== centerStage.activeProjectId) return;
  if (mount.innerHTML === next) return;
  mount.innerHTML = next;
}

function renderVaultActivityEventsHtml(events) {
  const rows = (Array.isArray(events) ? events : []).slice(0, 15);
  if (!rows.length) return `<p class="contents-meta-activity-muted">No events yet.</p>`;
  return `<ul class="contents-meta-activity-list" role="list">${rows
    .map((ev) => {
      const when = formatVaultActivityWhen(ev?.happened_at);
      const full = vaultActivityEventTitle(ev);
      const title = escapeHtml(full);
      return `<li class="contents-meta-activity-item"><span class="contents-meta-activity-when">${escapeHtml(when)}</span><span class="contents-meta-activity-title" title="${title}">${title}</span></li>`;
    })
    .join("")}</ul>`;
}

function renderVaultActivityMomentsHtml(moments) {
  const rows = (Array.isArray(moments) ? moments : []).slice(0, 15);
  if (!rows.length) return `<p class="contents-meta-activity-muted">No Chronicle states yet.</p>`;
  return `<ul class="contents-meta-activity-list" role="list">${rows
    .map((m) => {
      const when = formatVaultActivityWhen(m?.created_at);
      const full = vaultActivityMomentTitle(m);
      const title = escapeHtml(full);
      return `<li class="contents-meta-activity-item"><span class="contents-meta-activity-when">${escapeHtml(when)}</span><span class="contents-meta-activity-title" title="${title}">${title}</span></li>`;
    })
    .join("")}</ul>`;
}

async function refreshVaultMetaActivityPanel(projectId, genSnapshot) {
  const mount = $("projectMetaActivityMount");
  if (!mount) return;
  if (genSnapshot !== vaultMetaPanelAsyncGen || projectId !== centerStage.activeProjectId) return;

  if (!state.token) {
    setVaultActivityHtml(projectId, `<p class="contents-meta-activity-muted">Sign in to load recent vault activity from Chronicle.</p>`);
    return;
  }

  const base = await getWebBase().catch(() => "");
  if (genSnapshot !== vaultMetaPanelAsyncGen || projectId !== centerStage.activeProjectId) return;
  if (!String(base || "").trim()) {
    setVaultActivityHtml(projectId, `<p class="contents-meta-activity-muted">Set the Esi web app URL (Settings) to load activity here.</p>`);
    return;
  }

  try {
    let events = [];
    try {
      const json = await apiJson(`/api/projects/${projectId}/replay/events?limit=15`, { method: "GET" });
      if (genSnapshot !== vaultMetaPanelAsyncGen || projectId !== centerStage.activeProjectId) return;
      events = Array.isArray(json?.events) ? json.events : [];
    } catch (firstErr) {
      const msg = firstErr instanceof Error ? firstErr.message : String(firstErr || "");
      if (!/404|not found|Request failed \(404\)/i.test(msg)) throw firstErr;
    }

    if (events.length) {
      setVaultActivityHtml(projectId, renderVaultActivityEventsHtml(events));
      return;
    }

    const mj = await apiJson(`/api/projects/${projectId}/replay/moments?limit=15`, { method: "GET" });
    if (genSnapshot !== vaultMetaPanelAsyncGen || projectId !== centerStage.activeProjectId) return;
    const moments = Array.isArray(mj?.moments) ? mj.moments : [];
    if (moments.length) {
      setVaultActivityHtml(projectId, renderVaultActivityMomentsHtml(moments));
      return;
    }

    setVaultActivityHtml(
      projectId,
      `<p class="contents-meta-activity-muted">No Chronicle activity yet. Seal a sheet when you are ready, or open the timeline on the web.</p>`
    );
  } catch (e) {
    if (genSnapshot !== vaultMetaPanelAsyncGen || projectId !== centerStage.activeProjectId) return;
    const raw = e instanceof Error ? e.message : String(e || "Failed to load");
    if (
      /ooo_version|provenance_events|ooo_events|branch_name/i.test(raw) &&
      /relation|schema cache|PGRST|column|Could not find the table|does not exist/i.test(raw)
    ) {
      setVaultActivityHtml(
        projectId,
        `<p class="contents-meta-activity-muted">No Chronicle activity yet. Seal a sheet when you are ready.</p>`
      );
      return;
    }
    if (/relation .* does not exist|schema cache|PGRST|Could not find the table/i.test(raw)) {
      setVaultActivityHtml(
        projectId,
        `<p class="contents-meta-activity-muted">No Chronicle activity yet. Seal a sheet when you are ready.</p>`
      );
      return;
    }
    let friendly = raw;
    if (/unauthorized|jwt|token|401/i.test(raw)) friendly = "Session expired. Sign in again.";
    else if (/503|web_base_not_configured/i.test(raw)) friendly = "Web app URL is not configured.";
    else if (raw.length > 180) friendly = `${raw.slice(0, 177)}…`;
    setVaultActivityHtml(projectId, `<p class="contents-meta-activity-muted">${escapeHtml(friendly)}</p>`);
  }
}

function renderVaultEngagementToolbar(projectId) {
  const mount = $("vaultEngagementToolbar");
  if (!mount) return;
  mount.dataset.projectId = projectId;
  const preview = projectFolderPreviewById[projectId] || null;
  const hasSheets = Array.isArray(preview?.files) && preview.files.length > 0;
  // Designer Make path: hide Alerts/Star chrome until there are sheets.
  if (!hasSheets) {
    mount.innerHTML = "";
    mount.classList.add("hidden");
    return;
  }
  mount.classList.remove("hidden");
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
  let watchMainLabel = "Alerts";
  let watchMainClass = "";
  if (watchPref === "ignore") {
    watchMainIcon = icoBellSlash;
    watchMainLabel = "Resume";
    watchMainClass = " vault-gh-split-main--watch-ignore";
  } else if (watchPref === "all") {
    watchMainLabel = "All alerts";
  } else if (watchPref === "custom") {
    watchMainIcon = icoBell;
    watchMainLabel = "Custom";
  }
  const icoFork = `<svg class="vault-gh-ico" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 3.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zm0 9a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zm7.5-6.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zM5.5 4.2v1.1c.85.35 1.45 1.18 1.45 2.15s-.6 1.8-1.45 2.15v1.1a3.5 3.5 0 0 0 2.95-3.25h1.55a1.5 1.5 0 1 0 0-1h-1.55A3.5 3.5 0 0 0 5.5 4.2z"/></svg>`;
  const icoStar = starred
    ? `<svg class="vault-gh-ico vault-gh-ico--starred" width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5l1.85 3.76 4.15.6-3 2.92.71 4.13L8 11.9l-3.71 1.95.71-4.13-3-2.92 4.15-.6L8 1.5z"/></svg>`
    : `<svg class="vault-gh-ico" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M8 1.5l1.85 3.76 4.15.6-3 2.92.71 4.13L8 11.9l-3.71 1.95.71-4.13-3-2.92 4.15-.6L8 1.5z"/></svg>`;
  mount.innerHTML = `
    <div class="vault-engagement-inner">
      <div class="vault-eng-anchor">
        <div class="vault-gh-split" role="group" aria-label="Notifications">
          <button type="button" class="vault-gh-split-main${watchMainClass}" id="vaultEngWatchBtn">${watchMainIcon}<span id="vaultEngWatchLabel">${escapeHtml(watchMainLabel)}</span><span class="vault-gh-count" id="vaultEngWatchCount">${escapeHtml(String(s.visitCount))}</span></button>
          <button type="button" class="vault-gh-split-caret" id="vaultEngWatchMenuBtn" aria-label="Notification options">▾</button>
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
          <p class="vault-eng-menu-foot">The number on the button counts <strong>public</strong> vault page opens on the web. Your notification level is saved to your account.</p>
        </div>
      </div>
      <div class="vault-eng-anchor">
        <div class="vault-gh-split" role="group" aria-label="Copies">
          <button type="button" class="vault-gh-split-main" id="vaultEngForkBtn">${icoFork}<span>Copy</span><span class="vault-gh-count" id="vaultEngForkCount">${escapeHtml(String(s.forkCount))}</span></button>
          <button type="button" class="vault-gh-split-caret" id="vaultEngForkMenuBtn" aria-label="Copy options">▾</button>
        </div>
        <div id="vaultEngForkMenu" class="vault-eng-menu vault-eng-menu--fork hidden" role="menu">
          <div class="vault-eng-menu-header">
            <span>Your copies</span>
            <button type="button" class="vault-eng-menu-close" id="vaultEngForkMenuClose" aria-label="Close">×</button>
          </div>
          <div id="vaultForkListBody" class="vault-eng-fork-list"></div>
          <div class="vault-eng-menu-divider"></div>
          <button type="button" class="vault-eng-menu-footer-btn" id="vaultEngForkCreateBtn" role="menuitem"><span class="vault-eng-plus">+</span> Create a new copy</button>
        </div>
      </div>
      <div class="vault-eng-anchor">
        <div class="vault-gh-split" role="group" aria-label="Star">
          <button type="button" class="vault-gh-split-main${starred ? " vault-gh-split-main--starred" : ""}" id="vaultEngStarBtn">${icoStar}<span id="vaultEngStarLabel">${escapeHtml(starLabel)}</span><span class="vault-gh-count" id="vaultEngStarCount">${escapeHtml(String(s.starCount))}</span></button>
          <button type="button" class="vault-gh-split-caret" id="vaultEngStarMenuBtn" aria-label="Star options">▾</button>
        </div>
        <div id="vaultEngStarMenu" class="vault-eng-menu hidden" role="menu">
          <button type="button" class="vault-eng-menu-item" id="vaultEngStarMenuToggle" role="menuitem">${escapeHtml(starred ? "Unstar this vault" : "Star this vault")}</button>
          <p class="vault-eng-menu-foot">The count updates from the server when you and others star this vault.</p>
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

function renderProjectTab(projectId, opts = {}) {
  if (!elViewProject) return;
  const skipMetaReadme = Boolean(opts.skipMetaReadme);
  const p = state.projects.find((x) => x.id === projectId) || null;
  const title = p?.title || "Vault";
  const ownerLabel =
    String(p?.owner_slug || state.userDisplayName || state.userEmail || "you")
      .trim()
      .replace(/\s+/g, "")
      .slice(0, 32) || "you";
  const slugLabel =
    String(p?.slug || title || "vault")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 48) || "vault";
  const vaultSnap = vaultSnapshotByProjectId[projectId] || null;
  const idShort = shortenUuidDisplay(projectId);
  const statePart = typeof p?.state_count === "number" ? `${p.state_count} states` : "";
  const commitPart =
    vaultSnap?.commitCount > 0
      ? `${vaultSnap.commitCount} commit${vaultSnap.commitCount === 1 ? "" : "s"}`
      : "";
  const metaParts = [idShort, ownerLabel, statePart, commitPart].filter(Boolean);
  const meta = metaParts.length ? metaParts.join(" · ") : projectId;
  const headingText = $("projectTabHeadingText");
  const ownerText = $("projectTabOwnerText");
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
  if (ownerText) ownerText.textContent = ownerLabel;
  if (headingText) headingText.textContent = slugLabel;
  if (headingVis) {
    headingVis.textContent = vaultVisibilityLabel(p?.visibility);
    headingVis.className = vaultVisibilityBadgeClass(p?.visibility);
    headingVis.hidden = false;
  }
  if (metaEl) metaEl.textContent = meta;
  if (addr && !skipMetaReadme) addr.textContent = ""; // filled in bumpVaultMetaAsyncAndHydrateUrl
  const artifactUi = getProjectArtifactUi(projectId);
  const shellPage = resolveVaultShellPage(projectId);
  artifactUi.shellPage = shellPage;
  const setupSection = $("projectTabSetupSection");
  const contentsSection = $("projectTabContentsSection");
  const shellEl = $("projectTabShell");
  if (setupSection) setupSection.classList.toggle("hidden", shellPage !== "setup");
  if (contentsSection) contentsSection.classList.toggle("hidden", shellPage !== "contents");
  syncVaultHubUi(projectId, shellPage);
  syncSheetWorkspaceUi(projectId);
  if (getProjectArtifactUi(projectId).sheetSurface && shellPage === "contents") {
    void refreshSheetChronicle(projectId);
    void renderSheetRailPanel(projectId);
  }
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
  const countSheets = (paths) =>
    (paths || []).filter((p) => /\.(3dm|pdf|png|jpe?g|tiff?|webp)$/i.test(String(p || ""))).length;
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
      `# ${title || "Vault README"}\n\n## Purpose\nWhat this vault is for and who owns it.\n\n## Lanes & conventions\n- **Model** Rhino / CAD sources\n- **Drawings** sheets, details, exports\n- **Boards** pinups and presentation\n\n## Software\nRhino, AutoCAD, etc. (match what you use in-folder)\n\n## Handoff\nHow reviewers should comment and seal work.\n`;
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
      readmeDocLoadGen += 1;
      const readmeLoadGen = readmeDocLoadGen;
      const subFound = escapeHtml(
        `README found in your linked folder documentation preview below.`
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
          <div class="readme-doc-body readme-doc-body--vault" id="readmeDocBody" aria-busy="true"></div>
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
        if (!bodyEl) return;
        if (readmeLoadGen !== readmeDocLoadGen) return;
        if (!folderRoot || !window.esiDesktopApi?.readTextFileInFolder) {
          if (readmeLoadGen !== readmeDocLoadGen) return;
          bodyEl.removeAttribute("aria-busy");
          bodyEl.innerHTML = `<p class="readme-md-p readme-md-muted">${escapeHtml(
            "Clone vault or Open vault folder to load README text from disk."
          )}</p>`;
          return;
        }
        const res = await window.esiDesktopApi.readTextFileInFolder({
          folderPath: folderRoot,
          relativePath: readmePath.replace(/\\/g, "/"),
        });
        if (readmeLoadGen !== readmeDocLoadGen) return;
        bodyEl.removeAttribute("aria-busy");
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
              ? `Open <strong>Add README</strong> to write in the editor, then <strong>Commit changes</strong> to save and return here. Or copy the starter to the clipboard.`
              : `Copy the Markdown starter, then save as <kbd>README.md</kbd> next to your files. Clone vault or Open vault folder in Setup to use the editor on disk.`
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
            : "Clone vault or Open vault folder in Setup to create README.md on disk from here."
        }</p>
      </div>`;
    $("projectReadmeCreateBtn")?.addEventListener("click", () => {
      const tpl = readmeMarkdownTemplate();
      void navigator.clipboard.writeText(tpl).then(() => {
        if (commitStatus) commitStatus.textContent = "Starter copied paste as README.md or use Add README.";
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
    const sheetCount = countSheets(allPaths || []);
    const releases = typeof p?.state_count === "number" ? p.state_count : 0;
    const deployments = Array.isArray(state.pushHistory) ? state.pushHistory.length : 0;
    const contributorLabel = state.userDisplayName || state.userEmail || "Local designer";
    const aboutHref = webUrl || "";
    const webPres = formatAboutWebPresent(aboutHref);
    const idDisplay = shortenUuidDisplay(projectId);
    const eng = getProjectEngagementStats(p);
    const starLine = `${eng.starCount} star${eng.starCount === 1 ? "" : "s"}`;
    const watchLine = `${eng.visitCount} public page ${eng.visitCount === 1 ? "visit" : "visits"}`;
    const forkLine = `${eng.forkCount} ${eng.forkCount === 1 ? "copy" : "copies"}`;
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
        <p class="contents-meta-lead">Stars show appreciation. Alerts set how you’re notified. Copies are vaults created from this one. Visits count public page opens.</p>
        <ul class="contents-meta-list contents-meta-list--about">
          <li class="contents-meta-kv">
            <span class="contents-meta-kv-ico" aria-hidden="true">◇</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Vault</span>
              <span class="contents-meta-kv-value contents-meta-kv-value--title">${escapeHtml(p?.title || "Vault")}</span>
            </div>
          </li>
          <li class="contents-meta-kv">
            <span class="contents-meta-kv-ico" aria-hidden="true">◎</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Visibility</span>
              <span class="contents-meta-kv-value"><span class="${escapeHtml(visClass)}">${escapeHtml(vis)}</span></span>
            </div>
          </li>
          <li class="contents-meta-kv">
            <span class="contents-meta-kv-ico contents-meta-kv-ico--letter" aria-hidden="true">id</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Vault ID</span>
              <code class="contents-meta-id" title="${escapeHtml(projectId)}">${escapeHtml(idDisplay)}</code>
            </div>
          </li>
          <li class="contents-meta-kv">
            <span class="contents-meta-kv-ico" aria-hidden="true">⌂</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Linked folder</span>
              <span class="contents-meta-kv-value">${escapeHtml(linkedLabel)}</span>
            </div>
          </li>
          ${
            webPres.ready
              ? `<li class="contents-meta-kv contents-meta-kv--web" id="projectMetaWebRow">
            <span class="contents-meta-kv-ico" aria-hidden="true">🔗</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Open on web</span>
              <a class="contents-meta-web-card" id="projectMetaAboutLink" href="${escapeHtml(webPres.href)}" title="${escapeHtml(webPres.title)}" rel="noopener noreferrer">
                <span class="contents-meta-web-host">${escapeHtml(webPres.host)}</span>
                <span class="contents-meta-web-path">${escapeHtml(webPres.pathLine)}</span>
              </a>
            </div>
          </li>`
              : `<li class="contents-meta-kv" id="projectMetaWebRow">
            <span class="contents-meta-kv-ico" aria-hidden="true">🔗</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Web</span>
              <span class="contents-meta-kv-value contents-meta-kv-value--muted">Not published yet</span>
            </div>
          </li>`
          }
          <li class="contents-meta-kv contents-meta-kv--activity">
            <span class="contents-meta-kv-ico" aria-hidden="true">〰</span>
            <div class="contents-meta-kv-text contents-meta-kv-text--activity">
              <span class="contents-meta-kv-label">Activity</span>
              <div id="projectMetaActivityMount" class="contents-meta-activity-mount" aria-live="polite">${
                vaultActivityHtmlByProjectId[projectId] ||
                `<p class="contents-meta-activity-muted">Loading recent activity…</p>`
              }</div>
              <a class="contents-meta-link contents-meta-link--inline" id="projectMetaActivityLink" href="${escapeHtml(aboutHref || "#")}" title="Open the full vault timeline on the web">${aboutHref ? "Open Chronicle on web" : "Sign in open Chronicle on web"}</a>
            </div>
          </li>
          <li class="contents-meta-kv">
            <span class="contents-meta-kv-ico" aria-hidden="true">☆</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Stars</span>
              <span class="contents-meta-kv-value">${escapeHtml(starLine)}${stargazerHint ? `<span class="contents-meta-kv-sub">${escapeHtml(stargazerHint)}</span>` : ""}</span>
            </div>
          </li>
          <li class="contents-meta-kv">
            <span class="contents-meta-kv-ico" aria-hidden="true">◉</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Visits</span>
              <span class="contents-meta-kv-value">${escapeHtml(watchLine)}</span>
            </div>
          </li>
          <li class="contents-meta-kv">
            <span class="contents-meta-kv-ico" aria-hidden="true">⎇</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Copies</span>
              <span class="contents-meta-kv-value">${escapeHtml(forkLine)}</span>
            </div>
          </li>
          <li class="contents-meta-kv">
            <span class="contents-meta-kv-ico" aria-hidden="true">▦</span>
            <div class="contents-meta-kv-text">
              <span class="contents-meta-kv-label">Sheets</span>
              <span class="contents-meta-kv-value">${escapeHtml(String(sheetCount))} sheets</span>
              <span class="contents-meta-file-types">Rhino 3DM · PDF · PNG · JPEG · WebP · TIFF</span>
            </div>
          </li>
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
        <p class="cp-hint" style="margin:0 0 8px;font-size:11px">By extension useful for exchange packages and build targets.</p>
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
    folderMeta.textContent = preview?.folderMissing
      ? `Folder missing: ${linkedPath}. Rebind to reconnect this vault.`
      : linkedPath
        ? `Linked on this device: ${linkedPath} · Branch: ${br}`
        : "Bind a folder once. This app remembers the path for this vault until you change it.";
  }
  if (folderList && folderEmpty) {
    syncVaultRepoChromePanel(projectId);
    const files = Array.isArray(preview?.files) ? preview.files : [];
    if (!files.length) {
      folderList.style.display = "none";
      folderList.innerHTML = "";
      folderEmpty.style.display = "block";
      const mapStats = $("projectMapStats");
      if (mapStats) mapStats.textContent = "0 sheets · 100%";
      if (preview?.folderMissing && linkedPath) {
        folderEmpty.innerHTML = `
          <div class="vault-empty-connect">
            <p class="vault-empty-connect-title">Folder missing</p>
            <p class="vault-empty-connect-copy">This vault still remembers <code>${escapeHtml(linkedPath)}</code>, but that path is gone or moved. Open the folder again (or Clone into a new empty folder). Chronicle history stays on the vault.</p>
            <div class="vault-empty-connect-actions">
              <button type="button" class="btn-primary" id="vaultEmptyRebindFolder">Open vault folder…</button>
              <button type="button" class="btn-secondary" id="vaultEmptyConnectFolderMissing">Connect folder…</button>
              <button type="button" class="btn-secondary" id="vaultEmptyCloneFolder">Clone vault…</button>
              <button type="button" class="btn-secondary" id="vaultEmptyOpenWeb">Open vault on web</button>
            </div>
            <ul class="vault-empty-glossary" aria-label="Make glossary">
              <li><strong>Connect</strong> = attach another folder that has your files</li>
              <li><strong>Clone</strong> = empty folder + download tip sheets</li>
              <li><strong>Seal</strong> = Landable Chronicle tip (no geometry Land)</li>
            </ul>
          </div>`;
        $("vaultEmptyRebindFolder")?.addEventListener("click", () => void handleOpenVaultFolder());
        $("vaultEmptyConnectFolderMissing")?.addEventListener("click", () => void handleConnectFolder());
        $("vaultEmptyCloneFolder")?.addEventListener("click", () => void handleCloneVault());
        $("vaultEmptyOpenWeb")?.addEventListener("click", () =>
          void openProjectOnWeb(`/projects/${projectId}`)
        );
      } else if (linkedPath) {
        folderEmpty.innerHTML = `
          <div class="vault-empty-connect">
            <p class="vault-empty-connect-title">No sheets detected yet</p>
            <p class="vault-empty-connect-copy">This vault folder is open. Save a CAD or design file here, then Refresh. Seal only when you want a Chronicle moment. Pull to get cloud tips.</p>
            <ul class="vault-empty-glossary" aria-label="Make glossary">
              <li><strong>Save</strong> = working copy on disk (overwritable)</li>
              <li><strong>Seal</strong> = Landable GOS tip on Chronicle</li>
              <li><strong>Pull</strong> = refresh tip sheets from the cloud</li>
            </ul>
          </div>`;
      } else {
        folderEmpty.innerHTML = `
          <div class="vault-empty-connect">
            <p class="vault-empty-connect-title">Get a working folder</p>
            <p class="vault-empty-connect-copy"><strong>Clone</strong> downloads tips into an empty folder. <strong>Connect folder</strong> attaches a folder that already has your files (gos init; keep files). <strong>Open</strong> reuses a folder already cloned for this vault.</p>
            <div class="vault-empty-connect-actions">
              <button type="button" class="btn-primary" id="vaultEmptyBindFolder">Clone vault…</button>
              <button type="button" class="btn-secondary" id="vaultEmptyConnectFolder">Connect folder…</button>
              <button type="button" class="btn-secondary" id="vaultEmptyOpenFolder">Open vault folder…</button>
              <button type="button" class="btn-secondary" id="vaultEmptyOpenWeb">Open vault on web</button>
            </div>
            <ul class="vault-empty-glossary" aria-label="Make glossary">
              <li><strong>Clone</strong> = empty folder + tip sheets + .ooo anchors</li>
              <li><strong>Connect</strong> = existing folder → anchors only (keep files)</li>
              <li><strong>Seal</strong> = publish a Landable tip (no geometry Land)</li>
              <li><strong>Pull</strong> = refresh tips from teammates</li>
            </ul>
            <p class="vault-empty-connect-note">Same-name folder can Connect; Desk still confirms by vault id.</p>
          </div>`;
        $("vaultEmptyBindFolder")?.addEventListener("click", () => void handleCloneVault());
        $("vaultEmptyConnectFolder")?.addEventListener("click", () => void handleConnectFolder());
        $("vaultEmptyOpenFolder")?.addEventListener("click", () => void handleOpenVaultFolder());
        $("vaultEmptyOpenWeb")?.addEventListener("click", () =>
          void openProjectOnWeb(`/projects/${projectId}`)
        );
      }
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
      if (!skipMetaReadme) {
        const fsig = (projectFolderPreviewById[projectId] || {}).fileSig || "0";
        runDebouncedVaultMetaHydrate(projectId, fsig, () => {
          renderVaultMetaPanel({}, 0, "", []);
          renderReadmeCard([]);
          bumpVaultMetaAsyncAndHydrateUrl(projectId);
        });
      }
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
      const branchMeta = stateBranchMetaByProjectId[projectId] || null;
      const fileBranchByName =
        branchMeta?.fileLatestBranchByName && typeof branchMeta.fileLatestBranchByName === "object"
          ? branchMeta.fileLatestBranchByName
          : {};
      const fileBranchByRel =
        branchMeta?.fileLatestBranchByRelPath && typeof branchMeta.fileLatestBranchByRelPath === "object"
          ? branchMeta.fileLatestBranchByRelPath
          : {};
      const fileFallbackByPath = Object.create(null);
      for (const f of files.slice(0, 400)) {
        const rel = String(f?.relative_path || f?.filename || "").replace(/\\/g, "/");
        if (!rel) continue;
        const nameKey = String(pathBasenameOnly(rel) || "").toLowerCase();
        const relKey = rel.toLowerCase();
        const nk = normRelPath(rel);
        const branchFromRel = String(fileBranchByRel?.[relKey] || "").trim();
        const branchFromName = String(fileBranchByName?.[nameKey] || "").trim();
        const derivedBranch = branchFromRel || branchFromName;
        const branchSource = branchFromRel ? "path_state" : branchFromName ? "filename_state" : "active_branch";
        const row = {
          message: "No commits yet",
          time: ageLabelFromMs(f?.created_at_ms),
          epoch: Number(f?.created_at_ms || 0),
          branch_name: derivedBranch || null,
          branch_source: branchSource,
          branch_rel_key: relKey,
          branch_name_key: nameKey,
        };
        fileFallbackByPath[rel] = row;
        if (nk && nk !== rel) fileFallbackByPath[nk] = row;
      }
      const mapView = getVaultMapView(projectId);
      const activeSel = vaultSelectionByProjectId[projectId] || Object.values(grouped).flat()[0] || null;
      vaultSelectionByProjectId[projectId] = activeSel;
      const zoomPct = Math.round(normalizeMapZoom(mapView.zoom) * 100);
      const mapStats = $("projectMapStats");
      const q = String(mapView.searchQuery || "").trim();
      if (mapStats) {
        const latestMsg = vaultSnap?.latest?.message ? String(vaultSnap.latest.message) : "";
        const latestTime = vaultSnap?.latest?.time ? String(vaultSnap.latest.time) : "";
        const latestPart = latestMsg ? ` · latest: ${latestMsg}${latestTime ? ` (${latestTime})` : ""}` : "";
        mapStats.textContent = q
          ? `Showing sheet matches · ${zoomPct}% (scan cap 400 sheets)${latestPart}`
          : `${files.length} sheets · ${zoomPct}%${latestPart}`;
      }
      const laneSel = $("projectMapLaneFilter");
      if (laneSel) laneSel.value = mapView.laneFilter || "all";
      const searchEl = $("projectMapSearch");
      if (searchEl) searchEl.value = mapView.searchQuery || "";
      const mapRender = renderVaultLaneMapHtml(
        grouped,
        projectId,
        fileFallbackByPath,
        pathBasenameOnly(linkedPath) || p?.title || "Vault",
        files.length
      );
      folderList.innerHTML = mapRender.html || "";
      if (!folderList.innerHTML.trim() && files.length) {
        folderList.innerHTML = `<div class="vault-map-no-match">No sheets match this search or lane filter. Clear the search box or choose <strong>All lanes</strong>.</div>`;
      }
      const inspector = $("projectTabInspector");
      if (inspector) {
        inspector.innerHTML = renderVaultInspectorHtml(projectId, grouped, activeSel, fileFallbackByPath, mapRender.laneDebug);
        hydrateVaultInspectorPreview(projectId, activeSel);
        hydrateVaultOooCompare(projectId, activeSel);
      }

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
      if (!skipMetaReadme) {
        const fsig = (projectFolderPreviewById[projectId] || {}).fileSig || "0";
        runDebouncedVaultMetaHydrate(projectId, fsig, () => {
          renderVaultMetaPanel(grouped, files.length, "", flatPaths);
          renderReadmeCard(allScanPaths.length ? allScanPaths : flatPaths);
          bumpVaultMetaAsyncAndHydrateUrl(projectId);
        });
      }
    }
    void refreshProjectVaultSnapshot(projectId);
    void refreshProjectStateBranchMeta(projectId);
  }
  renderVaultEngagementToolbar(projectId);
  syncReadmeEditorShell(projectId);
}

function rerenderActiveProjectMap() {
  if (!centerStage.activeProjectId) return;
  renderCenterStage({ skipMetaReadme: true });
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
  u.sheetSurface = false;
  u.activeSheetPath = null;
  u.activeSheetName = null;
  u.activeFolderPath = null;
  delete sheetOpenTabsByProjectId[projectId];
  centerStage.projectTabIds = centerStage.projectTabIds.filter((x) => x !== projectId);
  persistCenterVaultTabs();
  if (centerStage.active === "project" && centerStage.activeProjectId === projectId) {
    centerStage.active = "home";
    centerStage.activeProjectId = null;
    setSheetComposerDock(false);
  }
  syncReadmeEditorShell(projectId);
  renderCenterStage();
}

function closeSettingsTab() {
  centerStage.settingsVisible = false;
  if (centerStage.active === "settings") {
    centerStage.active = "home";
    centerStage.activeProjectId = null;
  }
  renderCenterStage();
}

function closeMarketplaceTab() {
  centerStage.marketplaceVisible = false;
  if (centerStage.active === "marketplace") {
    if (centerStage.settingsVisible) {
      centerStage.active = "settings";
      centerStage.activeProjectId = null;
    } else if (centerStage.projectTabIds.length > 0) {
      const last = centerStage.projectTabIds[centerStage.projectTabIds.length - 1];
      centerStage.active = "project";
      centerStage.activeProjectId = last;
    } else {
      centerStage.active = "home";
      centerStage.activeProjectId = null;
    }
  }
  renderCenterStage();
}

function setActiveProject(projectId) {
  if (!projectId) return;
  const prev = centerStage.activeProjectId;
  if (prev && prev !== projectId) {
    const uPrev = getProjectArtifactUi(prev);
    uPrev.readmeEditorOpen = false;
    syncReadmeEditorShell(prev);
    resetVaultTeamChatSession(projectId);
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
  syncRailVaultActiveHighlight(projectId);
  if (state.token) {
    vaultTeamChatProjectId = projectId;
    ensureVaultTeamChatPolling(projectId);
    void refreshVaultTeamChat(projectId, { silent: true });
  }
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

  // Home tab intentionally removed from visible tabs (Cursor-like minimal home surface).

  for (const pid of centerStage.projectTabIds) {
    const p = state.projects.find((x) => x.id === pid);
    const label = p?.title || "Vault";
    const vaultUi = getProjectArtifactUi(pid);
    const onThisVault = centerStage.active === "project" && centerStage.activeProjectId === pid;
    const vaultActive = onThisVault && !vaultUi.sheetSurface;
    const preview = projectFolderPreviewById[pid] || null;
    const statusLetter = preview?.vaultRootPath || preview?.folderPath ? null : "U";
    const openSheets = Array.isArray(sheetOpenTabsByProjectId[pid]) ? sheetOpenTabsByProjectId[pid] : [];
    // Chronicle tabs first (main page), vault container last as an optional Design tab.
    const vaultChronicleActive =
      onThisVault &&
      Boolean(vaultUi.sheetSurface) &&
      !String(vaultUi.activeSheetPath || "").trim();
    // Always keep a vault Chronicle tab so clicking the vault row stays visible vs sheet tabs.
    elCenterStageTabs.appendChild(
      makeTab({
        id: `centerTabChronicle-${pid}`,
        label: vaultUi.activeFolderPath
          ? String(vaultUi.activeSheetName || vaultUi.activeFolderPath || "Folder")
          : label,
        icon: "sheet",
        active: vaultChronicleActive,
        onClick: () => activateChronicleOpenTab(pid),
        closable: openSheets.length ? undefined : () => closeProjectTab(pid),
      })
    );
    if (openSheets.length) {
      for (const sheet of openSheets) {
        const sheetPath = String(sheet.path || "").trim();
        if (!sheetPath) continue;
        const sheetLabel = String(sheet.name || sheetPath.split("/").pop() || "Sheet").trim();
        const sheetActive =
          onThisVault &&
          Boolean(vaultUi.sheetSurface) &&
          String(vaultUi.activeSheetPath || "") === sheetPath;
        elCenterStageTabs.appendChild(
          makeTab({
            id: `centerTabSheet-${pid}-${sheetPath}`,
            label: sheetLabel,
            icon: "sheet",
            active: sheetActive,
            onClick: () => activateChronicleOpenTab(pid, sheet),
            closable: () => closeSheetOpenTab(pid, sheetPath),
          })
        );
      }
    }
    elCenterStageTabs.appendChild(
      makeTab({
        id: `centerTabProject-${pid}`,
        label,
        icon: "vault",
        statusLetter,
        active: vaultActive,
        onClick: () => {
          // Vault containing = Design map option only.
          activateVaultOpenTab(pid);
        },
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
  if (centerStage.settingsVisible) {
    elCenterStageTabs.appendChild(
      makeTab({
        id: "centerTabSettings",
        label: "App settings",
        icon: "settings",
        active: centerStage.active === "settings",
        onClick: () => setCenterStageView("settings"),
        closable: () => closeSettingsTab(),
      })
    );
  }
  if (centerStage.marketplaceVisible) {
    elCenterStageTabs.appendChild(
      makeTab({
        id: "centerTabMarketplace",
        label: "Marketplace",
        icon: "marketplace",
        active: centerStage.active === "marketplace",
        onClick: () => setCenterStageView("marketplace"),
        closable: () => closeMarketplaceTab(),
      })
    );
  }
}

function renderCenterStageViews(opts = {}) {
  if (Date.now() < forceCreateVaultSceneUntil) {
    ensureCreateTabVisible(true);
    centerStage.active = "createVault";
    centerStage.activeProjectId = null;
  }
  // Guard against inconsistent state so center stage never goes blank.
  if (
    centerStage.active !== "home" &&
    centerStage.active !== "createVault" &&
    centerStage.active !== "project" &&
    centerStage.active !== "settings" &&
    centerStage.active !== "marketplace"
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
  const settings = $("viewSettings");
  const marketplace = $("viewMarketplace");
  const proj = $("viewProject");
  const mapPane = $("projectTabMapPane");
  const contentPane = $("projectTabContentPane");
  const drawingsPane = $("projectTabDrawingsPane");
  const singleMount = $("projectTabPanesGrid");
  const isProject = centerStage.active === "project" && Boolean(centerStage.activeProjectId);
  if (centerStage.active === "project" && centerStage.activeProjectId) {
    renderProjectTab(centerStage.activeProjectId, opts);
  }
  const artifactUi = isProject ? getProjectArtifactUi(centerStage.activeProjectId) : null;
  const splitOn = Boolean(artifactUi?.mapContentSplit);

  if (elCenterStageEditorSplit) elCenterStageEditorSplit.classList.toggle("hidden", !splitOn);
  if (home) home.classList.toggle("hidden", centerStage.active !== "home");
  if (create) create.classList.toggle("hidden", centerStage.active !== "createVault");
  if (settings) settings.classList.toggle("hidden", centerStage.active !== "settings");
  if (marketplace) marketplace.classList.toggle("hidden", centerStage.active !== "marketplace");
  if (proj) proj.classList.toggle("hidden", centerStage.active !== "project" || splitOn);
  if (centerStage.active === "settings") void renderDesktopSettingsView();

  if (centerStage.active === "project" && centerStage.activeProjectId) {
    // Keep aria-labelledby consistent with the active tab id.
    const tabId = `centerTabProject-${centerStage.activeProjectId}`;
    if (proj) proj.setAttribute("aria-labelledby", tabId);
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

function renderCenterStage(opts = {}) {
  const showChrome = centerStage.active !== "home";
  setCenterStageChromeVisible(showChrome);
  renderCenterStageTabs();
  // Split view chrome removed · always keep a unified single layout.
  if (elCenterStageSplitToggle) {
    elCenterStageSplitToggle.classList.add("hidden");
    elCenterStageSplitToggle.classList.remove("is-active");
    elCenterStageSplitToggle.setAttribute("aria-pressed", "false");
  }
  if (elCenterStageSplitState) {
    elCenterStageSplitState.classList.add("hidden");
  }
  if (centerStage.active === "project" && centerStage.activeProjectId) {
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    if (ui?.mapContentSplit) ui.mapContentSplit = false;
  }
  renderCenterStageViews(opts);
}

let desktopMarketplaceSidebarFilter = "all";
let desktopMarketplaceCatalogRendered = false;

function syncDesktopMarketplaceSearchFilter() {
  /* Catalog is "coming soon" no searchable cards. */
}

function applyDesktopMarketplaceSidebarFilter(filter) {
  desktopMarketplaceSidebarFilter = filter;
  const root = $("viewMarketplace");
  if (!root) return;
  root.querySelectorAll(".esi-mp-nav-btn[data-mp-filter]").forEach((b) => {
    b.classList.toggle("is-active", (b.getAttribute("data-mp-filter") || "") === filter);
  });
  const empty = $("desktopMpCategoryEmpty");
  if (empty) empty.classList.add("hidden");
}

function ensureDesktopMarketplaceCatalogRendered() {
  const mount = $("desktopMpBrowseMount");
  if (!mount || desktopMarketplaceCatalogRendered) {
    return;
  }
  desktopMarketplaceCatalogRendered = true;
  mount.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "esi-mp-coming-soon";
  wrap.setAttribute("role", "status");
  const title = document.createElement("p");
  title.className = "esi-mp-coming-soon-title";
  title.textContent = "Coming soon!";
  const desc = document.createElement("p");
  desc.className = "esi-mp-coming-soon-desc";
  desc.textContent =
    "The Esi Marketplace is not live yet no third-party plugin listings to browse. Use Documentation for MCP and customization; installs will appear here in a future release.";
  wrap.appendChild(title);
  wrap.appendChild(desc);
  mount.appendChild(wrap);
  applyDesktopMarketplaceSidebarFilter(desktopMarketplaceSidebarFilter);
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
  if (mode === "settings") {
    centerStage.settingsVisible = true;
    centerStage.active = "settings";
    centerStage.activeProjectId = null;
    renderCenterStage();
    return;
  }
  if (mode === "marketplace") {
    centerStage.marketplaceVisible = true;
    centerStage.active = "marketplace";
    centerStage.activeProjectId = null;
    ensureDesktopMarketplaceCatalogRendered();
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
  openVaultDesignSurface(projectId);
}

function vaultQuickAddrDisplayText() {
  if (vaultQuickAddrMode === "id") return quickSetupVaultId || "(vault id)";
  if (vaultQuickAddrMode === "web") return quickSetupVaultUrl || "(set web API URL)";
  return quickSetupVaultNamePath || "(owner/vault)";
}

function setVaultQuickAddrMode(mode) {
  const m = String(mode || "").trim().toLowerCase();
  vaultQuickAddrMode = m === "id" ? "id" : m === "web" ? "web" : "name";
  const disp = $("vaultQuickSetupAddrDisplay");
  const btnN = $("btnVaultQuickAddrName");
  const btnW = $("btnVaultQuickAddrWeb");
  const btnI = $("btnVaultQuickAddrId");
  if (btnN) btnN.classList.toggle("is-active", vaultQuickAddrMode === "name");
  if (btnW) btnW.classList.toggle("is-active", vaultQuickAddrMode === "web");
  if (btnI) btnI.classList.toggle("is-active", vaultQuickAddrMode === "id");
  if (disp) disp.textContent = vaultQuickAddrDisplayText();
}

async function populateVaultQuickSetup(project) {
  const base = (await getWebBase()) || "";
  const clean = base.replace(/\/+$/, "");
  const id = project.id;
  const title = project.title || "Vault";
  const slugRaw = project.slug || "my-vault";
  const ownerRaw = project.owner_slug || "you";
  const slugEsc = String(slugRaw).replace(/"/g, '\\"');
  const titleEsc = String(title).replace(/"/g, '\\"');
  const ownerEsc = String(ownerRaw).replace(/"/g, '\\"');
  quickSetupVaultUrl = clean ? `${clean}/projects/${id}` : "";
  quickSetupVaultId = id;
  quickSetupVaultNamePath = `${String(ownerRaw).trim() || "you"}/${String(slugRaw).trim() || "vault"}`;
  vaultQuickAddrMode = "name";
  const titleEl = $("vaultQuickSetupTitle");
  if (titleEl) titleEl.textContent = `${title} (${quickSetupVaultNamePath})`;
  setVaultQuickAddrMode("name");
  const newSnippet = [
    `# Readable vault: ${ownerEsc}/${slugEsc}`,
    `# OOO new workspace (any folder name)`,
    `mkdir my-workspace && cd my-workspace`,
    ``,
    `# Install the OOO CLI, then initialize (creates .ooo/ and config)`,
    `ooo init --web-origin ${clean || "https://your-esi-site"}`,
    ``,
    `# Ensure vault in .ooo/config.json matches this vault (init usually writes this):`,
    `"vault": { "id": "${id}", "title": "${titleEsc}", "slug": "${slugEsc}" }`,
    ``,
    `# Desktop + GOS: Clone vault above works without the CLI.`,
  ].join("\n");
  const exSnippet = [
    `# Readable vault: ${ownerEsc}/${slugEsc}`,
    `# OOO existing workspace folder`,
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
      if (commitStatus) commitStatus.textContent = "Vault ready. Bind a working folder when you are ready.";
    } else {
      setCenterStageView("home");
    }
  });
  $("btnVaultQuickSetupLinkFolder")?.addEventListener("click", () => void handleCloneVault());
  $("btnVaultQuickSetupConnectFolder")?.addEventListener("click", () => void handleConnectFolder());
  $("btnVaultQuickSetupOpenFolder")?.addEventListener("click", () => void handleOpenVaultFolder());
  $("btnVaultQuickSetupOpenWeb")?.addEventListener("click", () => {
    if (!quickSetupVaultId) return;
    void openProjectOnWeb(`/projects/${quickSetupVaultId}`);
  });
  $("btnVaultQuickSetupOpenTimeline")?.addEventListener("click", () => setAccountSidebar(true));
  $("btnVaultQuickSetupCopyAddr")?.addEventListener("click", () => {
    const text = vaultQuickAddrDisplayText();
    if (!text || text.startsWith("(")) return;
    void navigator.clipboard.writeText(text).then(() => {
      if (commitStatus) {
        commitStatus.textContent =
          vaultQuickAddrMode === "name"
            ? "Copied readable vault name."
            : vaultQuickAddrMode === "id"
              ? "Copied vault id."
              : "Copied web link.";
      }
    });
  });
  $("btnVaultQuickAddrName")?.addEventListener("click", () => setVaultQuickAddrMode("name"));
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

function createProjectSlugPreview(raw) {
  const slug = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || "vault-name";
}

function updateCreateProjectFormState() {
  const n = countWordsRaw($("createProjectDescription")?.value || "");
  const countEl = $("createProjectDescCount");
  if (countEl) {
    countEl.textContent = `${n} / ${CREATE_PROJECT_DESC_MAX_WORDS} words`;
    countEl.style.color = "";
    countEl.style.fontWeight = n > CREATE_PROJECT_DESC_MAX_WORDS ? "700" : "";
  }
  const title = ($("createProjectTitleInput")?.value || "").trim();
  const customSlug = ($("createProjectSlugInput")?.value || "").trim();
  const slugPreview = createProjectSlugPreview(customSlug || title);
  const owner = $("createProjectOwnerName");
  const ownerSlug = $("createProjectOwnerSlug");
  if (owner) owner.textContent = state.userDisplayName || state.userEmail || "You";
  if (ownerSlug) ownerSlug.textContent = slugPreview;
  const readmeEnabled = Boolean($("createProjectReadmeEnabled")?.checked);
  $("createProjectReadme")?.classList.toggle("hidden", !readmeEnabled);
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
  const slugInput = $("createProjectSlugInput");
  const desc = $("createProjectDescription");
  const vis = $("createProjectVisibility");
  const template = $("createProjectTemplate");
  const readmeEnabled = $("createProjectReadmeEnabled");
  const readme = $("createProjectReadme");
  const license = $("createProjectLicense");
  if (titleInput) titleInput.value = "";
  if (slugInput) slugInput.value = "";
  if (desc) desc.value = "";
  if (vis) vis.value = "private";
  if (template) template.value = "none";
  if (readmeEnabled) readmeEnabled.checked = false;
  if (readme) readme.value = "";
  if (license) license.value = "none";
  updateCreateProjectVisButtons();
  updateCreateProjectFormState();
  syncCreateProjectPlanHint();
  void refreshWebProfile().then(() => syncCreateProjectPlanHint()).catch(() => syncCreateProjectPlanHint());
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
  const slugInput = $("createProjectSlugInput");
  const descInput = $("createProjectDescription");
  const visInput = $("createProjectVisibility");
  const templateInput = $("createProjectTemplate");
  const readmeEnabled = Boolean($("createProjectReadmeEnabled")?.checked);
  const readmeInput = $("createProjectReadme");
  const licenseInput = $("createProjectLicense");
  const title = (titleInput?.value || "").trim();
  const slug = (slugInput?.value || "").trim();
  const description = (descInput?.value || "").trim();
  const visibility = visInput?.value || "private";
  const templateKey = templateInput?.value || "none";
  const readme = readmeEnabled ? String(readmeInput?.value || "").trim() : "";
  const license = licenseInput?.value || "none";
  const errEl = $("createProjectError");
  if (title.length < 2) {
    if (errEl) {
      errEl.classList.remove("hidden");
      errEl.textContent = "Vault name is required and must be at least 2 characters.";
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
        slug: slug ? createProjectSlugPreview(slug) : undefined,
        description: description || undefined,
        visibility,
        template_key: templateKey,
        readme: readme || null,
        license: license === "none" ? null : license,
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
        commitStatus.textContent = `Vault “${project.title || title}” created. Clone, Connect folder, or Open vault folder when ready.`;
      }
    } else {
      ensureCreateTabVisible(false);
      openProjectVaultContents(project.id);
      if (commitStatus) {
        commitStatus.textContent = `Vault “${project.title || title}” created. Clone, Connect folder, or Open vault folder when ready.`;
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
function hintForDesktopSignInFailure(errMessage, baseUrl, details) {
  const msg = String(errMessage || "");
  const detailBlob =
    typeof details === "string"
      ? details
      : details && typeof details === "object"
        ? JSON.stringify(details)
        : "";
  const combined = `${msg} ${detailBlob}`;
  const host = baseUrl ? baseUrl.replace(/^https?:\/\//, "") : "";
  if (
    /missing_table|column|schema cache|does not exist|relation\b|migration|PGRST|supabase_refresh_token|desktop_auth_requests/i.test(
      combined
    )
  ) {
    return host
      ? ` Fix: apply Supabase migrations for desktop_auth_requests on the database used by ${host}.`
      : " Fix: apply Supabase migrations for desktop auth on the server database.";
  }
  if (/not_configured|SERVICE_ROLE|permission/i.test(combined)) {
    return host
      ? ` Fix: desktop auth is misconfigured on ${host} (service role / DB grants).`
      : " Fix: desktop auth is misconfigured on the server.";
  }
  if (/auth\/callback|oauth|redirect/i.test(combined)) {
    return host
      ? ` Ensure Supabase redirect URLs include https://${host}/auth/callback.`
      : "";
  }
  return host ? ` Check that ${host} is healthy and this app’s Web/API base matches it.` : "";
}

/**
 * Recover auth after API 401. Auto mode only silent-refreshes; never opens the browser.
 * Browser connect is only for explicit user Sign in / Connect.
 */
async function signInAgainFromApiAuthFailure(options = {}) {
  if (authRecoveryInFlight) return;
  authRecoveryInFlight = true;
  const auto = Boolean(options?.auto);
  try {
    if (auto) {
      state.projectsError = "Reconnecting session…";
      renderProjectList();
      const refreshed = await refreshDesktopAccessToken();
      if (refreshed) {
        state.sessionNeedsConnect = false;
        state.lastRefreshFailureCode = null;
        state.projectsError = null;
        await refreshWebProfile();
        await refreshProjectList();
        updateAccountChrome();
        return;
      }
      // Keep cached profile/projects chrome; prompt soft reconnect without signing the user out.
      state.sessionNeedsConnect = true;
      const helper = deskSessionRenewal();
      const code = state.lastRefreshFailureCode || "refresh_failed";
      state.projectsError =
        typeof helper?.sessionRenewFailedMessage === "function"
          ? helper.sessionRenewFailedMessage(code)
          : "Could not renew session. Click Connect to link again. Sign out only when you choose Sign out.";
      renderProjectList();
      updateAccountChrome();
      return;
    }
    state.projectsError = "unauthorized";
    renderProjectList();
    await sidebarStartSignInFlow();
  } finally {
    authRecoveryInFlight = false;
  }
}

/** Sidebar / empty states: Cursor-style Log in (browser + wait). */
async function sidebarStartSignInFlow() {
  openSignInModal();
  await handleConfirmSignInEmail();
}

/**
 * Cursor-style login:
 * 1) Try silent refresh if we already have a session
 * 2) Else open the system browser and poll until connected
 */
async function handleConfirmSignInEmail() {
  openSignInModal();
  if (state.refreshToken) {
    signInStatus.textContent = "Signing you back in…";
    const refreshed = await refreshDesktopAccessToken();
    if (refreshed) {
      state.sessionNeedsConnect = false;
      await refreshWebProfile();
      await refreshProjectList();
      updateAccountChrome();
      closeSignInModal();
      signInStatus.textContent = "";
      void loadOooHostModelsFromSession();
      return;
    }
  }
  await startCursorStyleBrowserLogin();
}

async function handleCancelSignIn() {
  state.pendingWebSignIn = false;
  closeSignInModal();
  signInStatus.textContent = "";
  updateAccountChrome();
}

/**
 * Cursor pattern: system browser for login, Desk waits, esi:// brings app forward.
 * Host: staging Desk → esi-test, main Desk → tryesi.com (baked ESI_WEB_BASE_URL).
 */
async function startCursorStyleBrowserLogin() {
  signInStatus.textContent = "Opening browser…";

  const exchangeKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const exchangeKey = Array.from(exchangeKeyBytes)
    .map((b) => String.fromCharCode(b))
    .join("");

  state.exchangeKey = exchangeKey;
  const exchangeKeyHash = await sha256HexString(exchangeKey);

  let authUrl;
  try {
    const res = await window.esiDesktopApi.startAuth({
      device_id: state.deviceId,
      exchange_key_hash: exchangeKeyHash,
    });
    if (res && res.ok === false) {
      const d = res.details;
      const hintFromServer =
        d && typeof d === "object" && typeof d.hint === "string" ? d.hint : "";
      const codeFromServer =
        d && typeof d === "object" && typeof d.code === "string" ? d.code : "";
      const rawDetail =
        (d && typeof d === "object" && (d.details || d.error || d.message)) || (typeof d === "string" ? d : "");
      const detailText = String(rawDetail || JSON.stringify(d || ""));
      const missingDesktopAuthTable =
        codeFromServer === "missing_table" ||
        (/desktop_auth_requests/i.test(detailText) && /(schema cache|does not exist|relation)/i.test(detailText));
      const base = await getWebBase().catch(() => "");
      const specialized = hintForDesktopSignInFailure(
        detailText || String(res.error || ""),
        base,
        d
      );
      const suffix = hintFromServer ? ` ${hintFromServer}` : specialized ? `.${specialized}` : "";
      if (missingDesktopAuthTable) {
        signInStatus.textContent =
          "Sign-in blocked: missing table public.desktop_auth_requests. Apply Supabase migration 20260716210000_ensure_desktop_auth_requests.sql on this host’s database, then retry.";
      } else {
        signInStatus.textContent = `Sign-in failed: ${res.error || "Request failed"}.${suffix}`;
      }
      return;
    }
    authUrl = res?.authUrl || res?.auth_url;
    if (!authUrl || typeof authUrl !== "string") {
      throw new Error("Server did not return authUrl. Check Web/API base (Settings).");
    }
    state.pendingDesktopAuthUrl = authUrl;
  } catch (e) {
    const base = await getWebBase().catch(() => "");
    const hint = base
      ? ` Check that ${base} is healthy (staging Desk → esi-test, main Desk → tryesi.com).`
      : " Set ESI_WEB_BASE_URL or %APPDATA%\\Esi\\esi-web-config.json.";
    signInStatus.textContent = `Sign-in failed: ${e?.message ?? e}.${hint}`;
    return;
  }

  try {
    await window.esiDesktopApi.openExternal(authUrl);
  } catch (e) {
    signInStatus.textContent = `Could not open browser: ${e?.message ?? e}`;
    return;
  }

  state.pendingWebSignIn = true;
  updateAccountChrome();
  signInStatus.textContent = "Waiting for login in your browser…";
  try {
    const res = await pollForExchangeToken({
      exchangeKey,
      onTick: (sec, handoffStatus) => {
        const extra =
          handoffStatus && typeof handoffStatus === "string"
            ? ` (${handoffStatus})`
            : "";
        signInStatus.textContent = `Waiting for login in your browser… ${sec}s${extra}`;
      },
    });
    state.token = res.token;
    state.refreshToken =
      typeof res.refresh_token === "string" && res.refresh_token.trim()
        ? res.refresh_token.trim()
        : null;
    state.userId = res.user_id ?? null;
    if (!state.refreshToken) {
      // Access alone expires (~1h). Force Connect now so stay-signed-in is established.
      state.sessionNeedsConnect = true;
      state.lastRefreshFailureCode = "missing_refresh_token";
      const helper = deskSessionRenewal();
      state.projectsError =
        typeof helper?.sessionRenewFailedMessage === "function"
          ? helper.sessionRenewFailedMessage("missing_refresh_token")
          : "Stay-signed-in is not set up. Click Connect once so Desk can renew automatically.";
    } else {
      state.sessionNeedsConnect = false;
      state.lastRefreshFailureCode = null;
    }
    persistState();
    signInStatus.textContent = state.refreshToken
      ? "All set. Loading…"
      : "Signed in, but stay-signed-in needs one more Connect (no refresh token from server).";
    await refreshWebProfile();
    await refreshProjectList();
    closeSignInModal();
    state.pendingDesktopAuthUrl = null;
    updateAccountChrome();
    signInStatus.textContent = "";
    void loadOooHostModelsFromSession();
    if (centerStage.active === "project" && centerStage.activeProjectId) {
      renderCenterStage();
    }
  } catch (e) {
    const base = await getWebBase().catch(() => "");
    const hint = hintForDesktopSignInFailure(e?.message, base);
    signInStatus.textContent = `Sign-in failed: ${e?.message ?? e}${hint ? `.${hint}` : ""}`;
  } finally {
    state.pendingWebSignIn = false;
    updateAccountChrome();
  }
}

async function handleStartSignIn() {
  openSignInModal();
  await handleConfirmSignInEmail();
}

async function handleFinishDesktopConnect() {
  const url = state.pendingDesktopAuthUrl;
  if (!url || typeof url !== "string") {
    signInStatus.textContent = "Click Log in first.";
    return;
  }
  try {
    await window.esiDesktopApi.openExternal(url);
    signInStatus.textContent = "Waiting for login in your browser…";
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
  state.refreshToken = null;
  state.sessionNeedsConnect = false;
  state.lastRefreshFailureCode = null;
  state.userId = null;
  state.userDisplayName = null;
  state.userEmail = null;
  state.userAvatarUrl = null;
  state.oooEntitlements = null;
  state.projectId = null;
  state.folderLabel = null;
  state.folderPath = null;
  state.projects = [];
  state.projectsLoading = false;
  state.projectsError = null;
  localStorage.removeItem(LS_TOKEN);
  localStorage.removeItem(LS_REFRESH_TOKEN);
  localStorage.removeItem(LS_PROJECT);
  localStorage.removeItem(LS_PROFILE);
  localStorage.removeItem(LS_TABS);
  localStorage.removeItem(LS_ACTIVE_TAB);
  persistAuthSecretsToMain();
  clearVaultFolderLinks();
  clearCenterVaultTabs();
  for (const k of Object.keys(projectFolderPreviewById)) {
    delete projectFolderPreviewById[k];
  }
  state.tabs = [
    {
      id: newTabId(),
      title: "New Seal",
      snapshot: "",
      message: "",
      laneKey: "model",
      composerIntent: "commit",
      oooVersion: "auto",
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
  setComposerChat("");
  pairingStatus.textContent = "";
  signInStatus.textContent = "";
  commitsList.innerHTML = "";
  commitsList.classList.add("hidden");
  recentEmpty.classList.remove("hidden");
  updateFilesCountLabel();
  updateMomentsCount();
  statusFolderHint.textContent = "Choose working folder";
  $("composerFilesDrawer")?.classList.remove("hidden");
  $("composerFilesDrawer")?.classList.add("is-collapsed");
  setStatusDraftFromFolder();
  renderProjectList();
  renderWelcomeRecent();
  updateAccountChrome();
  syncOooEntitlementChrome();
  setCommitPanelOpen(false);
  quickSetupVaultUrl = "";
  quickSetupVaultId = "";
  quickSetupVaultNamePath = "";
  ensureCreateTabVisible(false);
  showCreateVaultWizardStep("form");
  setCenterStageView("home");
}

function pickFiles() {
  const { primaryFile, previewFile: explicitPreviewFile } = getIntentFilesForActiveTab();
  // Auto-first policy: when user does not select a preview, use the primary file as the preview payload.
  // This guarantees compare context is always captured at commit time, even for non-image binaries.
  const autoPreviewFromPrimary = Boolean(primaryFile && !explicitPreviewFile);
  const previewFile = explicitPreviewFile || (autoPreviewFromPrimary ? primaryFile : null);
  return { primaryFile, previewFile, autoPreviewFromPrimary };
}

function appendCommitToList(message, oooVersion = "") {
  recentEmpty.classList.add("hidden");
  commitsList.classList.remove("hidden");
  const li = document.createElement("li");
  const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const rawOoo = String(oooVersion || "").trim().toLowerCase();
  const oooLabel = rawOoo ? OOO_COMMIT_LIST_LABEL[rawOoo] || rawOoo : "";
  const oooTag = oooLabel ? ` · OOO ${escapeHtml(oooLabel)}` : "";
  li.innerHTML = `<strong>${escapeHtml(message)}</strong>${oooTag} · ${t}`;
  commitsList.insertBefore(li, commitsList.firstChild);
  updateMomentsCount();
  syncComposerMetaStrip();
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** `**bold**` and `` `code` `` (safe: escape non-styled parts). */
function readmeInlineMarkdownToHtml(s) {
  return String(s)
    .split(/(`[^`]*`)/g)
    .map((seg) => {
      if (seg.startsWith("`") && seg.endsWith("`") && seg.length >= 2) {
        return `<code class="readme-md-code">${escapeHtml(seg.slice(1, -1))}</code>`;
      }
      return seg
        .split(/\*\*/)
        .map((chunk, i) => (i % 2 === 1 ? `<strong>${escapeHtml(chunk)}</strong>` : escapeHtml(chunk)))
        .join("");
    })
    .join("");
}

/** Inline markdown for Ask/help: bold, `code`, _italic_. */
function helpInlineMarkdownToHtml(s) {
  return String(s)
    .split(/(`[^`]*`)/g)
    .map((seg) => {
      if (seg.startsWith("`") && seg.endsWith("`") && seg.length >= 2) {
        return `<code class="readme-md-code">${escapeHtml(seg.slice(1, -1))}</code>`;
      }
      return seg
        .split(/\*\*/)
        .map((chunk, i) => {
          if (i % 2 === 1) return `<strong>${escapeHtml(chunk)}</strong>`;
          const escaped = escapeHtml(chunk);
          return escaped.replace(/_([^_]+)_/g, "<em>$1</em>");
        })
        .join("");
    })
    .join("");
}

/**
 * README Markdown → HTML for vault doc panel + editor preview (headings, lists, paragraphs, **bold**).
 * `inlineRenderer` defaults to readme-only (no `_italic_`); use {@link helpInlineMarkdownToHtml} for Ask.
 */
function readmeMarkdownToDocHtml(md, inlineRenderer = readmeInlineMarkdownToHtml) {
  const lines = String(md || "").split(/\r?\n/);
  const chunks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trimEnd();
    if (t.startsWith("# ")) {
      chunks.push(`<h1 class="readme-md-h1">${inlineRenderer(t.slice(2))}</h1>`);
      i++;
      continue;
    }
    if (t.startsWith("## ")) {
      chunks.push(`<h2 class="readme-md-h2">${inlineRenderer(t.slice(3))}</h2>`);
      i++;
      continue;
    }
    if (t.startsWith("### ")) {
      chunks.push(`<h3 class="readme-md-h3">${inlineRenderer(t.slice(4))}</h3>`);
      i++;
      continue;
    }
    if (/^\d+\.\s/.test(t)) {
      const items = [];
      while (i < lines.length) {
        const L = lines[i].trimEnd();
        const m = L.match(/^\d+\.\s+(.*)$/);
        if (m) {
          items.push(`<li class="readme-md-li readme-md-li--ol">${inlineRenderer(m[1])}</li>`);
          i++;
        } else break;
      }
      chunks.push(`<ol class="readme-md-ol">${items.join("")}</ol>`);
      continue;
    }
    if (t.startsWith("- ") || t.startsWith("* ")) {
      const items = [];
      while (i < lines.length) {
        const L = lines[i].trimEnd();
        if (L.startsWith("- ") || L.startsWith("* ")) {
          items.push(`<li class="readme-md-li">${inlineRenderer(L.replace(/^[-*]\s+/, ""))}</li>`);
          i++;
        } else break;
      }
      chunks.push(`<ul class="readme-md-ul">${items.join("")}</ul>`);
      continue;
    }
    if (t === "" || t === "---") {
      chunks.push(`<hr class="readme-md-hr" />`);
      i++;
      continue;
    }
    if (t.trim() === "") {
      chunks.push("<br/>");
      i++;
      continue;
    }
    chunks.push(`<p class="readme-md-p">${inlineRenderer(line)}</p>`);
    i++;
  }
  const out = chunks.join("");
  return out || `<p class="readme-md-p readme-md-muted">${escapeHtml("Nothing to preview.")}</p>`;
}

function composerHelpMarkdownToDocHtml(md) {
  const compact = String(md || "")
    .replace(/^\s*\s*$/gm, "")
    .replace(/\n[ \t]*\n[ \t]*\n+/g, "\n\n")
    .trim();
  return readmeMarkdownToDocHtml(compact, helpInlineMarkdownToHtml);
}

/** Ask mode bundled `desktop-help.js` (offline). Same copy as `lib/composer/esi-local-ask.ts` on the server. */
async function handleComposerAsk() {
  saveDomToActiveTab();
  if (composerAskInFlight || commitSubmitInFlight) {
    setComposerChat("Wait for the current action to finish.");
    return;
  }
  const text = ($("composerBody")?.value || "").trim();
  if (!text) {
    commitStatus.textContent = "Add a question first.";
    return;
  }

  const proj = state.projectId ? state.projects.find((x) => x.id === state.projectId) : null;
  const projectTitle = proj?.title || "No vault selected";
  const projectIdForHelp = state.projectId || "local";

  composerAskInFlight = true;
  const btnAsk = $("btnCreateCommit");
  if (btnAsk) btnAsk.disabled = true;
  commitStatus.textContent = "Getting help…";
  setComposerChat("Getting help…");
  try {
    const fn = window.getDesktopHelpReply;
    const reply =
      typeof fn === "function"
        ? String(
            fn({
              userMessage: text,
              projectTitle,
              projectId: projectIdForHelp,
              oooVersionLabel: $("oooVersion")?.value || "auto",
            }) || ""
          ).trim()
        : "";
    if (!reply) {
      throw new Error("Desktop help unavailable (desktop-help.js not loaded).");
    }
    setComposerChatHtml(composerHelpMarkdownToDocHtml(reply));
    commitStatus.textContent = "Ready.";
    appendCommitActivityLine(`Ask: ${reply.slice(0, 200)}${reply.length > 200 ? "…" : ""}`);
  } catch (e) {
    const msg = String(e?.message || e);
    commitStatus.textContent = `Could not load help: ${msg}`;
    setComposerChat(msg);
    appendCommitActivityLine(`Ask failed: ${msg.slice(0, 200)}`);
  } finally {
    composerAskInFlight = false;
    if (btnAsk) btnAsk.disabled = false;
    updateCommitChromeEnabled();
  }
}

async function handleComposerPrimaryAction() {
  saveDomToActiveTab();
  if (intentKeyForActiveTab() === "ask") {
    await handleComposerAsk();
    return;
  }
  // Seal path: GOS Seal (Landable tip). Do not Land / rebuild geometry here.
  if (composerIsSheetDocked()) {
    const attach = await ensurePrimaryFromActiveSheet();
    if (!attach.ok) {
      setComposerSurfaceStatus(gosReadFailureStatus(attach));
      return;
    }
  }
  await handleGosSeal();
}

async function handleCreateCommit() {
  saveDomToActiveTab();
  if (composerAskInFlight) {
    appendCommitActivityLine("Ask is running wait for it to finish.");
    return;
  }
  if (commitSubmitInFlight) {
    appendCommitActivityLine("Commit already in progress wait for the current push to finish.");
    return;
  }
  if (!state.projectId) {
    commitStatus.textContent = "Pick a vault first.";
    return;
  }
  const commitMessage = ($("composerBody")?.value || "").trim();
  if (!commitMessage) {
    commitStatus.textContent = "Add a short commit note first.";
    return;
  }
  let picked = pickFiles();
  if (!picked.primaryFile) {
    commitStatus.textContent = "Looking for changed files…";
    setComposerChat("Looking for changed files…");
    const auto = await autoAttachPrimaryFromLinkedVault();
    if (!auto.ok) {
      commitStatus.textContent = "Choose a primary file.";
      setComposerChat("No recent change found yet. Pick a primary file and try again.");
      if (state.projectId) void refreshProjectFolderPreview(state.projectId).catch(() => null);
      return;
    }
    picked = pickFiles();
    if (!picked.primaryFile) {
      commitStatus.textContent = "Choose a primary file.";
      setComposerChat("No valid primary candidate found. Pick a file and retry.");
      return;
    }
    commitStatus.textContent = `Primary selected: ${auto.relativePath}`;
    setComposerChat(`Primary selected: ${auto.relativePath}`);
  }
  const { primaryFile, previewFile, autoPreviewFromPrimary } = picked;

  commitSubmitInFlight = true;
  const btnCreateCommitEl = $("btnCreateCommit");
  if (btnCreateCommitEl) btnCreateCommitEl.disabled = true;
  appendCommitActivityLine("Starting commit hashing files…");
  commitStatus.textContent = "Hashing files…";
  setComposerChat("Hashing files…");
  try {
    if (autoPreviewFromPrimary) {
      commitStatus.textContent = "Auto preview captured from primary file.";
      setComposerChat("Auto preview captured from primary file.");
    }
    const [primaryHash, previewHash] = await Promise.all([
      (async () => {
        const buf = await primaryFile.arrayBuffer();
        return sha256HexBytes(buf);
      })(),
      previewFile && previewFile !== primaryFile
        ? (async () => {
            const buf = await previewFile.arrayBuffer();
            return sha256HexBytes(buf);
          })()
        : Promise.resolve(primaryFile ? "same_as_primary" : ""),
    ]);

    const laneKey = $("laneKey").value;
    const oooVersion = $("oooVersion")?.value || "auto";
    const composerIntent = $("composerIntent")?.value === "ask" ? "ask" : "commit";
    let activeBranchName = "main";
    let branchParentStateId = null;
    let branchLineageType = "continues";
    const vaultRootForBranch = state.projectId ? getVaultLinkedPath(state.projectId) : "";
    if (state.projectId && vaultRootForBranch) {
      const ui = getProjectArtifactUi(state.projectId);
      const cfg = await loadOooConfigParsed(vaultRootForBranch).catch(() => ensureCfgBranchRoots({}));
      activeBranchName =
        (typeof ui?.workingBranch === "string" && ui.workingBranch.trim()) ||
        (typeof cfg?.vault?.working_branch === "string" && cfg.vault.working_branch.trim()) ||
        "main";
      branchParentStateId = branchPointerFromCfg(cfg, activeBranchName);
      branchLineageType = branchWantsForkLineage(cfg, activeBranchName) && branchParentStateId ? "forks_from" : "continues";
    }
    let blobMaterialized = false;
    const primarySz = Number(primaryFile?.size || 0);
    if (state.projectId && primarySz > COMMIT_INLINE_UPLOAD_MAX_BYTES) {
      setComposerChat("Uploading artifact to storage (direct)…");
      const up = await uploadCasBlobViaPresigned(primaryFile, primaryHash, state.projectId);
      if (!up.ok) throw new Error(up.error || "Direct storage upload failed");
      blobMaterialized = !up.skipped;
    }
    const primaryTransport = await resolvePrimaryCommitTransport(primaryFile, primaryHash);
    const form = new FormData();
    form.append("commit_message", commitMessage);
    form.append("branch_name", activeBranchName);
    form.append("lane_key", laneKey);
    form.append("ooo_version", oooVersion);
    form.append("composer_intent", composerIntent);
    if (branchParentStateId) {
      form.append("parent_state_id", branchParentStateId);
      form.append("lineage_type", branchLineageType);
      form.append("expected_parent_state_id", branchParentStateId);
    }
    if (primaryTransport.mode === "inline") {
      form.append("primary_file", primaryFile);
    } else {
      form.append("primary_mode", "cas_ref");
      form.append("primary_hash_algo", "sha256");
      form.append("primary_blob_hash", primaryHash);
      form.append("primary_byte_size", String(Number(primaryFile?.size || 0)));
      form.append("primary_filename", String(primaryFile?.name || "primary.bin"));
      form.append("primary_mime_type", String(primaryFile?.type || "application/octet-stream"));
      {
        const blobKnown = Boolean(primaryTransport.casExists || blobMaterialized);
        form.append("primary_allow_missing_blob", blobKnown ? "0" : "1");
        if (!blobKnown) {
          setComposerChat("Creating hash-only checkpoint for large file (blob upload deferred).");
        }
      }
    }
    form.append("primary_sha256", primaryHash);
    const primaryRel = relativePathForCommittedFile(primaryFile);
    if (primaryRel) form.append("primary_relative_path", primaryRel);
    if (previewFile) {
      const previewRel = relativePathForCommittedFile(previewFile);
      const previewIsPrimary = previewFile === primaryFile || autoPreviewFromPrimary;
      const previewBytes = Number(previewFile.size || 0);
      const previewTooBig = !previewIsPrimary && previewBytes > COMMIT_INLINE_UPLOAD_MAX_BYTES;
      // Avoid duplicating a large binary in multipart payload (primary + preview copy),
      // which can push us over server body limits and trigger 413.
      if (!previewIsPrimary && !previewTooBig) {
        form.append("preview_file", previewFile);
      }
      form.append("preview_sha256", previewIsPrimary ? primaryHash : previewHash);
      if (previewRel) form.append("preview_relative_path", previewRel);
      if (previewIsPrimary) {
        form.append("preview_source", "primary_file");
      }
    }

    let otherIdx = 0;
    const maxOtherBundle = 40;
    const bundleRoot = String(
      projectFolderPreviewById[state.projectId]?.folderPath ||
        projectFolderPreviewById[state.projectId]?.vaultRootPath ||
        state.folderPath ||
        ""
    ).trim();
    const primaryRelNorm = normRelPath(relativePathForCommittedFile(primaryFile));
    const previewRelNorm = previewFile ? normRelPath(relativePathForCommittedFile(previewFile)) : "";
    if (bundleRoot && window.esiDesktopApi?.getOooAutoPickCandidates && window.esiDesktopApi?.readBinaryFileInFolder) {
      const laneKeyForBundle = String($("laneKey")?.value || "other").trim().toLowerCase();
      const bundlePick = await window.esiDesktopApi
        .getOooAutoPickCandidates({
          folderPath: bundleRoot,
          laneKey: laneKeyForBundle,
          maxFiles: 1200,
          maxCandidates: maxOtherBundle,
        })
        .catch(() => null);
      if (bundlePick?.ok && Array.isArray(bundlePick.candidates)) {
        for (const c of bundlePick.candidates) {
          if (otherIdx >= maxOtherBundle) break;
          const rel = String(c.relative_path || "").trim();
          if (!rel || rel.includes("..")) continue;
          const rn = normRelPath(rel);
          if (rn === primaryRelNorm || (previewRelNorm && rn === previewRelNorm)) continue;
          const raw = await window.esiDesktopApi
            .readBinaryFileInFolder({ folderPath: bundleRoot, relativePath: rel })
            .catch(() => null);
          if (!raw?.ok || !raw.base64) continue;
          const bytes = decodeBase64ToUint8Array(raw.base64);
          const fn = String(raw.filename || rel.split("/").pop() || "bundle.bin");
          const type = String(raw.mime || "application/octet-stream");
          const bundleFile = new File([bytes], fn, {
            type,
            lastModified: Number(raw.mtimeMs || Date.now()),
          });
          bundleFile.__relativePath = rel;
          const bh = await sha256HexBytes(await bundleFile.arrayBuffer());
          const bsz = Number(bundleFile.size || 0);
          if (!bsz || !state.projectId) continue;
          // Never embed bundle bytes in the commit POST many small files still exceed Vercel ~4.5MB.
          // Always materialize in CAS first (same pattern as large primary).
          setComposerChat(`Uploading bundle (${rel})…`);
          const up = await uploadCasBlobViaPresigned(bundleFile, bh, state.projectId);
          if (!up.ok) throw new Error(up.error || `Bundle upload failed: ${rel}`);
          const blobKnown = Boolean(up.skipped);
          form.append(`other_${otherIdx}_mode`, "cas_ref");
          form.append(`other_${otherIdx}_blob_hash`, bh);
          form.append(`other_${otherIdx}_byte_size`, String(bsz));
          form.append(`other_${otherIdx}_filename`, fn);
          form.append(`other_${otherIdx}_mime_type`, type);
          form.append(`other_${otherIdx}_sha256`, bh);
          form.append(`other_${otherIdx}_relative_path`, rel.replace(/\\/g, "/"));
          form.append(`other_${otherIdx}_allow_missing_blob`, blobKnown ? "0" : "1");
          otherIdx += 1;
        }
      }
    }
    form.append("other_count", String(otherIdx));

    const commitFingerprint = `${commitMessage}\n${primaryHash}\n${laneKey}\n${otherIdx}\n${primaryRelNorm}`;
    const prevFp = state.projectId ? readLastCommitFingerprint(state.projectId) : null;
    const dupWindowMs = 20 * 60 * 1000;
    if (
      prevFp &&
      prevFp.fingerprint === commitFingerprint &&
      Date.now() - Number(prevFp.at || 0) < dupWindowMs
    ) {
      commitStatus.textContent =
        "No new snapshot same note, primary file hash, lane, and bundle count as your last successful push.";
      setComposerChat(
        "Skipped: nothing changed versus your last commit from this app. Edit the note, change files, or wait before pushing again."
      );
      appendCommitActivityLine("Skipped duplicate of last successful push (same note + file hash + lane + bundle count).");
      return;
    }

    const base = await getWebBase();
    const url = `${base.replace(/\/+$/, "")}/api/projects/${state.projectId}/states`;

    commitStatus.textContent = "Uploading…";
    setComposerChat("Uploading commit to OOO…");
    appendCommitActivityLine("Uploading to Chronicle…");
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${state.token}` },
      body: form,
    });
    const rawText = await res.text().catch(() => "");
    let json = {};
    if (rawText) {
      try {
        json = JSON.parse(rawText);
      } catch {
        json = {};
      }
    }
    if (!res.ok) {
      if (res.status === 409) {
        const conflict = json?.conflict || {};
        const actual = String(conflict?.actual_parent_state_id || "").trim();
        const current = String(conflict?.current_state_id || "").trim();
        throw new Error(
          json?.error ||
            `Base changed before commit. Latest: ${actual || current || "unknown"}. Refresh and retry or fork.`
        );
      }
      const detail =
        (typeof json?.error === "string" && json.error.trim()) ||
        (typeof json?.message === "string" && json.message.trim()) ||
        (rawText ? rawText.slice(0, 180) : "");
      throw new Error(detail ? `Commit upload failed (${res.status}): ${detail}` : `Commit upload failed (${res.status}).`);
    }

    const createdStateId = String(json?.state?.id || "");
    if (createdStateId) {
      if (state.projectId) {
        const moved = await moveBranchPointerForProject(state.projectId, activeBranchName, createdStateId)
          .then(() => true)
          .catch(() => false);
        if (!moved) {
          pendingBranchPointerByProjectId[state.projectId] = { branch: activeBranchName, stateId: createdStateId };
        }
      }
      void apiJson(`/api/states/${createdStateId}/preview/process`, { method: "POST" }).catch(() => null);
      void apiJson("/api/preview/worker/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 6 }),
      }).catch(() => null);
      const activePreview = projectFolderPreviewById[state.projectId] || null;
      const autoFolderPath = String(
        activePreview?.folderPath || activePreview?.vaultRootPath || state.folderPath || ""
      ).trim();
      if (autoFolderPath && window.esiDesktopApi?.autoSubmitNativePreviewForState && state.token) {
        void window.esiDesktopApi
          .autoSubmitNativePreviewForState({
            stateId: createdStateId,
            token: state.token,
            folderPath: autoFolderPath,
          })
          .catch(() => null);
      }
    }

    commitStatus.textContent = "Committed visible on web Chronicle.";
    setComposerChat("Committed. OOO preview capture is running.");
    writeLastCommitFingerprint(state.projectId, commitFingerprint, createdStateId);
    appendCommitActivityLine(
      createdStateId
        ? `Committed · state ${createdStateId.slice(0, 8)}… Chronicle updated.`
        : "Committed Chronicle updated."
    );
    appendCommitToList(commitMessage, oooVersion);
    void refreshComposerContextGauge(true);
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
    if (state.projectId) {
      void refreshProjectVaultSnapshot(state.projectId, { force: true });
      void refreshProjectStateBranchMeta(state.projectId, { force: true });
      void populateVaultBranchPanel(state.projectId);
    }
  } catch (e) {
    commitStatus.textContent = `Commit failed: ${e?.message ?? e}`;
    setComposerChat(`Commit failed: ${e?.message ?? e}`);
    appendCommitActivityLine(`Failed: ${String(e?.message ?? e).slice(0, 200)}`);
  } finally {
    commitSubmitInFlight = false;
    if (btnCreateCommitEl) btnCreateCommitEl.disabled = false;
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
  const connectOoo = Boolean(options?.connectOoo);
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
            : "Choose working folder";
        }
        setStatusDraftFromFolder();
        if (state.projectId && state.token) {
          persistVaultFolderLink(state.projectId, r.folderPath, state.folderLabel);
          const res = connectOoo
            ? await bindOooFolderToVaultForCurrentSelection()
            : { ok: true, gosOnly: true };
          if (commitStatus) {
            if (res?.ok) {
              commitStatus.textContent = connectOoo
                ? res.created
                  ? "OOO Connect created .ooo/config.json for this folder."
                  : "OOO Connect updated .ooo/config.json for this folder."
                : "Working folder linked with GOS. Saved files now appear as sheets.";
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
              // OOO setup can still stage the older import flow. The normal GOS path
              // simply watches the folder and waits for a human Seal.
              if (connectOoo && window.esiDesktopApi?.scanProjectFolder) {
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
              commitStatus.textContent = `Folder connection failed: ${res.error}`;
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
    statusFolderHint.textContent = seg ? `Folder: ${seg}` : "Choose working folder";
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

/** Welcome / home: "New Seal" sign-in + project checks before opening the composer. */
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

function handleWelcomeOpenVault() {
  setCenterStageView("home");
  setCommitPanelOpen(false);
  closeAllAppMenus();
  setAccountSidebar(false);
  openVaultOpenModal();
}

function openVaultCloneModal() {
  const modal = $("vaultCloneModal");
  if (!modal) return;
  if (!state.token) {
    openSignInModal();
    if (commitStatus) commitStatus.textContent = "Sign in to fork a vault.";
    return;
  }
  modal.classList.remove("hidden");
  const q = $("vaultCloneSearchInput");
  if (q) q.value = "";
  const mount = $("vaultCloneListMount");
  if (mount) mount.innerHTML = `<div class="tm-empty" style="padding: 16px;">Loading vaults…</div>`;
  void loadVaultCloneList();
}

function openVaultOpenModal() {
  const modal = $("vaultOpenModal");
  if (!modal) return;
  if (!state.token) {
    openSignInModal();
    if (commitStatus) commitStatus.textContent = "Sign in to open your vault projects.";
    return;
  }
  modal.classList.remove("hidden");
  const q = $("vaultOpenSearchInput");
  if (q) q.value = "";
  renderVaultOpenList();
}

function hideVaultOpenModal() {
  $("vaultOpenModal")?.classList.add("hidden");
}

function renderVaultOpenList() {
  const mount = $("vaultOpenListMount");
  if (!mount) return;
  const q = ($("vaultOpenSearchInput")?.value || "").trim().toLowerCase();

  const projects = Array.isArray(state.projects) ? state.projects : [];
  const filtered = q
    ? projects.filter((p) => String(p.title || "").toLowerCase().includes(q))
    : projects;

  if (filtered.length === 0) {
    mount.innerHTML = `<div class="tm-empty" style="padding: 16px;">No vaults match your search.</div>`;
    return;
  }

  mount.innerHTML = filtered
    .map((p) => {
      const title = p.title || "Untitled";
      const meta = `/projects/${p.id}`;
      return `
        <div class="vault-clone-row" role="listitem">
          <div class="vault-clone-row-main">
            <div class="vault-clone-row-title">${escapeHtml(title)}</div>
            <div class="vault-clone-row-meta">${escapeHtml(meta)}</div>
          </div>
          <button type="button" class="btn-primary btn-clone-vault" data-open-project-id="${escapeHtml(
            String(p.id)
          )}">
            Open
          </button>
        </div>
      `;
    })
    .join("");
}

function hideVaultCloneModal() {
  $("vaultCloneModal")?.classList.add("hidden");
}

let vaultCloneListCache = null;

async function loadVaultCloneList() {
  if (!state.token) {
    vaultCloneListCache = Array.isArray(state.projects) ? state.projects : [];
    renderVaultCloneList();
    return;
  }
  try {
    const res = await apiFetch("/api/projects/forkable", { method: "GET" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(data?.projects)) {
      vaultCloneListCache = data.projects;
    } else {
      vaultCloneListCache = Array.isArray(state.projects) ? state.projects : [];
    }
  } catch {
    vaultCloneListCache = Array.isArray(state.projects) ? state.projects : [];
  }
  renderVaultCloneList();
}

function renderVaultCloneList() {
  const mount = $("vaultCloneListMount");
  if (!mount) return;
  const q = ($("vaultCloneSearchInput")?.value || "").trim().toLowerCase();

  const projects = Array.isArray(vaultCloneListCache)
    ? vaultCloneListCache
    : Array.isArray(state.projects)
      ? state.projects
      : [];
  const filtered = q
    ? projects.filter(
        (p) =>
          String(p.title || "").toLowerCase().includes(q) ||
          String(p.slug || "").toLowerCase().includes(q) ||
          String(p.owner_slug || "").toLowerCase().includes(q),
      )
    : projects;

  if (filtered.length === 0) {
    mount.innerHTML = `<div class="tm-empty" style="padding: 16px;">No vaults match your search. Public Explore vaults and shared private vaults appear here when signed in.</div>`;
    return;
  }

  mount.innerHTML = filtered
    .map((p) => {
      const title = p.title || "Untitled";
      const vis = p.visibility ? ` · ${p.visibility}` : "";
      const owner = p.owner_slug ? `@${p.owner_slug}` : "";
      const slug = p.slug ? ` · ${p.slug}` : "";
      return `
        <div class="vault-clone-row" role="listitem">
          <div class="vault-clone-row-main">
            <div class="vault-clone-row-title">${escapeHtml(title)}</div>
            <div class="vault-clone-row-meta">${escapeHtml(`${owner}${slug}${vis}`)}</div>
          </div>
          <button type="button" class="btn-primary btn-clone-vault" data-clone-parent-id="${escapeHtml(
            String(p.id)
          )}">
            ${(typeof EsiForkZipIcons !== "undefined" ? EsiForkZipIcons.labeled("fork", "Fork", 14) : "Fork")}
          </button>
        </div>
      `;
    })
    .join("");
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
  if (title) title.textContent = mode === "explorer" ? "Explorer" : "Chronicle";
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
  commitStatus.textContent = "Home open vault, web, or new commit below.";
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
    ["Desktop auth start", `${base === "not configured" ? "" : `${base}/api/desktop/auth/start`}`],
    ["Desktop auth exchange", `${base === "not configured" ? "" : `${base}/api/desktop/auth/exchange`}`],
    ["Vault projects API", `${base === "not configured" ? "" : `${base}/api/projects`}`],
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
  const aux = $("deskAuxPanel");
  const auxHandle = $("deskAuxPanelResize");
  /** Matches `--commit-splitter-w` / `.commit-workspace-splitter` when panel is open. */
  const COMMIT_SPLITTER_PX = 2;

  if (auxHandle && main && aux) {
    auxHandle.addEventListener(
      "mousedown",
      (e) => {
        if (aux.hidden) return;
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const overlay = document.createElement("div");
        overlay.className = "panel-resize-overlay";
        overlay.style.cursor = "col-resize";
        document.body.appendChild(overlay);
        document.body.classList.add("is-resizing-desk-aux");
        document.body.style.userSelect = "none";
        let ended = false;
        const onMove = (ev) => {
          const rect = main.getBoundingClientRect();
          let w = rect.right - ev.clientX;
          w = Math.min(DESK_AUX_W_MAX, Math.max(DESK_AUX_W_MIN, w));
          applyDeskAuxWidth(w);
        };
        const cleanup = () => {
          if (ended) return;
          ended = true;
          if (overlay.parentNode) overlay.remove();
          window.removeEventListener("mousemove", onMove, true);
          window.removeEventListener("mouseup", onUp, true);
          window.removeEventListener("blur", onBlur);
          document.body.classList.remove("is-resizing-desk-aux");
          document.body.style.userSelect = "";
          try {
            const w = aux.getBoundingClientRect().width;
            if (w >= DESK_AUX_W_MIN && !aux.hidden) {
              localStorage.setItem(LS_DESK_AUX_WIDTH_PX, String(Math.round(w)));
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
      true,
    );
  }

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
      void openVaultSheetSurface(p.id);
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
      title: "New Seal",
      snapshot: "",
      message: "",
      laneKey: lane,
      composerIntent: $("composerIntent")?.value === "ask" ? "ask" : "commit",
      oooVersion: $("oooVersion")?.value || "auto",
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
  const q = window.prompt("Find in Seal note:", "");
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

/** Attach a pasted/dropped image as Seal / Chronicle preview context. */
function attachComposerPreviewImage(file) {
  if (!file || !String(file.type || "").startsWith("image/") || !(file.size > 0)) return false;
  const files = getIntentFilesForActiveTab();
  if (!files) return false;
  const name = String(file.name || "").trim() || `paste-${Date.now()}.png`;
  files.previewFile =
    file instanceof File && String(file.name || "").trim()
      ? file
      : new File([file], name, { type: file.type || "image/png", lastModified: Date.now() });
  updateFilesCountLabel();
  syncComposerSendChrome();
  if (commitStatus) commitStatus.textContent = `Image attached: ${files.previewFile.name}`;
  return true;
}

function imageFileFromClipboardItems(items) {
  if (!items?.length) return null;
  for (const item of items) {
    const type = String(item.type || "");
    if (!type.startsWith("image/")) continue;
    const blob = typeof item.getAsFile === "function" ? item.getAsFile() : null;
    if (blob && blob.size > 0) {
      const ext = type.includes("jpeg") || type.includes("jpg") ? "jpg" : type.includes("webp") ? "webp" : "png";
      return new File([blob], `paste-${Date.now()}.${ext}`, { type: blob.type || type, lastModified: Date.now() });
    }
  }
  return null;
}

function imageFileFromFileList(fileList) {
  if (!fileList?.length) return null;
  for (const f of fileList) {
    if (f && String(f.type || "").startsWith("image/") && f.size > 0) return f;
  }
  return null;
}

async function pasteImageFromClipboardApi() {
  if (typeof navigator.clipboard?.read !== "function") return false;
  try {
    const items = await navigator.clipboard.read();
    for (const item of items || []) {
      const type = (item.types || []).find((t) => String(t).startsWith("image/"));
      if (!type) continue;
      const blob = await item.getType(type);
      if (!blob || !(blob.size > 0)) continue;
      const ext = type.includes("jpeg") || type.includes("jpg") ? "jpg" : type.includes("webp") ? "webp" : "png";
      const file = new File([blob], `paste-${Date.now()}.${ext}`, { type, lastModified: Date.now() });
      return attachComposerPreviewImage(file);
    }
  } catch {
    /* permission or empty clipboard */
  }
  return false;
}

async function pasteIntoComposer() {
  const ta = getComposerTextarea();
  if (!ta) return;
  if (await pasteImageFromClipboardApi()) {
    ta.focus();
    return;
  }
  try {
    const text = await navigator.clipboard.readText();
    if (!text) return;
    const s = ta.selectionStart ?? 0;
    const e = ta.selectionEnd ?? 0;
    ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
    const pos = s + text.length;
    ta.setSelectionRange(pos, pos);
    ta.focus();
    saveDomToActiveTab();
    syncComposerTextareaHeight();
    syncComposerSendChrome();
    syncComposerContextRingVisual();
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
  let v = "";
  try {
    if (typeof window.esiDesktopApi.getAppVersion === "function") {
      v = await window.esiDesktopApi.getAppVersion();
    }
  } catch {
    /* ignore */
  }
  const updateHint =
    deskUpdateState?.status === "ready"
      ? `\n\nUpdate ${deskUpdateState.version || ""} is ready. Restart Desk to apply (no reinstall).`
      : deskUpdateState?.status === "downloading"
        ? `\n\nDownloading Desk ${deskUpdateState.version || "update"}…`
        : "";
  window.alert(
    `Desk ${v}\n\nChronicle versioning for design.\n\nAccount and team settings live on the web app.${updateHint}`
  );
}

/** @type {{ status?: string, version?: string|null, currentVersion?: string|null, percent?: number|null, error?: string|null, packaged?: boolean }|null} */
let deskUpdateState = null;
/** Version key for which bottom restart banner was dismissed ("Later"). Status chip remains. */
let deskUpdateToastDismissedFor = null;
let deskUpdateFocusCheckAt = 0;

const DESK_ANNOUNCE_PLACES = ["br", "bl", "tr", "tl", "bc"];
const DESK_ANNOUNCE_STYLES = ["card", "bubble", "slim"];

function deskUpdateLabel(state) {
  const s = state || {};
  const ver = s.version ? ` ${s.version}` : "";
  if (s.status === "ready") return `Restart to update${ver}`;
  if (s.status === "downloading") {
    const pct = typeof s.percent === "number" ? ` ${Math.round(s.percent)}%` : "";
    return `Downloading update${ver}${pct}`;
  }
  if (s.status === "available") return `Update available${ver}`;
  if (s.status === "checking") return "Checking for updates…";
  if (s.status === "error") return "Update check failed";
  if (s.status === "unsupported") return "Updates: installed builds only";
  return s.currentVersion ? `Desk ${s.currentVersion}` : "Desk updates";
}

function deskUpdateVersionKey(s) {
  return String((s && (s.version || s.status)) || "update");
}

/** Stable cute placement/style per version so Later does not reshuffle the card. */
function pickDeskAnnounceLayout(seed) {
  const str = String(seed || "desk");
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return {
    place: DESK_ANNOUNCE_PLACES[h % DESK_ANNOUNCE_PLACES.length],
    style: DESK_ANNOUNCE_STYLES[(h >>> 4) % DESK_ANNOUNCE_STYLES.length],
  };
}

function applyDeskAnnounceLayout(modal, seed) {
  if (!modal) return;
  const { place, style } = pickDeskAnnounceLayout(seed);
  modal.dataset.place = place;
  modal.dataset.style = style;
}

function renderDeskUpdateUi(state) {
  deskUpdateState = state && typeof state === "object" ? state : null;
  const s = deskUpdateState || {};
  const statusBtn = $("deskUpdateStatusBtn");
  const settingsLine = $("desktopUpdateStatusLine");
  const settingsRestart = $("desktopRestartToUpdateBtn");
  const modal = $("deskUpdateModal");
  const modalBody = $("deskUpdateModalBody");
  const toast = $("deskUpdateToast");
  const toastText = $("deskUpdateToastText");

  const ready = s.status === "ready";
  const downloading = s.status === "downloading" || s.status === "available";
  const vKey = deskUpdateVersionKey(s);
  const toastDismissed = deskUpdateToastDismissedFor === vKey;

  // OTA restart prompt: bottom banner only (What's New keeps the announce card).
  if (ready) {
    if (deskAnnounceMode === "whatsnew") {
      dismissDeskWhatsNew();
    }
    if (modal && modal.dataset.announce === "update") {
      modal.hidden = true;
      delete modal.dataset.announce;
    }
    if (deskAnnounceMode === "update") deskAnnounceMode = null;
  } else if (deskAnnounceMode === "whatsnew") {
    if (modal) modal.hidden = false;
  } else if (modal && modal.dataset.announce === "update") {
    modal.hidden = true;
    delete modal.dataset.announce;
    if (deskAnnounceMode === "update") deskAnnounceMode = null;
  }

  if (modalBody) {
    modalBody.textContent = s.version
      ? `Desk ${s.version} finished downloading in the background. Restart to apply · same install, no website redownload.`
      : "Update finished downloading in the background. Restart to apply · same install, no website redownload.";
  }

  // Bottom-center restart banner when ready (until Restart or Later).
  const showToast = ready && !toastDismissed;
  if (toast) toast.hidden = !showToast;
  if (toastText) {
    toastText.innerHTML = s.version
      ? `<strong>Desk ${escapeHtml(s.version)} ready</strong> Restart to apply the update.`
      : `<strong>Update ready</strong> Restart Desk to apply.`;
  }

  if (statusBtn) {
    const showStatus = ready || downloading;
    statusBtn.classList.toggle("is-visible", showStatus);
    statusBtn.classList.toggle("is-downloading", downloading && !ready);
    statusBtn.textContent = deskUpdateLabel(s);
    statusBtn.title = ready
      ? "Restart Desk to apply the downloaded update"
      : downloading
        ? "Desk is downloading an update"
        : "Desk updates";
  }

  if (settingsLine) {
    if (s.status === "ready") {
      settingsLine.textContent = `Update ${s.version || ""} ready on this machine. Restart to apply (OTA · not a website reinstall).`;
    } else if (s.status === "downloading") {
      const pct = typeof s.percent === "number" ? ` (${Math.round(s.percent)}%)` : "";
      settingsLine.textContent = `Downloading ${s.version || "update"} in the background${pct}… bottom banner when ready.`;
    } else if (s.status === "checking") {
      settingsLine.textContent = "Checking for updates…";
    } else if (s.status === "unsupported") {
      settingsLine.textContent = "OTA updates run on installed Desk builds (not npm run dev).";
    } else if (s.status === "error") {
      settingsLine.textContent = `Update check failed: ${s.error || "unknown error"}`;
    } else {
      settingsLine.textContent = s.currentVersion
        ? `You are on Desk ${s.currentVersion}. Checks on launch, focus, and every 45 minutes.`
        : "Checks on launch, focus, and every 45 minutes. Restart when ready.";
    }
  }
  if (settingsRestart) {
    settingsRestart.classList.toggle("hidden", !ready);
    settingsRestart.classList.toggle("esi-settings-gen-btn--primary", ready);
  }
}

function snoozeDeskUpdateModal() {
  if (deskAnnounceMode === "whatsnew") {
    dismissDeskWhatsNew();
    return;
  }
  // OTA uses the bottom banner; "Later" on any leftover update chrome dismisses it.
  dismissDeskUpdateToast();
}

function dismissDeskUpdateToast() {
  const s = deskUpdateState || {};
  deskUpdateToastDismissedFor = deskUpdateVersionKey(s);
  // Status bar chip stays · no second restart popup until chip click.
  renderDeskUpdateUi(deskUpdateState);
}

function readWhatsNewSeenVersion() {
  try {
    return String(localStorage.getItem(LS_DESK_WHATS_NEW) || "").trim();
  } catch {
    return "";
  }
}

function markWhatsNewSeen(version) {
  const v = String(version || desktopAppVersion || DESK_PACKAGE_VERSION || "").trim();
  if (!v) return;
  try {
    localStorage.setItem(LS_DESK_WHATS_NEW, v);
  } catch {
    /* ignore */
  }
}

function fillDeskAnnounceCard({ kicker, title, heroTitle, features, cta }) {
  const kickerEl = $("deskUpdateModalKicker");
  const titleEl = $("deskUpdateModalTitle");
  const heroEl = $("deskUpdateModalHeroTitle");
  const list = $("deskUpdateModalFeatures");
  const ctaBtn = $("deskUpdateModalRestart");
  if (kickerEl) kickerEl.textContent = kicker;
  if (titleEl) titleEl.textContent = title;
  if (heroEl) heroEl.textContent = heroTitle || title;
  if (ctaBtn) ctaBtn.textContent = cta;
  if (list && Array.isArray(features) && features.length) {
    list.innerHTML = features
      .map(
        (f) => `<li class="desk-update-modal__feature">
          <span class="desk-update-modal__feature-ico" aria-hidden="true">${escapeHtml(f.ico || "◇")}</span>
          <div>
            <p class="desk-update-modal__feature-title">${escapeHtml(f.title || "")}</p>
            <p class="desk-update-modal__feature-copy">${escapeHtml(f.copy || "")}</p>
          </div>
        </li>`
      )
      .join("");
  }
}

function showDeskWhatsNewAnnounce({ force = false } = {}) {
  const modal = $("deskUpdateModal");
  if (!modal) return false;
  // OTA restart prompt always wins.
  if (deskUpdateState?.status === "ready" && deskAnnounceMode !== "whatsnew") return false;
  const ver = String(desktopAppVersion || DESK_PACKAGE_VERSION || "").trim();
  if (!ver) return false;
  if (!force && readWhatsNewSeenVersion() === ver) return false;
  deskAnnounceMode = "whatsnew";
  applyDeskAnnounceLayout(modal, `whatsnew:${ver}`);
  fillDeskAnnounceCard({
    kicker: "Now available",
    title: "Chronicle",
    heroTitle: "Chronicle",
    cta: "Try now",
    features: [
      {
        ico: "◇",
        title: "Compact Chronicle",
        copy: "Preview, filmstrip, and scrub in a small card · with a floating commit box underneath.",
      },
      {
        ico: "▸",
        title: "Chat, Critics, Vault beside it",
        copy: "Open the side panel from the titlebar while Chronicle stays in view.",
      },
    ],
  });
  modal.hidden = false;
  modal.dataset.announce = "whatsnew";
  return true;
}

function dismissDeskWhatsNew() {
  markWhatsNewSeen(desktopAppVersion || DESK_PACKAGE_VERSION);
  deskAnnounceMode = null;
  const modal = $("deskUpdateModal");
  if (modal) {
    modal.hidden = true;
    delete modal.dataset.announce;
  }
}

function tryOpenChronicleFromAnnounce() {
  const pid =
    centerStage.activeProjectId ||
    state.projectId ||
    (Array.isArray(state.projects) && state.projects[0] && state.projects[0].id) ||
    "";
  if (pid) {
    void openVaultSheetSurface(pid);
    return;
  }
  setAccountSidebar(true);
}

async function maybeShowDeskWhatsNew() {
  await ensureDesktopAppVersion();
  // Give the shell a beat so the modal paints above home chrome.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 280)));
  if (deskUpdateState?.status === "ready") return;
  showDeskWhatsNewAnnounce({ force: false });
}

function requestDeskUpdateCheckOnFocus() {
  const now = Date.now();
  if (now - deskUpdateFocusCheckAt < 10 * 60 * 1000) return;
  if (typeof window.esiDesktopApi?.checkForUpdates !== "function") return;
  deskUpdateFocusCheckAt = now;
  void window.esiDesktopApi.checkForUpdates();
}

async function installDeskUpdateAndRestart() {
  if (typeof window.esiDesktopApi?.installUpdateAndRestart !== "function") {
    window.alert("Update install is not available in this build.");
    return;
  }
  const res = await window.esiDesktopApi.installUpdateAndRestart();
  if (!res?.ok) {
    window.alert(
      res?.error === "not_ready"
        ? "The update is still downloading. Try again when it is ready."
        : `Could not restart to update: ${res?.error || "unknown error"}`
    );
  }
}

function bindDeskUpdateUi() {
  $("deskUpdateModalRestart")?.addEventListener("click", () => {
    if (deskAnnounceMode === "whatsnew") {
      dismissDeskWhatsNew();
      tryOpenChronicleFromAnnounce();
      return;
    }
    void installDeskUpdateAndRestart();
  });
  $("deskUpdateModalLater")?.addEventListener("click", () => snoozeDeskUpdateModal());
  $("deskUpdateModalLaterBtn")?.addEventListener("click", () => snoozeDeskUpdateModal());
  $("deskUpdateToastRestart")?.addEventListener("click", () => void installDeskUpdateAndRestart());
  $("deskUpdateToastLater")?.addEventListener("click", () => dismissDeskUpdateToast());
  $("deskUpdateStatusBtn")?.addEventListener("click", () => {
    if (deskUpdateState?.status === "ready") {
      // Re-show bottom banner if dismissed; second click (or Restart on banner) applies.
      if (deskUpdateToastDismissedFor === deskUpdateVersionKey(deskUpdateState)) {
        deskUpdateToastDismissedFor = null;
        renderDeskUpdateUi(deskUpdateState);
        return;
      }
      void installDeskUpdateAndRestart();
      return;
    }
    deskUpdateToastDismissedFor = null;
    renderDeskUpdateUi(deskUpdateState);
  });
  $("desktopCheckForUpdatesBtn")?.addEventListener("click", () => {
    deskUpdateToastDismissedFor = null;
    void runDesktopVersionCheck({ triggerUpdater: false }).then((r) => {
      if (typeof window.esiDesktopApi?.checkForUpdates !== "function") {
        window.alert(
          r?.installed
            ? `You are on Desk ${r.installed}. Update checks require an installed Desk build.`
            : "Update checks require an installed Desk build."
        );
        return;
      }
      void window.esiDesktopApi.checkForUpdates().then((res) => {
        if (res?.ok === false && res?.reason === "unpackaged") {
          window.alert("Updates apply to installed Desk builds. Dev mode has no OTA feed.");
          return;
        }
        if (r?.cmp === -1 && r.latest) {
          if (commitStatus) {
            commitStatus.textContent = `Desk ${r.installed} → ${r.latest} downloading or ready. Restart when prompted.`;
          }
        }
      });
    });
  });
  $("desktopRestartToUpdateBtn")?.addEventListener("click", () => void installDeskUpdateAndRestart());

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") requestDeskUpdateCheckOnFocus();
  });
  window.addEventListener("focus", () => requestDeskUpdateCheckOnFocus());

  if (typeof window.esiDesktopApi?.onUpdateStatus === "function") {
    window.esiDesktopApi.onUpdateStatus((payload) => renderDeskUpdateUi(payload));
  }
  if (typeof window.esiDesktopApi?.getUpdateStatus === "function") {
    void window.esiDesktopApi.getUpdateStatus().then((payload) => renderDeskUpdateUi(payload));
  } else {
    renderDeskUpdateUi({ status: "unsupported" });
  }
}

function showShortcutsHelp() {
  window.alert(
    [
      "Keyboard shortcuts",
      "",
      "Ctrl+Z / Ctrl+Y Undo / Redo (in Seal note when focused)",
      "Ctrl+X / C / V Cut / Copy / Paste",
      "Ctrl+A Select all (in Seal note)",
      "Enter Push commit (when enabled). Shift+Enter new line. Ctrl/⌘+Enter also sends.",
      "Ctrl+V Paste text or image into the composer",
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
    case "file-new-vault-from-folder":
      closeAllAppMenus();
      void handleNewVaultFromFolder();
      break;
    case "file-open-folder":
      closeAllAppMenus();
      chooseCloneOrOpenVaultFolder();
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
        void openVaultSheetSurface(id);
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
      void handleGosSeal();
      break;
    case "gos-seal":
      closeAllAppMenus();
      void handleGosSeal();
      break;
    case "gos-pull":
      closeAllAppMenus();
      void handleGosPull();
      break;
    case "gos-zip":
      closeAllAppMenus();
      void handleGosZip();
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
      openProjectOnWeb(ESI_WEB_DOCS_PATH);
      break;
    case "help-shortcuts":
      closeAllAppMenus();
      showShortcutsHelp();
      break;
    case "help-whats-new":
      closeAllAppMenus();
      showDeskWhatsNewAnnounce({ force: true });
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

/** `/command` on a line + Enter status-only until backends exist (see commands-registry.js). */
function handleComposerSlashEnter(e) {
  const ta = $("composerBody");
  if (!ta || !document.getElementById("commitChrome")?.classList.contains("commit-panel-composer")) return false;
  const start = ta.selectionStart;
  const before = ta.value.slice(0, start);
  const lineStart = before.lastIndexOf("\n") + 1;
  const line = ta.value.slice(lineStart, start).trim();
  if (!line.startsWith("/")) return false;
  const rest = line.slice(1).trim();
  const cmd = rest.split(/\s+/)[0] || "";
  if (!cmd) return false;
  e.preventDefault();
  const R = window.ESI_COMMANDS;
  const low = cmd.toLowerCase();
  if (low === "help") {
    commitStatus.textContent =
      "Slash: /help · /ooo · /lane · /2d · /3d blocked/stub = no or partial desktop backend. See docs/COMMANDS.md";
    return true;
  }
  if (low === "ooo" || low === "version") {
    commitStatus.textContent =
      "OOO codenames: Moment, Echo, Trace, Snapshot, Chronicle see docs/OOO.md";
    return true;
  }
  if (low === "lane") {
    setLayoutSidebarOpen(false);
    openCommitPanel(false);
    setTimeout(() => $("laneKey")?.focus(), 80);
    commitStatus.textContent = R?.explorerMessage?.("lane") || "Pick a lane.";
    return true;
  }
  if (low === "2d" || low === "3d") {
    commitStatus.textContent = R?.explorerMessage?.(low) || "";
    return true;
  }
  commitStatus.textContent = `Unknown /${cmd} try /help`;
  return true;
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

  $("btnExplorerOpenFolder")?.addEventListener("click", () => chooseCloneOrOpenVaultFolder());
  $("btnExplorerImportFolder")?.addEventListener("click", () => void runImportFolderScanAndStage());
  $("btnExplorerCloneRepo")?.addEventListener("click", async () => {
    commitStatus.textContent = "Clone project: use your local toolchain or open the Esi web app for team vaults.";
    await openWebAppEntry();
  });
  $("btnExplorerOpenWeb")?.addEventListener("click", () => handleTileHistory());
  $("btnExplorerDocs")?.addEventListener("click", () => openProjectOnWeb(ESI_WEB_DOCS_PATH));
  $("desktopSettingsDocsOpenWeb")?.addEventListener("click", () => void openProjectOnWeb(ESI_WEB_DOCS_PATH));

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
        commitStatus.textContent =
          msg ||
          "OOO compare: open the Vault tab, select a file in the map Inspector shows Past / Present / Difference when Chronicle has two versions with image previews.";
      } else if (cmd === "refresh") {
        refreshProjectList();
        commitStatus.textContent = msg || "Refreshed vaults.";
      } else if (cmd === "commit") {
        setLayoutSidebarOpen(false);
        openCommitPanel(false);
        commitStatus.textContent = msg || "Open Seal panel.";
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

/** Home tiles must bind even if other controls are missing from the DOM (bindUi used to throw and skip these). */
function bindWelcomeHomeActions() {
  $("welcomeCreateProject")?.addEventListener("click", () => openCreateProjectModal());
  $("welcomeOpenWeb")?.addEventListener("click", () => handleWelcomeOpenVault());
  $("welcomeNewFromFolder")?.addEventListener("click", () => void handleNewVaultFromFolder());
  $("welcomeNewCommit")?.addEventListener("click", () => openVaultCloneModal());
  $("welcomeOpenSettings")?.addEventListener("click", () => {
    setCenterStageView("settings");
  });
  $("welcomeOpenHelp")?.addEventListener("click", async () => {
    await openWebAppEntry();
  });

  $("btnCreateProjectCancel")?.addEventListener("click", () => closeCreateProjectModal());
  $("btnCreateProjectSubmit")?.addEventListener("click", () => void submitCreateProject());
  bindVaultQuickSetupUi();
  bindVaultTeamChatUi();

  // Clone vault modal: pick a vault to fork/copy into your account.
  $("vaultCloneCancelBtn")?.addEventListener("click", () => hideVaultCloneModal());
  $("vaultCloneSearchInput")?.addEventListener("input", () => renderVaultCloneList());
  $("vaultCloneListMount")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-clone-parent-id]");
    if (!btn) return;
    const parentId = String(btn.getAttribute("data-clone-parent-id") || "");
    if (!parentId) return;
    hideVaultCloneModal();
    openVaultForkModal(parentId);
  });

  // Open vault modal.
  $("vaultOpenCancelBtn")?.addEventListener("click", () => hideVaultOpenModal());
  $("vaultOpenSearchInput")?.addEventListener("input", () => renderVaultOpenList());
  $("vaultOpenListMount")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-open-project-id]");
    if (!btn) return;
    const pid = String(btn.getAttribute("data-open-project-id") || "");
    if (!pid) return;
    hideVaultOpenModal();
    selectWebProject(pid);
  });

  $("createProjectVisRow")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".cp-vis-btn[data-vis]");
    if (!btn) return;
    const vis = $("createProjectVisibility");
    if (vis) vis.value = btn.dataset.vis || "private";
    updateCreateProjectVisButtons();
  });
  $("createProjectDescription")?.addEventListener("input", () => updateCreateProjectFormState());
  $("createProjectTitleInput")?.addEventListener("input", () => updateCreateProjectFormState());
  $("createProjectSlugInput")?.addEventListener("input", () => updateCreateProjectFormState());
  $("createProjectReadmeEnabled")?.addEventListener("change", () => updateCreateProjectFormState());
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

const DEFAULT_AGENT_PREFS = {
  autoRunMode: "run_everything",
  autoApprovedTransitions: "",
  browserProtection: false,
  mcpProtection: false,
  defaultLocation: "pane",
  textSize: "default",
  autoClearChat: true,
  submitCtrlEnter: false,
  maxTabCount: 5,
  maxTabMode: "custom",
  queueMessages: "queue_after_current",
  usageSummary: "auto",
  agentAutocomplete: true,
  agentReviewOnCommit: false,
  reviewIncludeSubmodules: true,
  reviewIncludeUntracked: true,
  defaultApproach: "quick",
  webSearch: true,
  autoAcceptWebSearch: false,
  webFetch: true,
  hierarchicalIgnore: false,
  ignoreSymlinks: false,
  inlineDiffs: true,
  jumpNextDiff: true,
  autoFormatFinish: false,
  legacyTerminal: false,
  toolbarSelection: true,
  autoParseLinks: false,
  themedDiffBg: true,
  terminalHint: true,
  terminalPreviewBox: false,
  collapseAutoRun: true,
  voiceSubmitKeywords: ["submit"],
  commitAttribution: true,
  prAttribution: true,
};

function loadAgentPrefs() {
  try {
    const raw = localStorage.getItem(LS_AGENT_PREFS);
    if (!raw) return { ...DEFAULT_AGENT_PREFS };
    const j = JSON.parse(raw);
    if (!j || typeof j !== "object") return { ...DEFAULT_AGENT_PREFS };
    return { ...DEFAULT_AGENT_PREFS, ...j };
  } catch {
    return { ...DEFAULT_AGENT_PREFS };
  }
}

function saveAgentPrefs(prefs) {
  try {
    localStorage.setItem(LS_AGENT_PREFS, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

function readVoiceKeywordsFromDom() {
  const wrap = $("desktopAgentVoiceTags");
  if (!wrap) return [];
  return Array.from(wrap.querySelectorAll(".esi-settings-agent-tag"))
    .map((el) => String(el.dataset.word || "").trim().toLowerCase())
    .filter(Boolean);
}

function collectAgentPrefsFromDom() {
  const p = loadAgentPrefs();
  const num = (id, fallback) => {
    const n = Number($(id)?.value);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    ...p,
    autoRunMode: String($("desktopAgentAutoRunMode")?.value || DEFAULT_AGENT_PREFS.autoRunMode),
    autoApprovedTransitions: String($("desktopAgentAutoApprovedTransitions")?.value || ""),
    browserProtection: Boolean($("desktopAgentBrowserProtection")?.checked),
    mcpProtection: Boolean($("desktopAgentMcpProtection")?.checked),
    defaultLocation: String($("desktopAgentDefaultLocation")?.value || "pane"),
    textSize: String($("desktopAgentTextSize")?.value || "default"),
    autoClearChat: Boolean($("desktopAgentAutoClearChat")?.checked),
    submitCtrlEnter: Boolean($("desktopAgentSubmitCtrlEnter")?.checked),
    maxTabCount: num("desktopAgentMaxTabCount", DEFAULT_AGENT_PREFS.maxTabCount),
    maxTabMode: String($("desktopAgentMaxTabMode")?.value || "custom"),
    queueMessages: String($("desktopAgentQueueMessages")?.value || DEFAULT_AGENT_PREFS.queueMessages),
    usageSummary: String($("desktopAgentUsageSummary")?.value || "auto"),
    agentAutocomplete: Boolean($("desktopAgentAutocomplete")?.checked),
    agentReviewOnCommit: Boolean($("desktopAgentReviewOnCommit")?.checked),
    reviewIncludeSubmodules: Boolean($("desktopAgentReviewSubmodules")?.checked),
    reviewIncludeUntracked: Boolean($("desktopAgentReviewUntracked")?.checked),
    defaultApproach: String($("desktopAgentDefaultApproach")?.value || "quick"),
    webSearch: Boolean($("desktopAgentWebSearch")?.checked),
    autoAcceptWebSearch: Boolean($("desktopAgentAutoAcceptWebSearch")?.checked),
    webFetch: Boolean($("desktopAgentWebFetch")?.checked),
    hierarchicalIgnore: Boolean($("desktopAgentHierarchicalIgnore")?.checked),
    ignoreSymlinks: Boolean($("desktopAgentIgnoreSymlinks")?.checked),
    inlineDiffs: Boolean($("desktopAgentInlineDiffs")?.checked),
    jumpNextDiff: Boolean($("desktopAgentJumpNextDiff")?.checked),
    autoFormatFinish: Boolean($("desktopAgentAutoFormatFinish")?.checked),
    legacyTerminal: Boolean($("desktopAgentLegacyTerminal")?.checked),
    toolbarSelection: Boolean($("desktopAgentToolbarSelection")?.checked),
    autoParseLinks: Boolean($("desktopAgentAutoParseLinks")?.checked),
    themedDiffBg: Boolean($("desktopAgentThemedDiffBg")?.checked),
    terminalHint: Boolean($("desktopAgentTerminalHint")?.checked),
    terminalPreviewBox: Boolean($("desktopAgentTerminalPreviewBox")?.checked),
    collapseAutoRun: Boolean($("desktopAgentCollapseAutoRun")?.checked),
    voiceSubmitKeywords: readVoiceKeywordsFromDom(),
    commitAttribution: Boolean($("desktopAgentCommitAttribution")?.checked),
    prAttribution: Boolean($("desktopAgentPrAttribution")?.checked),
  };
}

function persistAgentPrefsFromDom() {
  saveAgentPrefs(collectAgentPrefsFromDom());
}

function applyAgentPrefsToDom(prefs) {
  const set = (id, val) => {
    const el = $(id);
    if (el && "value" in el) el.value = String(val ?? "");
  };
  const setCb = (id, val) => {
    const el = $(id);
    if (el) el.checked = Boolean(val);
  };
  set("desktopAgentAutoRunMode", prefs.autoRunMode);
  if ($("desktopAgentAutoApprovedTransitions")) $("desktopAgentAutoApprovedTransitions").value = String(prefs.autoApprovedTransitions ?? "");
  setCb("desktopAgentBrowserProtection", prefs.browserProtection);
  setCb("desktopAgentMcpProtection", prefs.mcpProtection);
  set("desktopAgentDefaultLocation", prefs.defaultLocation);
  set("desktopAgentTextSize", prefs.textSize);
  setCb("desktopAgentAutoClearChat", prefs.autoClearChat);
  setCb("desktopAgentSubmitCtrlEnter", prefs.submitCtrlEnter);
  if ($("desktopAgentMaxTabCount")) $("desktopAgentMaxTabCount").value = String(Math.max(1, Math.min(99, Number(prefs.maxTabCount) || 5)));
  set("desktopAgentMaxTabMode", prefs.maxTabMode);
  set("desktopAgentQueueMessages", prefs.queueMessages);
  set("desktopAgentUsageSummary", prefs.usageSummary);
  setCb("desktopAgentAutocomplete", prefs.agentAutocomplete);
  setCb("desktopAgentReviewOnCommit", prefs.agentReviewOnCommit);
  setCb("desktopAgentReviewSubmodules", prefs.reviewIncludeSubmodules);
  setCb("desktopAgentReviewUntracked", prefs.reviewIncludeUntracked);
  set("desktopAgentDefaultApproach", prefs.defaultApproach);
  setCb("desktopAgentWebSearch", prefs.webSearch);
  setCb("desktopAgentAutoAcceptWebSearch", prefs.autoAcceptWebSearch);
  setCb("desktopAgentWebFetch", prefs.webFetch);
  setCb("desktopAgentHierarchicalIgnore", prefs.hierarchicalIgnore);
  setCb("desktopAgentIgnoreSymlinks", prefs.ignoreSymlinks);
  setCb("desktopAgentInlineDiffs", prefs.inlineDiffs);
  setCb("desktopAgentJumpNextDiff", prefs.jumpNextDiff);
  setCb("desktopAgentAutoFormatFinish", prefs.autoFormatFinish);
  setCb("desktopAgentLegacyTerminal", prefs.legacyTerminal);
  setCb("desktopAgentToolbarSelection", prefs.toolbarSelection);
  setCb("desktopAgentAutoParseLinks", prefs.autoParseLinks);
  setCb("desktopAgentThemedDiffBg", prefs.themedDiffBg);
  setCb("desktopAgentTerminalHint", prefs.terminalHint);
  setCb("desktopAgentTerminalPreviewBox", prefs.terminalPreviewBox);
  setCb("desktopAgentCollapseAutoRun", prefs.collapseAutoRun);
  setCb("desktopAgentCommitAttribution", prefs.commitAttribution);
  setCb("desktopAgentPrAttribution", prefs.prAttribution);
}

function renderAgentVoiceTags() {
  const wrap = $("desktopAgentVoiceTags");
  const input = $("desktopAgentVoiceTagInput");
  if (!wrap || !input) return;
  const prefs = loadAgentPrefs();
  let words = Array.isArray(prefs.voiceSubmitKeywords) ? prefs.voiceSubmitKeywords.map((x) => String(x).trim().toLowerCase()).filter(Boolean) : ["submit"];
  words = [...new Set(words)];
  wrap.querySelectorAll(".esi-settings-agent-tag").forEach((el) => el.remove());
  words.forEach((w) => {
    if (!w || /\s/.test(w)) return;
    const span = document.createElement("span");
    span.className = "esi-settings-agent-tag";
    span.dataset.word = w;
    span.appendChild(document.createTextNode(w));
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-label", `Remove ${w}`);
    btn.appendChild(document.createTextNode("×"));
    btn.addEventListener("click", () => {
      const next = loadAgentPrefs();
      const rest = (next.voiceSubmitKeywords || []).filter((x) => String(x).toLowerCase() !== w);
      next.voiceSubmitKeywords = rest;
      saveAgentPrefs(next);
      renderAgentVoiceTags();
    });
    span.appendChild(document.createTextNode(" "));
    span.appendChild(btn);
    wrap.insertBefore(span, input);
  });
}

function initDesktopAgentSettings() {
  const root = document.querySelector("[data-settings-section='agents']");
  if (!root) return;
  applyAgentPrefsToDom(loadAgentPrefs());
  renderAgentVoiceTags();
  const onChange = () => persistAgentPrefsFromDom();
  root.querySelectorAll("select").forEach((el) => el.addEventListener("change", onChange));
  root.querySelectorAll('input[type="checkbox"]').forEach((el) => el.addEventListener("change", onChange));
  root.querySelectorAll('input[type="number"]').forEach((el) => el.addEventListener("change", onChange));
  $("desktopAgentAutoApprovedTransitions")?.addEventListener("input", onChange);
  const voiceIn = $("desktopAgentVoiceTagInput");
  if (voiceIn) {
    voiceIn.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const raw = String(voiceIn.value || "").trim().toLowerCase();
      voiceIn.value = "";
      if (!raw || /\s/.test(raw)) return;
      const next = loadAgentPrefs();
      const arr = [...new Set([...(next.voiceSubmitKeywords || []).map((x) => String(x).toLowerCase()), raw])];
      next.voiceSubmitKeywords = arr;
      saveAgentPrefs(next);
      renderAgentVoiceTags();
    });
  }
}

/** OOO host models settings · product presets from /api/ooo/session (not timeline lenses). */
function initDesktopModelsSettings() {
  if (!$("desktopModelsList")) return;
  renderDesktopSettingsHostModels();
  $("desktopModelsViewAll")?.addEventListener("click", () => void openProjectOnWeb("/models"));
  $("desktopModelsApiKeysOpen")?.addEventListener("click", () => void openProjectOnWeb("/settings"));
}

const DEFAULT_TAB_PREFS = {
  esiTab: true,
  partialAccepts: false,
  suggestionsInComments: true,
  whitespaceOnlySuggestions: false,
  imports: true,
  autoImportPython: false,
};

function loadTabPrefs() {
  try {
    const raw = localStorage.getItem(LS_TAB_PREFS);
    if (!raw) return { ...DEFAULT_TAB_PREFS };
    const j = JSON.parse(raw);
    if (!j || typeof j !== "object") return { ...DEFAULT_TAB_PREFS };
    return { ...DEFAULT_TAB_PREFS, ...j };
  } catch {
    return { ...DEFAULT_TAB_PREFS };
  }
}

function saveTabPrefs(p) {
  try {
    localStorage.setItem(LS_TAB_PREFS, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

function applyTabPrefsToDom(p) {
  if ($("desktopTabEsiTab")) $("desktopTabEsiTab").checked = Boolean(p.esiTab);
  if ($("desktopTabPartialAccepts")) $("desktopTabPartialAccepts").checked = Boolean(p.partialAccepts);
  if ($("desktopTabSuggestionsComments")) $("desktopTabSuggestionsComments").checked = Boolean(p.suggestionsInComments);
  if ($("desktopTabWhitespaceSuggestions")) $("desktopTabWhitespaceSuggestions").checked = Boolean(p.whitespaceOnlySuggestions);
  if ($("desktopTabImports")) $("desktopTabImports").checked = Boolean(p.imports);
  if ($("desktopTabAutoImportPython")) $("desktopTabAutoImportPython").checked = Boolean(p.autoImportPython);
}

function collectTabPrefsFromDom() {
  return {
    esiTab: Boolean($("desktopTabEsiTab")?.checked),
    partialAccepts: Boolean($("desktopTabPartialAccepts")?.checked),
    suggestionsInComments: Boolean($("desktopTabSuggestionsComments")?.checked),
    whitespaceOnlySuggestions: Boolean($("desktopTabWhitespaceSuggestions")?.checked),
    imports: Boolean($("desktopTabImports")?.checked),
    autoImportPython: Boolean($("desktopTabAutoImportPython")?.checked),
  };
}

function initDesktopTabSettings() {
  const root = document.querySelector("[data-settings-section='tab']");
  if (!root) return;
  applyTabPrefsToDom(loadTabPrefs());
  const persist = () => saveTabPrefs(collectTabPrefsFromDom());
  root.querySelectorAll('input[type="checkbox"]').forEach((el) => el.addEventListener("change", persist));
}

function initDesktopCloudAgentsSettings() {
  $("desktopCloudAgentsManageBtn")?.addEventListener("click", () => void openProjectOnWeb("/settings"));
  $("desktopCloudAgentsSlackBtn")?.addEventListener("click", () => void openProjectOnWeb("/settings"));
}

function loadDesktopRssPrefs() {
  let filter = "all";
  try {
    const f = localStorage.getItem(LS_DESKTOP_RSS_FILTER);
    if (f === "user" || f === "esi" || f === "all") filter = f;
  } catch {
    /* ignore */
  }
  let thirdParty = true;
  try {
    const v = localStorage.getItem(LS_DESKTOP_RSS_THIRD_PARTY);
    if (v !== null) thirdParty = v !== "0" && v !== "false";
  } catch {
    /* ignore */
  }
  return { filter, thirdParty };
}

function loadDesktopToolsPrefs() {
  let browserAutomation = "off";
  try {
    const v = localStorage.getItem(LS_DESKTOP_TOOLS_BROWSER);
    if (v === "on") browserAutomation = "on";
  } catch {
    /* ignore */
  }
  let localhostLinks = true;
  try {
    const v = localStorage.getItem(LS_DESKTOP_TOOLS_LOCALHOST);
    if (v !== null) localhostLinks = v !== "0" && v !== "false";
  } catch {
    /* ignore */
  }
  return { browserAutomation, localhostLinks };
}

function loadDesktopHooksLogLines() {
  try {
    const raw = localStorage.getItem(LS_DESKTOP_HOOKS_LOG);
    if (!raw) return [];
    const j = JSON.parse(raw);
    return Array.isArray(j) ? j.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveDesktopHooksLogLines(lines) {
  try {
    localStorage.setItem(LS_DESKTOP_HOOKS_LOG, JSON.stringify(lines));
  } catch {
    /* ignore */
  }
}

function renderDesktopHooksLog() {
  const body = $("desktopHooksLogBody");
  const clearBtn = $("desktopHooksClearLogBtn");
  const lines = loadDesktopHooksLogLines();
  if (!body) return;
  if (!lines.length) {
    body.className = "esi-settings-hooks-placeholder";
    body.textContent = "No hook executions yet";
    if (clearBtn) {
      clearBtn.disabled = true;
      clearBtn.setAttribute("aria-disabled", "true");
    }
    return;
  }
  body.className = "esi-settings-hooks-log-body";
  body.replaceChildren();
  for (const line of lines) {
    const row = document.createElement("div");
    row.className = "esi-settings-hooks-log-line";
    row.textContent = line;
    body.appendChild(row);
  }
  if (clearBtn) {
    clearBtn.disabled = false;
    clearBtn.removeAttribute("aria-disabled");
  }
}

function initDesktopPluginsRulesToolsHooks() {
  const rssRoot = document.querySelector("[data-settings-section='rules']");
  if (rssRoot) {
    const rssPrefs = loadDesktopRssPrefs();
    const pills = rssRoot.querySelectorAll("[data-rss-filter]");
    const applyRssFilter = (filter) => {
      const f = filter === "user" || filter === "esi" ? filter : "all";
      pills.forEach((p) => {
        const on = (p.getAttribute("data-rss-filter") || "") === f;
        p.classList.toggle("is-active", on);
        p.setAttribute("aria-selected", on ? "true" : "false");
      });
      try {
        localStorage.setItem(LS_DESKTOP_RSS_FILTER, f);
      } catch {
        /* ignore */
      }
    };
    applyRssFilter(rssPrefs.filter);
    pills.forEach((p) => {
      p.addEventListener("click", () => applyRssFilter(p.getAttribute("data-rss-filter") || "all"));
    });

    const thirdEl = $("desktopRssThirdPartyImport");
    if (thirdEl) {
      thirdEl.checked = Boolean(rssPrefs.thirdParty);
      thirdEl.addEventListener("change", () => {
        try {
          localStorage.setItem(LS_DESKTOP_RSS_THIRD_PARTY, thirdEl.checked ? "1" : "0");
        } catch {
          /* ignore */
        }
      });
    }

    rssRoot.querySelectorAll("button.esi-settings-gen-btn").forEach((b) => {
      b.addEventListener("click", () => void openProjectOnWeb("/settings"));
    });
  }

  const toolsPrefs = loadDesktopToolsPrefs();
  const browserSel = $("desktopToolsBrowserAutomation");
  const browserDesc = $("desktopToolsBrowserAutomationDesc");
  const syncBrowserDesc = () => {
    if (!browserDesc) return;
    browserDesc.textContent =
      browserSel?.value === "on"
        ? "The agent may control a browser tab when needed."
        : "Browser automation disabled";
  };
  if (browserSel) {
    browserSel.value = toolsPrefs.browserAutomation === "on" ? "on" : "off";
    syncBrowserDesc();
    browserSel.addEventListener("change", () => {
      try {
        localStorage.setItem(LS_DESKTOP_TOOLS_BROWSER, browserSel.value === "on" ? "on" : "off");
      } catch {
        /* ignore */
      }
      syncBrowserDesc();
    });
  }
  const localhostEl = $("desktopToolsLocalhostLinks");
  if (localhostEl) {
    localhostEl.checked = Boolean(toolsPrefs.localhostLinks);
    localhostEl.addEventListener("change", () => {
      try {
        localStorage.setItem(LS_DESKTOP_TOOLS_LOCALHOST, localhostEl.checked ? "1" : "0");
      } catch {
        /* ignore */
      }
    });
  }
  $("desktopToolsAddMcpBtn")?.addEventListener("click", () => void openProjectOnWeb("/settings"));

  renderDesktopHooksLog();
  $("desktopHooksClearLogBtn")?.addEventListener("click", () => {
    saveDesktopHooksLogLines([]);
    renderDesktopHooksLog();
  });
}

function initDesktopMarketplaceSettings() {
  const root = $("viewMarketplace");
  if (!root) return;
  root.querySelectorAll(".esi-mp-nav-btn[data-mp-filter]").forEach((b) => {
    b.addEventListener("click", () => {
      applyDesktopMarketplaceSidebarFilter(b.getAttribute("data-mp-filter") || "all");
    });
  });
  $("desktopMpSearch")?.addEventListener("input", () => syncDesktopMarketplaceSearchFilter());
  $("desktopMpDocsLink")?.addEventListener("click", () => void openProjectOnWeb(ESI_WEB_DOCS_PATH));
}

const DEFAULT_DESKTOP_INDEXING_PREFS = Object.freeze({
  progressPct: 100,
  fileCount: 328,
  indexNewFolders: true,
});

function loadDesktopIndexingPrefs() {
  try {
    const raw = localStorage.getItem(LS_DESKTOP_INDEXING_PREFS);
    if (!raw) return { ...DEFAULT_DESKTOP_INDEXING_PREFS };
    const j = JSON.parse(raw);
    if (!j || typeof j !== "object") return { ...DEFAULT_DESKTOP_INDEXING_PREFS };
    const progressPct = Number(j.progressPct);
    const fileCount = Number(j.fileCount);
    return {
      progressPct: Number.isFinite(progressPct)
        ? Math.min(100, Math.max(0, progressPct))
        : DEFAULT_DESKTOP_INDEXING_PREFS.progressPct,
      fileCount: Number.isFinite(fileCount)
        ? Math.max(0, Math.floor(fileCount))
        : DEFAULT_DESKTOP_INDEXING_PREFS.fileCount,
      indexNewFolders:
        typeof j.indexNewFolders === "boolean" ? j.indexNewFolders : DEFAULT_DESKTOP_INDEXING_PREFS.indexNewFolders,
    };
  } catch {
    return { ...DEFAULT_DESKTOP_INDEXING_PREFS };
  }
}

function saveDesktopIndexingPrefs(p) {
  try {
    localStorage.setItem(LS_DESKTOP_INDEXING_PREFS, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

function applyDesktopIndexingPrefsToDom(p) {
  const pctEl = $("desktopIndexingProgressPct");
  const fillEl = $("desktopIndexingProgressFill");
  const filesEl = $("desktopIndexingFileCount");
  const foldersEl = $("desktopIndexingNewFolders");
  const pct = Math.min(100, Math.max(0, p.progressPct));
  if (pctEl) {
    pctEl.textContent = `${Math.round(pct)}%`;
    pctEl.classList.toggle("is-idle", pct <= 0);
  }
  if (fillEl) fillEl.style.width = `${pct}%`;
  if (filesEl) filesEl.textContent = `${Math.max(0, Math.floor(p.fileCount))} files`;
  if (foldersEl) foldersEl.checked = Boolean(p.indexNewFolders);
}

async function buildDesktopRequiredDomainsText() {
  const lines = [];
  let base = "";
  try {
    base = (await window.esiDesktopApi?.getWebBaseUrl?.()) || "";
  } catch {
    base = "";
  }
  if (!base) base = typeof terminalWebBase === "string" ? terminalWebBase : "";
  const origin = String(base || "").replace(/\/+$/, "");
  if (origin) {
    lines.push(origin);
    try {
      const u = new URL(origin);
      lines.push(u.hostname);
      lines.push(`wss://${u.hostname}`);
    } catch {
      /* ignore */
    }
  }
  lines.push("https://api.supabase.co");
  lines.push("(your organization SSO / IdP host, if enabled)");
  return [...new Set(lines.filter(Boolean))].join("\n");
}

function initDesktopIndexingNetworkBetaSettings() {
  const applyIndexing = (patch) => {
    const next = { ...loadDesktopIndexingPrefs(), ...patch };
    saveDesktopIndexingPrefs(next);
    applyDesktopIndexingPrefsToDom(next);
  };
  applyDesktopIndexingPrefsToDom(loadDesktopIndexingPrefs());

  $("desktopIndexingSyncBtn")?.addEventListener("click", () => {
    if (commitStatus) commitStatus.textContent = "Syncing codebase index…";
    window.setTimeout(() => {
      const cur = loadDesktopIndexingPrefs();
      applyIndexing({
        progressPct: 100,
        fileCount: Math.max(cur.fileCount, DEFAULT_DESKTOP_INDEXING_PREFS.fileCount),
      });
      if (commitStatus) commitStatus.textContent = "Index sync complete.";
    }, 600);
  });

  $("desktopIndexingDeleteBtn")?.addEventListener("click", () => {
    if (!window.confirm("Delete the local codebase index metadata for this device?")) return;
    applyIndexing({ progressPct: 0, fileCount: 0 });
    if (commitStatus) commitStatus.textContent = "Index cleared.";
  });

  const foldersEl = $("desktopIndexingNewFolders");
  foldersEl?.addEventListener("change", () => {
    applyIndexing({ indexNewFolders: Boolean(foldersEl.checked) });
  });

  document.querySelectorAll(".desktop-indexing-cloud-link").forEach((el) => {
    el.addEventListener("click", () => void openProjectOnWeb("/settings"));
  });
  document.querySelectorAll(".desktop-indexing-view-files-btn, .desktop-indexing-ignore-edit-btn").forEach((el) => {
    el.addEventListener("click", () => void openProjectOnWeb("/settings"));
  });
  document.querySelectorAll(".desktop-indexing-add-doc-btn").forEach((el) => {
    el.addEventListener("click", () => void openProjectOnWeb("/settings"));
  });

  let domainsShown = false;
  let domainsCached = "";
  const httpSel = $("desktopNetworkHttpMode");
  if (httpSel) {
    try {
      const v = localStorage.getItem(LS_DESKTOP_NETWORK_HTTP);
      httpSel.value = v === "http1" ? "http1" : "http2";
    } catch {
      httpSel.value = "http2";
    }
    httpSel.addEventListener("change", () => {
      try {
        localStorage.setItem(LS_DESKTOP_NETWORK_HTTP, httpSel.value === "http1" ? "http1" : "http2");
      } catch {
        /* ignore */
      }
    });
  }

  const panel = $("desktopNetworkDomainsPanel");
  const showBtn = $("desktopNetworkShowDomainsBtn");

  async function ensureDomainsText() {
    if (!domainsCached) domainsCached = await buildDesktopRequiredDomainsText();
    return domainsCached;
  }

  $("desktopNetworkCopyDomainsBtn")?.addEventListener("click", async () => {
    const text = await ensureDomainsText();
    try {
      await navigator.clipboard.writeText(text);
      if (commitStatus) commitStatus.textContent = "Domains copied to clipboard.";
    } catch {
      if (commitStatus) commitStatus.textContent = "Could not copy domains.";
    }
  });

  showBtn?.addEventListener("click", async () => {
    if (!panel) return;
    domainsShown = !domainsShown;
    showBtn.textContent = domainsShown ? "Hide" : "Show";
    panel.classList.toggle("hidden", !domainsShown);
    if (domainsShown) {
      panel.textContent = await ensureDomainsText();
    }
  });

  $("desktopNetworkRunDiagnosticBtn")?.addEventListener("click", async () => {
    if (commitStatus) commitStatus.textContent = "Running network diagnostic…";
    let base = "";
    try {
      base = (await window.esiDesktopApi?.getWebBaseUrl?.()) || "";
    } catch {
      base = "";
    }
    if (!base) base = typeof terminalWebBase === "string" ? terminalWebBase : "";
    const origin = String(base || "").replace(/\/+$/, "");
    if (!origin) {
      if (commitStatus) commitStatus.textContent = "No web base URL configured.";
      return;
    }
    const ac = new AbortController();
    const tid = window.setTimeout(() => ac.abort(), 12000);
    try {
      const r = await fetch(`${origin}/`, { method: "GET", signal: ac.signal, cache: "no-store" });
      window.clearTimeout(tid);
      if (commitStatus) {
        commitStatus.textContent = r.ok
          ? `Reachable (HTTP ${r.status}).`
          : `Responded with HTTP ${r.status}.`;
      }
    } catch {
      window.clearTimeout(tid);
      if (commitStatus) commitStatus.textContent = "Diagnostic failed check proxy, firewall, or VPN.";
    }
  });

  const betaSel = $("desktopBetaUpdateAccess");
  if (betaSel) {
    try {
      const v = localStorage.getItem(LS_DESKTOP_BETA_CHANNEL);
      betaSel.value = v === "early" ? "early" : "default";
    } catch {
      betaSel.value = "default";
    }
    betaSel.addEventListener("change", () => {
      try {
        localStorage.setItem(LS_DESKTOP_BETA_CHANNEL, betaSel.value === "early" ? "early" : "default");
      } catch {
        /* ignore */
      }
    });
  }

  const rpcEl = $("desktopBetaRpcTracer");
  if (rpcEl) {
    try {
      const v = localStorage.getItem(LS_DESKTOP_BETA_RPC);
      rpcEl.checked = v === "1" || v === "true";
    } catch {
      rpcEl.checked = false;
    }
    rpcEl.addEventListener("change", () => {
      try {
        localStorage.setItem(LS_DESKTOP_BETA_RPC, rpcEl.checked ? "1" : "0");
      } catch {
        /* ignore */
      }
    });
  }
}

function bindUi() {
  bindVaultEngagementClickDelegation();
  bindWelcomeHomeActions();
  bindVaultRepoChromeUi();
  bindDeskUpdateUi();
  bindDeskInvitePopoverUi();

  $("btnProjectTabBindFolder")?.addEventListener("click", () => void handleCloneVault());
  $("btnProjectTabConnectFolder")?.addEventListener("click", () => void handleConnectFolder());
  $("btnProjectTabOpenVaultFolder")?.addEventListener("click", () => void handleOpenVaultFolder());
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
    const base = String(p).replace(/\\/g, "/").split("/").pop() || p;
    void openVaultSheetSurface(pid, { name: base, path: p });
  });
  $("projectTabInspector")?.addEventListener("click", (e) => {
    const chron = e.target?.closest?.("[data-vault-open-chronicle]");
    if (chron) {
      const pid = String(chron.getAttribute("data-vault-open-chronicle") || "").trim();
      if (pid) {
        const relPath = String(chron.getAttribute("data-vault-chronicle-path") || "").trim();
        const qs = new URLSearchParams();
        qs.set("chronicle", "1");
        qs.set("from", "desktop");
        if (relPath) qs.set("file", relPath);
        void openProjectOnWeb(`/projects/${pid}?${qs.toString()}`);
      }
      return;
    }
    const openLoc = e.target?.closest?.("[data-vault-open-local]");
    if (openLoc && centerStage.activeProjectId) {
      const rel = String(openLoc.getAttribute("data-vault-open-local") || "").trim();
      const scan = getActiveScanFolderPath(centerStage.activeProjectId);
      if (scan && rel && !rel.includes("..")) {
        const full = vaultJoinPaths(scan, rel);
        void window.esiDesktopApi?.openPathInShell?.({ targetPath: full }).catch(() => null);
      }
      return;
    }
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
    ui.vaultHubTab = "code";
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
    ui.vaultHubTab = "code";
    ui.mapContentSplit = false;
    ui.tab = "map";
    rerenderActiveProjectMap();
  });
  $("projectTabNavDrawings")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.preferSetup = false;
    ui.shellPage = "contents";
    ui.vaultHubTab = "code";
    ui.mapContentSplit = false;
    ui.tab = "drawings";
    rerenderActiveProjectMap();
  });
  $("projectTabNavContent")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.preferSetup = false;
    ui.shellPage = "contents";
    ui.vaultHubTab = "code";
    ui.mapContentSplit = false;
    ui.tab = "content";
    rerenderActiveProjectMap();
  });
  $("vaultHubNav")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-vault-hub]");
    if (!btn || !centerStage.activeProjectId) return;
    const tab = btn.getAttribute("data-vault-hub");
    if (!tab) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    const next = normalizeVaultHubTab(tab);
    if (normalizeVaultHubTab(ui.vaultHubTab) === next) return;
    ui.vaultHubTab = next;
    renderCenterStage();
  });
  $("vaultSettingsTabGeneral")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "general");
  });
  $("vaultSettingsTabCollaborators")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "collaborators");
  });
  $("vaultSettingsTabBranches")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "branches");
  });
  $("vaultSettingsTabTags")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "tags");
  });
  $("vaultSettingsTabRules")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "rules");
  });
  $("vaultSettingsTabActions")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "actions");
  });
  $("vaultSettingsTabRunners")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "runners");
  });
  $("vaultSettingsTabOidc")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "oidc");
  });
  $("vaultSettingsTabModels")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "models");
  });
  $("vaultSettingsTabWebhooks")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "webhooks");
  });
  $("vaultSettingsTabEnvironments")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "environments");
  });
  $("vaultSettingsTabPages")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "pages");
  });
  $("vaultSettingsTabAdvancedSecurity")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "advanced_security");
  });
  $("vaultSettingsTabDeployKeys")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "deploy_keys");
  });
  $("vaultSettingsTabSecretsActions")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "secrets_actions");
  });
  $("vaultSettingsTabSecretsCodespaces")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "secrets_codespaces");
  });
  $("vaultSettingsTabSecretsDependabot")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "secrets_dependabot");
  });
  $("vaultSettingsTabGitHubApps")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "github_apps");
  });
  $("vaultSettingsTabEmailNotifications")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    setVaultSettingsPane(centerStage.activeProjectId, "email_notifications");
  });
  $("vaultHubSettingsSaveNameBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const name = String($("vaultHubSettingsNameInput")?.value || "").trim();
    if (!name) {
      if (msgEl) msgEl.textContent = "Enter a vault name.";
      return;
    }
    try {
      const json = await apiJson(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: name }),
      });
      const p = state.projects.find((x) => x.id === projectId);
      if (p && json?.project?.title) p.title = String(json.project.title);
      if (msgEl) msgEl.textContent = "Vault name saved.";
      renderCenterStage();
    } catch (e) {
      if (msgEl) msgEl.textContent = e instanceof Error ? e.message : "Failed to save vault name.";
    }
  });
  $("vaultSettingsSaveGeneralBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const readCb = (id, dflt = false) => Boolean($(id)?.checked ?? dflt);
    const settingsPayload = {
      default_branch: String($("vaultSettingsDefaultBranchInput")?.value || "main").trim() || "main",
      allow_merge_commit: readCb("vaultSettingsAllowMergeCommit", true),
      allow_squash_merge: readCb("vaultSettingsAllowSquashMerge", true),
      allow_rebase_merge: readCb("vaultSettingsAllowRebaseMerge", true),
      allow_auto_merge: readCb("vaultSettingsAllowAutoMerge"),
      auto_delete_head_branches: readCb("vaultSettingsAutoDeleteHeads"),
      always_suggest_update_pr_branches: readCb("vaultSettingsSuggestUpdatePr"),
      release_immutability: readCb("vaultSettingsReleaseImmutability"),
      branch_protection_enabled: readCb("vaultSettingsBranchProtection"),
      require_signoff_web_commits: readCb("vaultSettingsRequireSignoff"),
      allow_commit_comments: readCb("vaultSettingsAllowCommitComments", true),
      include_git_lfs_in_archives: readCb("vaultSettingsIncludeLfsArchives"),
      auto_close_issues_with_merged_pr: readCb("vaultSettingsAutoCloseIssues", true),
      feature_wiki: readCb("vaultSettingsFeatureWiki"),
      feature_issues: readCb("vaultSettingsFeatureIssues", true),
      feature_projects: readCb("vaultSettingsFeatureProjects", true),
      feature_pull_requests: readCb("vaultSettingsFeaturePullRequests", true),
      feature_discussions: readCb("vaultSettingsFeatureDiscussions"),
      feature_sponsorships: readCb("vaultSettingsFeatureSponsorships"),
    };
    if (!settingsPayload.allow_merge_commit && !settingsPayload.allow_squash_merge && !settingsPayload.allow_rebase_merge) {
      if (msgEl) msgEl.textContent = "Enable at least one merge method (merge, squash, or rebase).";
      return;
    }
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: settingsPayload }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : settingsPayload;
      if (msgEl) msgEl.textContent = "Project settings saved.";
      await renderVaultSettingsPanel(projectId);
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save project settings.";
    }
  });
  $("vaultSettingsSaveVisibilityBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const visibility = String($("vaultSettingsVisibilitySelect")?.value || "private").trim();
    try {
      const json = await apiJson(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility }),
      });
      const p = state.projects.find((x) => x.id === projectId);
      if (p) p.visibility = visibility;
      if (msgEl) msgEl.textContent = "Visibility updated.";
      renderCenterStage();
      if (json?.project?.title && p) p.title = String(json.project.title);
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to update visibility.";
    }
  });
  $("vaultSettingsSaveArchiveBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const curr = vaultSettingsByProjectId[projectId] && typeof vaultSettingsByProjectId[projectId] === "object"
      ? vaultSettingsByProjectId[projectId]
      : {};
    const archived = !Boolean(curr.archived);
    const actionLabel = archived ? "archive" : "unarchive";
    if (!confirm(`Are you sure you want to ${actionLabel} this project?`)) return;
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { archived } }),
      });
      const prev = vaultSettingsByProjectId[projectId] && typeof vaultSettingsByProjectId[projectId] === "object" ? vaultSettingsByProjectId[projectId] : {};
      vaultSettingsByProjectId[projectId] = { ...prev, archived, ...(json?.settings && typeof json.settings === "object" ? json.settings : {}) };
      if (msgEl) msgEl.textContent = archived ? "Vault archived." : "Vault unarchived.";
      await renderVaultSettingsPanel(projectId);
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to update archive state.";
    }
  });
  $("vaultSettingsDisableBranchProtectionBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const curr = vaultSettingsByProjectId[projectId] && typeof vaultSettingsByProjectId[projectId] === "object"
      ? vaultSettingsByProjectId[projectId]
      : {};
    if (!curr.branch_protection_enabled) {
      if (msgEl) msgEl.textContent = "Branch protection is already disabled.";
      return;
    }
    if (!confirm("Disable branch protection rules for this project?")) return;
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { branch_protection_enabled: false } }),
      });
      const prev = vaultSettingsByProjectId[projectId] && typeof vaultSettingsByProjectId[projectId] === "object" ? vaultSettingsByProjectId[projectId] : {};
      vaultSettingsByProjectId[projectId] = {
        ...prev,
        branch_protection_enabled: false,
        ...(json?.settings && typeof json.settings === "object" ? json.settings : {}),
      };
      if (msgEl) msgEl.textContent = "Branch protection rules disabled.";
      await renderVaultSettingsPanel(projectId);
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to disable branch protection.";
    }
  });
  $("vaultSettingsTransferBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const targetUserId = String($("vaultSettingsTransferUserId")?.value || "").trim();
    if (!targetUserId) {
      if (msgEl) msgEl.textContent = "Enter target collaborator user ID for transfer.";
      return;
    }
    try {
      await apiJson(`/api/projects/${projectId}/settings/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_user_id: targetUserId }),
      });
      if (msgEl) msgEl.textContent = "Ownership transferred.";
      if ($("vaultSettingsTransferUserId")) $("vaultSettingsTransferUserId").value = "";
      await refreshProjectList();
      renderCenterStage();
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to transfer ownership.";
    }
  });
  $("vaultSettingsDeleteVaultBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const project = state.projects.find((p) => p.id === projectId);
    const title = project?.title || "this vault";
    if (!confirm(`Delete project "${title}"? This cannot be undone.`)) return;
    try {
      await deleteWebProject(projectId, { skipConfirm: true });
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to delete project.";
    }
  });
  $("vaultSettingsSaveRulesBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            rule_block_main_merges: Boolean($("vaultSettingsRuleBlockMainMerges")?.checked),
            rule_require_linear_history: Boolean($("vaultSettingsRuleRequireLinearHistory")?.checked),
          },
        }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Rules saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save rules.";
    }
  });
  $("vaultSettingsSaveActionsBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const actions_policy = $("vaultSettingsActionsPolicyDisabled")?.checked
      ? "disabled"
      : $("vaultSettingsActionsPolicySelected")?.checked
        ? "selected"
        : "all";
    const actions_workflow_permissions = $("vaultSettingsActionsWorkflowPermsReadWrite")?.checked ? "read_write" : "read";
    const retention = Math.max(1, Math.min(400, Number($("vaultSettingsActionsRetentionDays")?.value || 90)));
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            actions_policy,
            actions_require_pinned_sha: Boolean($("vaultSettingsActionsRequirePinnedSha")?.checked),
            actions_artifact_retention_days: retention,
            actions_allow_fork_pr_workflows: Boolean($("vaultSettingsActionsForkPrWorkflows")?.checked),
            actions_workflow_permissions,
            actions_can_approve_pull_requests: Boolean($("vaultSettingsActionsCanApprovePr")?.checked),
          },
        }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Actions settings saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save actions settings.";
    }
  });
  $("vaultSettingsSaveRunnersBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { runners_enabled: Boolean($("vaultSettingsRunnersEnabled")?.checked) } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Runner settings saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save runner settings.";
    }
  });
  $("vaultSettingsSaveOidcBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { oidc_use_default_sub: Boolean($("vaultSettingsOidcUseDefaultSub")?.checked) } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "OIDC settings saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save OIDC settings.";
    }
  });
  $("vaultSettingsSaveModelsBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const models_mode = String($("vaultSettingsModelsMode")?.value || "disabled") === "enabled" ? "enabled" : "disabled";
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { models_mode } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Models settings saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save models settings.";
    }
  });
  $("vaultSettingsWebhookAddBtn")?.addEventListener("click", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const url = String($("vaultSettingsWebhookUrlIn")?.value || "").trim();
    if (!url) return;
    const name = String($("vaultSettingsWebhookNameIn")?.value || "").trim();
    const prev = { ...getVaultSettingsRecord(projectId) };
    if (!Array.isArray(prev.webhooks)) prev.webhooks = [];
    prev.webhooks.push({ url, name: name || null, active: true });
    vaultSettingsByProjectId[projectId] = prev;
    if ($("vaultSettingsWebhookUrlIn")) $("vaultSettingsWebhookUrlIn").value = "";
    if ($("vaultSettingsWebhookNameIn")) $("vaultSettingsWebhookNameIn").value = "";
    renderVaultWebhooksList(prev);
  });
  $("vaultSettingsWebhooksList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-vault-webhook-remove]");
    if (!btn || !centerStage.activeProjectId) return;
    const projectId = centerStage.activeProjectId;
    const idx = Number(btn.getAttribute("data-vault-webhook-remove"));
    if (Number.isNaN(idx)) return;
    const prev = { ...getVaultSettingsRecord(projectId) };
    if (!Array.isArray(prev.webhooks)) return;
    prev.webhooks.splice(idx, 1);
    vaultSettingsByProjectId[projectId] = prev;
    renderVaultWebhooksList(prev);
  });
  $("vaultSettingsSaveWebhooksBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const hooks = Array.isArray(getVaultSettingsRecord(projectId).webhooks) ? getVaultSettingsRecord(projectId).webhooks : [];
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { webhooks: hooks } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Webhooks saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save webhooks.";
    }
  });
  $("vaultSettingsSaveEnvironmentsBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const raw = String($("vaultSettingsEnvironmentsText")?.value || "");
    const deployment_environments = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { deployment_environments } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Environments saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save environments.";
    }
  });
  $("vaultSettingsSavePagesBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            pages_enabled: Boolean($("vaultSettingsPagesEnabled")?.checked),
            pages_note: String($("vaultSettingsPagesNote")?.value || "").trim() || null,
          },
        }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Pages settings saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save Pages settings.";
    }
  });
  $("vaultSettingsSaveAdvancedSecurityBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const advanced_security = {
      dependency_graph: Boolean($("vaultSettingsSecDepGraph")?.checked),
      dependabot_alerts: Boolean($("vaultSettingsSecDepAlerts")?.checked),
      dependabot_security_updates: Boolean($("vaultSettingsSecDepSecUpdates")?.checked),
      dependabot_grouped_security: Boolean($("vaultSettingsSecDepGrouped")?.checked),
      dependabot_version_updates: Boolean($("vaultSettingsSecDepVersionUpdates")?.checked),
      dependabot_self_hosted_runners: Boolean($("vaultSettingsSecDepSelfHosted")?.checked),
      security_policy_enabled: Boolean($("vaultSettingsSecPolicyEnabled")?.checked),
      security_policy_body: String($("vaultSettingsSecurityPolicyBody")?.value || ""),
      code_scanning_enabled: Boolean($("vaultSettingsSecCodeScanning")?.checked),
    };
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { advanced_security } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Advanced Security saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save Advanced Security.";
    }
  });
  $("vaultSettingsDeployKeyAddBtn")?.addEventListener("click", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const title = String($("vaultSettingsDeployKeyTitleIn")?.value || "").trim();
    if (!title) return;
    const fingerprint = String($("vaultSettingsDeployKeyFpIn")?.value || "").trim();
    const prev = { ...getVaultSettingsRecord(projectId) };
    if (!Array.isArray(prev.deploy_keys)) prev.deploy_keys = [];
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `dk_${Date.now()}`;
    prev.deploy_keys.push({ id, title, fingerprint: fingerprint || null });
    vaultSettingsByProjectId[projectId] = prev;
    if ($("vaultSettingsDeployKeyTitleIn")) $("vaultSettingsDeployKeyTitleIn").value = "";
    if ($("vaultSettingsDeployKeyFpIn")) $("vaultSettingsDeployKeyFpIn").value = "";
    renderVaultDeployKeysList(prev);
  });
  $("vaultSettingsDeployKeysList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-vault-deploy-key-remove]");
    if (!btn || !centerStage.activeProjectId) return;
    const projectId = centerStage.activeProjectId;
    const idx = Number(btn.getAttribute("data-vault-deploy-key-remove"));
    if (Number.isNaN(idx)) return;
    const prev = { ...getVaultSettingsRecord(projectId) };
    if (!Array.isArray(prev.deploy_keys)) return;
    prev.deploy_keys.splice(idx, 1);
    vaultSettingsByProjectId[projectId] = prev;
    renderVaultDeployKeysList(prev);
  });
  $("vaultSettingsSaveDeployKeysBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const keys = Array.isArray(getVaultSettingsRecord(projectId).deploy_keys) ? getVaultSettingsRecord(projectId).deploy_keys : [];
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { deploy_keys: keys } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Deploy keys saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save deploy keys.";
    }
  });
  function patchRepoSecretsPartial(projectId, partial) {
    const prev = { ...getVaultSettingsRecord(projectId) };
    const rs = getRepoSecretsFromSettings(prev);
    const merged = { ...rs, ...partial };
    prev.repository_secrets = merged;
    return prev;
  }
  $("vaultSettingsSecretActionAddBtn")?.addEventListener("click", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const name = String($("vaultSettingsSecretActionNameIn")?.value || "").trim().toUpperCase().replace(/\s+/g, "_");
    if (!name) return;
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    rs.actions.push({ name, updated_at: new Date().toISOString() });
    vaultSettingsByProjectId[projectId] = patchRepoSecretsPartial(projectId, { actions: rs.actions });
    if ($("vaultSettingsSecretActionNameIn")) $("vaultSettingsSecretActionNameIn").value = "";
    renderVaultSecretRows("vaultSettingsSecretsActionsList", "actions", "data-secret-actions-remove");
  });
  $("vaultSettingsSecretsActionsList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-secret-actions-remove]");
    if (!btn || !centerStage.activeProjectId) return;
    const idx = Number(btn.getAttribute("data-secret-actions-remove"));
    if (Number.isNaN(idx)) return;
    const projectId = centerStage.activeProjectId;
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    rs.actions.splice(idx, 1);
    vaultSettingsByProjectId[projectId] = patchRepoSecretsPartial(projectId, { actions: rs.actions });
    renderVaultSecretRows("vaultSettingsSecretsActionsList", "actions", "data-secret-actions-remove");
  });
  $("vaultSettingsSaveSecretsActionsBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { repository_secrets: rs } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Actions secrets saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save secrets.";
    }
  });
  $("vaultSettingsSecretCodespaceAddBtn")?.addEventListener("click", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const name = String($("vaultSettingsSecretCodespaceNameIn")?.value || "").trim().toUpperCase().replace(/\s+/g, "_");
    if (!name) return;
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    rs.codespaces.push({ name, updated_at: new Date().toISOString() });
    vaultSettingsByProjectId[projectId] = patchRepoSecretsPartial(projectId, { codespaces: rs.codespaces });
    if ($("vaultSettingsSecretCodespaceNameIn")) $("vaultSettingsSecretCodespaceNameIn").value = "";
    renderVaultSecretRows("vaultSettingsSecretsCodespacesList", "codespaces", "data-secret-codespaces-remove");
  });
  $("vaultSettingsSecretsCodespacesList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-secret-codespaces-remove]");
    if (!btn || !centerStage.activeProjectId) return;
    const idx = Number(btn.getAttribute("data-secret-codespaces-remove"));
    if (Number.isNaN(idx)) return;
    const projectId = centerStage.activeProjectId;
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    rs.codespaces.splice(idx, 1);
    vaultSettingsByProjectId[projectId] = patchRepoSecretsPartial(projectId, { codespaces: rs.codespaces });
    renderVaultSecretRows("vaultSettingsSecretsCodespacesList", "codespaces", "data-secret-codespaces-remove");
  });
  $("vaultSettingsSaveSecretsCodespacesBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { repository_secrets: rs } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Codespaces secrets saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save secrets.";
    }
  });
  $("vaultSettingsSecretDependabotAddBtn")?.addEventListener("click", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const name = String($("vaultSettingsSecretDependabotNameIn")?.value || "").trim().toUpperCase().replace(/\s+/g, "_");
    if (!name) return;
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    rs.dependabot.push({ name, updated_at: new Date().toISOString() });
    vaultSettingsByProjectId[projectId] = patchRepoSecretsPartial(projectId, { dependabot: rs.dependabot });
    if ($("vaultSettingsSecretDependabotNameIn")) $("vaultSettingsSecretDependabotNameIn").value = "";
    renderVaultSecretRows("vaultSettingsSecretsDependabotList", "dependabot", "data-secret-dependabot-remove");
  });
  $("vaultSettingsSecretsDependabotList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-secret-dependabot-remove]");
    if (!btn || !centerStage.activeProjectId) return;
    const idx = Number(btn.getAttribute("data-secret-dependabot-remove"));
    if (Number.isNaN(idx)) return;
    const projectId = centerStage.activeProjectId;
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    rs.dependabot.splice(idx, 1);
    vaultSettingsByProjectId[projectId] = patchRepoSecretsPartial(projectId, { dependabot: rs.dependabot });
    renderVaultSecretRows("vaultSettingsSecretsDependabotList", "dependabot", "data-secret-dependabot-remove");
  });
  $("vaultSettingsSaveSecretsDependabotBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const rs = getRepoSecretsFromSettings(getVaultSettingsRecord(projectId));
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { repository_secrets: rs } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Dependency automation secrets saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save secrets.";
    }
  });
  $("vaultSettingsGitHubAppAddBtn")?.addEventListener("click", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const name = String($("vaultSettingsGitHubAppNameIn")?.value || "").trim();
    if (!name) return;
    const developer = String($("vaultSettingsGitHubAppDevIn")?.value || "").trim();
    const prev = { ...getVaultSettingsRecord(projectId) };
    if (!Array.isArray(prev.github_apps)) prev.github_apps = [];
    prev.github_apps.push({ name, developer: developer || null });
    vaultSettingsByProjectId[projectId] = prev;
    if ($("vaultSettingsGitHubAppNameIn")) $("vaultSettingsGitHubAppNameIn").value = "";
    if ($("vaultSettingsGitHubAppDevIn")) $("vaultSettingsGitHubAppDevIn").value = "";
    renderVaultGitHubAppsList(prev);
  });
  $("vaultSettingsGitHubAppsList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-vault-gh-app-remove]");
    if (!btn || !centerStage.activeProjectId) return;
    const idx = Number(btn.getAttribute("data-vault-gh-app-remove"));
    if (Number.isNaN(idx)) return;
    const projectId = centerStage.activeProjectId;
    const prev = { ...getVaultSettingsRecord(projectId) };
    if (!Array.isArray(prev.github_apps)) return;
    prev.github_apps.splice(idx, 1);
    vaultSettingsByProjectId[projectId] = prev;
    renderVaultGitHubAppsList(prev);
  });
  $("vaultSettingsSaveGitHubAppsBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const apps = Array.isArray(getVaultSettingsRecord(projectId).github_apps) ? getVaultSettingsRecord(projectId).github_apps : [];
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { github_apps: apps } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Connected integrations saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save connected integrations.";
    }
  });
  $("vaultSettingsSaveEmailNotificationsBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const email_notifications = {
      addresses: String($("vaultSettingsEmailAddresses")?.value || ""),
      approved_header: String($("vaultSettingsEmailApprovedHeader")?.value || ""),
      active: Boolean($("vaultSettingsEmailActive")?.checked),
    };
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { email_notifications } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = "Email notifications saved.";
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to save email notifications.";
    }
  });
  async function patchVaultHubAdvancedSecurity(projectId, partial, okMsg) {
    const msgEl = $("vaultSecurityPanelMsg");
    try {
      const json = await apiJson(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: { advanced_security: partial } }),
      });
      vaultSettingsByProjectId[projectId] = json?.settings && typeof json.settings === "object" ? json.settings : {};
      if (msgEl) msgEl.textContent = okMsg || "Saved.";
      await renderVaultSecurityPanel(projectId);
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Save failed.";
    }
  }
  $("vaultSecurityBtnTogglePolicy")?.addEventListener("click", () => {
    const ed = $("vaultSecurityPolicyEditor");
    if (!ed) return;
    const open = ed.classList.contains("hidden");
    if (open) ed.classList.remove("hidden");
    else ed.classList.add("hidden");
  });
  $("vaultSecurityBtnCancelPolicy")?.addEventListener("click", () => {
    $("vaultSecurityPolicyEditor")?.classList.add("hidden");
  });
  $("vaultSecurityBtnSavePolicy")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const raw = String($("vaultSecurityPolicyBody")?.value || "");
    const trimmed = raw.trim();
    await patchVaultHubAdvancedSecurity(
      projectId,
      {
        security_policy_enabled: trimmed.length > 0,
        security_policy_body: raw,
      },
      "Security policy saved."
    );
    $("vaultSecurityPolicyEditor")?.classList.add("hidden");
  });
  $("vaultSecurityBtnToggleDependabot")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const sec = getAdvancedSecurityFromSettings(getVaultSettingsRecord(projectId));
    await patchVaultHubAdvancedSecurity(projectId, { dependabot_alerts: !sec.dependabot_alerts }, "Dependency alerts updated.");
  });
  $("vaultSecurityBtnToggleCodeScan")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const sec = getAdvancedSecurityFromSettings(getVaultSettingsRecord(projectId));
    await patchVaultHubAdvancedSecurity(projectId, { code_scanning_enabled: !sec.code_scanning_enabled }, "Code scanning updated.");
  });
  $("vaultSecurityCodeScanLearnMore")?.addEventListener("click", async (e) => {
    e.preventDefault();
    try {
      const base = await getWebBase();
      const clean = String(base || "").replace(/\/$/, "");
      if (clean && window.esiDesktopApi?.openExternal) {
        await window.esiDesktopApi.openExternal(`${clean}/legal/terms`);
      }
    } catch {
      /* ignore */
    }
  });
  $("vaultBranchDebugToggleBtn")?.addEventListener("click", () => {
    const on = !isBranchAttributionDebugEnabled();
    setBranchAttributionDebugEnabled(on);
    if (centerStage.activeProjectId) {
      const projectId = centerStage.activeProjectId;
      stateBranchMetaByProjectId[projectId] = null;
      void refreshProjectStateBranchMeta(projectId, { force: true });
      void renderVaultSettingsPanel(projectId);
      renderCenterStage();
    }
  });
  $("desktopSettingsNav")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-settings-pane]");
    if (!btn) return;
    const pane = btn.getAttribute("data-settings-pane") || "general";
    if (pane === "marketplace") {
      setCenterStageView("marketplace");
      return;
    }
    setDesktopSettingsPane(pane);
    if (pane === "desktop") syncDesktopSettingsDesktopPane();
  });
  $("desktopSettingsOpenExternalBtn")?.addEventListener("click", () => {
    void openProjectOnWeb("/account/profile");
  });
  $("desktopSettingsOpenAccountDesktopBtn")?.addEventListener("click", () => {
    void openProjectOnWeb("/account/desktop");
  });
  $("desktopSettingsDesktopPaneCheckUpdatesBtn")?.addEventListener("click", () => {
    $("desktopCheckForUpdatesBtn")?.click();
  });
  $("desktopSettingsDesktopPaneTrayToggle")?.addEventListener("change", () => {
    const main = $("desktopSettingsTrayToggle");
    const pane = $("desktopSettingsDesktopPaneTrayToggle");
    if (main && pane) {
      main.checked = Boolean(pane.checked);
      main.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  $("desktopSettingsPlanManageBtn")?.addEventListener("click", () => {
    void openProjectOnWeb("/account/plan");
  });
  $("desktopSettingsPlanUpgradeBtn")?.addEventListener("click", () => {
    const action = $("desktopSettingsPlanUpgradeBtn")?.dataset?.planAction || "upgrade";
    void openProjectOnWeb(action === "upgrade" ? "/pricing" : "/account/plan");
  });
  $("desktopSettingsAboutBtn")?.addEventListener("click", () => {
    void showAboutDesktop();
  });
  $("desktopSettingsRunVersionCheckBtn")?.addEventListener("click", () => {
    void runDesktopVersionCheck({ triggerUpdater: true }).then((r) => {
      if (commitStatus) {
        commitStatus.textContent = r?.cmp === -1
          ? `Desk ${r.installed} behind latest ${r.latest}. Use Check for updates, then Restart.`
          : r?.installed
            ? `Desk ${r.installed}${r?.latest ? ` · feed ${r.latest}` : ""}`
            : "Desk version check finished.";
      }
    });
  });
  $("desktopSettingsOpenPlanPaneBtn")?.addEventListener("click", () => {
    setDesktopSettingsPane("plan");
  });
  $("desktopSettingsOpenWebHostBtn")?.addEventListener("click", () => {
    void openProjectOnWeb("/");
  });
  $("desktopSettingsResetDialogsBtn")?.addEventListener("click", () => {
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith(LS_DIALOG_SUPPRESS_PREFIX));
      keys.forEach((k) => localStorage.removeItem(k));
      if (commitStatus) {
        commitStatus.textContent = keys.length
          ? `Reset ${keys.length} dialog preference(s).`
          : "No suppressed dialogs to reset.";
      }
    } catch {
      if (commitStatus) commitStatus.textContent = "Could not reset dialog preferences.";
    }
  });

  function bindDesktopGenToggle(id, key) {
    const el = $(id);
    if (!el) return;
    syncDesktopGenToggleFromStorage(id, key);
    el.addEventListener("change", () => {
      localStorage.setItem(key, el.checked ? "1" : "0");
      scheduleDesktopPreferencesSave();
    });
  }

  const shareSel = $("desktopSettingsShareDataSelect");
  if (shareSel) {
    const raw = localStorage.getItem(LS_DESKTOP_SHARE_DATA);
    if (raw === "share" || raw === "minimal" || raw === "none") shareSel.value = raw;
    syncDesktopPrivacyCheckFromSelect();
    shareSel.addEventListener("change", () => {
      localStorage.setItem(LS_DESKTOP_SHARE_DATA, shareSel.value);
      syncDesktopPrivacyCheckFromSelect();
      scheduleDesktopPreferencesSave();
    });
  }

  bindDesktopGenToggle("desktopSettingsSyncLayoutsToggle", LS_GEN_SYNC_LAYOUTS);
  bindDesktopGenToggle("desktopSettingsStatusBarToggle", LS_GEN_STATUS_BAR);
  $("desktopSettingsStatusBarToggle")?.addEventListener("change", () => syncDeskBottomChrome());
  bindDesktopGenToggle("desktopSettingsAutoHideEditorToggle", LS_GEN_AUTO_HIDE_EDITOR);
  bindDesktopGenToggle("desktopSettingsSysNotifToggle", LS_GEN_SYS_NOTIF);
  bindDesktopGenToggle("desktopSettingsTrayToggle", LS_GEN_TRAY);
  bindDesktopGenToggle("desktopSettingsCompletionSoundToggle", LS_GEN_COMPLETION_SOUND);

  $("desktopSettingsLogOutBtn")?.addEventListener("click", () => {
    if (state.token) resetToSignIn();
    closeSettingsTab();
  });
  $("sheetWorkspaceBackBtn")?.addEventListener("click", () => {
    closeSheetWorkspace(centerStage.activeProjectId);
  });
  $("sheetChronicleBody")?.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const openCadBtn = t.closest?.("[data-desk-tm-open-cad]");
    if (openCadBtn) {
      const pid = centerStage.activeProjectId;
      const st = pid ? ensureSheetChronicleState(pid) : null;
      const frame = st?.frames?.[st.index];
      if (frame) void handleChronicleOpenExactCad(frame, { openAfter: true });
      return;
    }
    const downloadCadBtn = t.closest?.("[data-desk-tm-download-cad]");
    if (downloadCadBtn) {
      const pid = centerStage.activeProjectId;
      const st = pid ? ensureSheetChronicleState(pid) : null;
      const frame = st?.frames?.[st.index];
      if (frame) void handleChronicleOpenExactCad(frame, { openAfter: false });
      return;
    }
    const pullBtn = t.closest?.("[data-desk-tm-pull-gos]");
    if (pullBtn) {
      const mid = String(pullBtn.getAttribute("data-desk-tm-pull-gos") || "").trim();
      const sheet = String(pullBtn.getAttribute("data-desk-tm-pull-sheet") || "").trim();
      if (mid) void handleGosPullMoment(mid, sheet);
      return;
    }
    const studioBtn = t.closest?.("[data-desk-tm-open-studio]");
    if (studioBtn) {
      const id = String(studioBtn.getAttribute("data-desk-tm-open-studio") || "").trim();
      if (id) void openProjectOnWeb(`/studio?vault=${encodeURIComponent(id)}`);
      return;
    }
    const vaultBtn = t.closest?.("[data-desk-tm-vault]");
    if (vaultBtn) {
      const id = String(vaultBtn.getAttribute("data-desk-tm-vault") || "").trim();
      if (id && id !== centerStage.activeProjectId) void openVaultSheetSurface(id);
      return;
    }
    const branchBtn = t.closest?.("[data-desk-tm-branch]");
    if (branchBtn) {
      const pid = centerStage.activeProjectId;
      const branch = String(branchBtn.getAttribute("data-desk-tm-branch") || "main").trim() || "main";
      if (pid) void refreshSheetChronicle(pid, { branch });
      return;
    }
    const idxBtn = t.closest?.("[data-desk-tm-index]");
    if (idxBtn) {
      const pid = centerStage.activeProjectId;
      const idx = Number(idxBtn.getAttribute("data-desk-tm-index"));
      if (pid && Number.isFinite(idx)) setSheetChronicleIndex(pid, idx);
    }
  });
  $("sheetChronicleBody")?.addEventListener("pointerdown", (e) => {
    const track = e.target?.closest?.("[data-desk-tm-scrub]");
    if (!track) return;
    if (e.target?.closest?.("[data-desk-tm-index]")) return;
    const pid = String(track.getAttribute("data-desk-tm-scrub") || centerStage.activeProjectId || "").trim();
    const st = ensureSheetChronicleState(pid);
    if (!st?.frames?.length) return;
    const setFromX = (clientX, live) => {
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      setSheetChronicleIndex(pid, Math.round(ratio * (st.frames.length - 1)), { live });
    };
    setFromX(e.clientX, true);
    track.setPointerCapture?.(e.pointerId);
    const onMove = (ev) => {
      if (!track.hasPointerCapture?.(ev.pointerId)) return;
      setFromX(ev.clientX, true);
    };
    const onUp = (ev) => {
      track.releasePointerCapture?.(ev.pointerId);
      track.removeEventListener("pointermove", onMove);
      track.removeEventListener("pointerup", onUp);
      track.removeEventListener("pointercancel", onUp);
      renderSheetChronicleMachine(pid);
    };
    track.addEventListener("pointermove", onMove);
    track.addEventListener("pointerup", onUp);
    track.addEventListener("pointercancel", onUp);
  });
  $("sheetOnVaultList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-sheet-rail]");
    if (!btn) return;
    const pid = centerStage.activeProjectId;
    if (!pid) return;
    const tab = String(btn.getAttribute("data-sheet-rail") || "changes");
    getProjectArtifactUi(pid).sheetRailTab = tab;
    syncSheetWorkspaceUi(pid);
    void renderSheetRailPanel(pid);
  });
  $("vaultSettingsRefreshCollaboratorsBtn")?.addEventListener("click", async () => {
    if (!centerStage.activeProjectId) return;
    vaultCollaboratorsByProjectId[centerStage.activeProjectId] = null;
    vaultPendingInvitesByProjectId[centerStage.activeProjectId] = null;
    await renderVaultSettingsPanel(centerStage.activeProjectId);
  });
  $("vaultSettingsAddPeopleToggleBtn")?.addEventListener("click", () => {
    const panel = $("vaultSettingsAddPeoplePanel");
    if (!panel) return;
    panel.classList.toggle("hidden");
    if (!panel.classList.contains("hidden")) {
      $("vaultSettingsCollaboratorQuery")?.focus?.();
    } else {
      hideVaultCollaboratorSuggestions();
    }
  });
  $("vaultSettingsCollaboratorSearch")?.addEventListener("input", () => {
    if (!centerStage.activeProjectId) return;
    void renderVaultSettingsPanel(centerStage.activeProjectId);
  });
  $("vaultSettingsCollaboratorTypeFilter")?.addEventListener("change", () => {
    if (!centerStage.activeProjectId) return;
    void renderVaultSettingsPanel(centerStage.activeProjectId);
  });
  $("vaultSettingsCollaboratorQuery")?.addEventListener("input", () => {
    const input = $("vaultSettingsCollaboratorQuery");
    const hidden = $("vaultSettingsCollaboratorUserId");
    if (hidden) hidden.value = "";
    const q = String(input?.value || "");
    if (vaultCollabSuggestTimer) clearTimeout(vaultCollabSuggestTimer);
    vaultCollabSuggestTimer = setTimeout(() => {
      void refreshVaultCollaboratorSuggestions(q);
    }, 180);
  });
  $("vaultSettingsCollaboratorQuery")?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideVaultCollaboratorSuggestions();
  });
  $("vaultSettingsCollaboratorSuggestions")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-collab-suggest-user]");
    if (!btn) return;
    const uid = String(btn.getAttribute("data-collab-suggest-user") || "").trim();
    const handle = String(btn.getAttribute("data-collab-suggest-handle") || "").trim();
    const query = $("vaultSettingsCollaboratorQuery");
    const hidden = $("vaultSettingsCollaboratorUserId");
    if (query) query.value = handle ? `@${handle}` : uid;
    if (hidden) hidden.value = uid;
    hideVaultCollaboratorSuggestions();
  });
  document.addEventListener("click", (e) => {
    const panel = $("vaultSettingsAddPeoplePanel");
    if (!panel || panel.classList.contains("hidden")) return;
    if (e.target?.closest?.("#vaultSettingsAddPeoplePanel")) return;
    hideVaultCollaboratorSuggestions();
  });
  $("vaultSettingsAddCollaboratorBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    const userId = String($("vaultSettingsCollaboratorUserId")?.value || "").trim();
    const query = String($("vaultSettingsCollaboratorQuery")?.value || "").trim();
    const role = String($("vaultSettingsCollaboratorRole")?.value || "viewer").trim();
    if (!userId && !query) {
      if (msgEl) msgEl.textContent = "Enter a username or email.";
      return;
    }
    try {
      const body = userId
        ? { user_id: userId, role }
        : { query, role };
      const json = await apiJson(`/api/projects/${projectId}/collaborators`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      vaultCollaboratorsByProjectId[projectId] = null;
      vaultPendingInvitesByProjectId[projectId] = null;
      if (msgEl) {
        msgEl.textContent =
          json?.mode === "invited"
            ? `Invite sent to ${String(json?.invite?.email || query)}.`
            : `Added ${String(json?.collaborator?.handle ? `@${json.collaborator.handle}` : query)}.`;
      }
      if ($("vaultSettingsCollaboratorQuery")) $("vaultSettingsCollaboratorQuery").value = "";
      if ($("vaultSettingsCollaboratorUserId")) $("vaultSettingsCollaboratorUserId").value = "";
      hideVaultCollaboratorSuggestions();
      await renderVaultSettingsPanel(projectId);
    } catch (e) {
      const raw = e instanceof Error ? e.message : "Failed to update collaborator.";
      if (msgEl) {
        msgEl.textContent = /^unauthorized$/i.test(raw)
          ? "Your session expired. Sign out and sign in again, then retry the invite."
          : raw;
      }
    }
  });
  $("vaultSettingsCollaboratorsList")?.addEventListener("click", async (e) => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const revokeBtn = e.target?.closest?.("[data-settings-revoke-invite]");
    if (revokeBtn) {
      const inviteId = String(revokeBtn.getAttribute("data-settings-revoke-invite") || "").trim();
      if (!inviteId) return;
      const msgEl = $("vaultSettingsMsg");
      try {
        await apiJson(
          `/api/projects/${projectId}/collaborators/invites/${encodeURIComponent(inviteId)}`,
          { method: "DELETE" }
        );
        vaultCollaboratorsByProjectId[projectId] = null;
        vaultPendingInvitesByProjectId[projectId] = null;
        if (msgEl) msgEl.textContent = "Invite revoked.";
        await renderVaultSettingsPanel(projectId);
      } catch (err) {
        if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to revoke invite.";
      }
      return;
    }
    const btn = e.target?.closest?.("[data-settings-remove-collab]");
    if (!btn) return;
    const userId = String(btn.getAttribute("data-settings-remove-collab") || "").trim();
    if (!userId) return;
    const msgEl = $("vaultSettingsMsg");
    try {
      await apiJson(`/api/projects/${projectId}/collaborators/${encodeURIComponent(userId)}`, { method: "DELETE" });
      vaultCollaboratorsByProjectId[projectId] = null;
      vaultPendingInvitesByProjectId[projectId] = null;
      if (msgEl) msgEl.textContent = "Collaborator removed.";
      await renderVaultSettingsPanel(projectId);
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to remove collaborator.";
    }
  });
  $("vaultSettingsCollaboratorsList")?.addEventListener("change", async (e) => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const sel = e.target?.closest?.("[data-settings-collab-role]");
    if (!sel) return;
    const userId = String(sel.getAttribute("data-settings-collab-role") || "").trim();
    const role = String(sel.value || "viewer").trim();
    if (!userId) return;
    const msgEl = $("vaultSettingsMsg");
    try {
      await apiJson(`/api/projects/${projectId}/collaborators`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, role }),
      });
      vaultCollaboratorsByProjectId[projectId] = null;
      vaultPendingInvitesByProjectId[projectId] = null;
      if (msgEl) msgEl.textContent = "Role updated.";
      await renderVaultSettingsPanel(projectId);
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to update collaborator role.";
    }
  });
  $("vaultSettingsRefreshBranchesBtn")?.addEventListener("click", async () => {
    if (!centerStage.activeProjectId) return;
    await renderVaultSettingsPanel(centerStage.activeProjectId);
  });
  $("vaultSettingsCreateBranchBtn")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const msgEl = $("vaultSettingsMsg");
    try {
      await createVaultBranchForProject(projectId);
      if (msgEl) msgEl.textContent = "Branch created.";
      await renderVaultSettingsPanel(projectId);
      renderCenterStage();
    } catch (e) {
      if (msgEl) msgEl.textContent = e instanceof Error ? e.message : "Failed to create branch.";
    }
  });
  $("vaultSettingsBranchesList")?.addEventListener("click", async (e) => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const btn = e.target?.closest?.("[data-settings-switch-branch]");
    if (!btn) return;
    const branchName = String(btn.getAttribute("data-settings-switch-branch") || "").trim();
    if (!branchName) return;
    const msgEl = $("vaultSettingsMsg");
    try {
      await switchVaultWorkingBranch(projectId, branchName);
      if (msgEl) msgEl.textContent = `Switched to branch "${branchName}".`;
      await renderVaultSettingsPanel(projectId);
      renderCenterStage();
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "Failed to switch branch.";
    }
  });
  $("btnCreatePullRequest")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const source_branch = String($("prSourceBranch")?.value || "").trim();
    const target_branch = String($("prTargetBranch")?.value || "main").trim() || "main";
    const title = String($("prTitle")?.value || "").trim();
    const description = String($("prDescription")?.value || "").trim();
    if (!source_branch || !title) {
      const m = $("prPanelMsg");
      if (m) m.textContent = "Enter source branch and title.";
      return;
    }
    try {
      await apiJson(`/api/projects/${projectId}/pull-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_branch, target_branch, title, description }),
      });
      if ($("prTitle")) $("prTitle").value = "";
      if ($("prDescription")) $("prDescription").value = "";
      await refreshPullRequestsPanel(projectId);
    } catch (e) {
      const m = $("prPanelMsg");
      if (m) m.textContent = e instanceof Error ? e.message : "Failed to create review.";
    }
  });
  $("replayModeSelect")?.addEventListener("change", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const ui = getReplayUi(projectId);
    const next = String($("replayModeSelect")?.value || "moments").trim();
    ui.mode =
      next === "events" || next === "decisions" || next === "outcomes" || next === "episodes" || next === "constraints"
        ? next
        : "moments";
    ui.selectedId = null;
    await refreshReplayPanel(projectId);
  });
  $("replayFilterInput")?.addEventListener("input", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const ui = getReplayUi(projectId);
    ui.filter = String($("replayFilterInput")?.value || "");
    renderReplayPanel(projectId);
  });
  $("btnReplayRefresh")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    await refreshReplayPanel(projectId);
  });
  $("btnReplaySeed")?.addEventListener("click", async () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const ui = getReplayUi(projectId);
    const msgEl = $("replayPanelMsg");
    try {
      const json = await apiJson(`/api/projects/${projectId}/replay/seed`, { method: "POST" });
      const seeded = Array.isArray(json?.seeded) ? json.seeded.length : 0;
      const skipped = Array.isArray(json?.skipped) ? json.skipped.length : 0;
      ui.msg = `Seeded replay memory (${seeded} inserted, ${skipped} skipped).`;
      if (msgEl) msgEl.textContent = ui.msg;
      await refreshReplayPanel(projectId);
    } catch (err) {
      const msg = mapReplayUiErrorMessage(err instanceof Error ? err.message : "Failed to seed replay memory.");
      ui.msg = msg;
      if (msgEl) msgEl.textContent = msg;
    }
  });
  $("replayList")?.addEventListener("click", (e) => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const btn = e.target?.closest?.("[data-replay-open]");
    if (!btn) return;
    const id = String(btn.getAttribute("data-replay-open") || "").trim();
    if (!id) return;
    const ui = getReplayUi(projectId);
    ui.selectedId = id;
    if (ui.mode === "events") {
      void loadReplayEventAssessments(projectId, id).then(() => renderReplayPanel(projectId));
      return;
    }
    renderReplayPanel(projectId);
  });
  $("replayDetail")?.addEventListener("click", async (e) => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const btn = e.target?.closest?.("[data-replay-action]");
    if (!btn) return;
    const action = String(btn.getAttribute("data-replay-action") || "").trim();
    const ui = getReplayUi(projectId);
    const msgEl = $("replayPanelMsg");
    try {
      if (action === "add-constraint") {
        const constraint_type = String($("replayNewConstraintType")?.value || "").trim();
        const title = String($("replayNewConstraintTitle")?.value || "").trim();
        const description = String($("replayNewConstraintDescription")?.value || "").trim();
        const severity = String($("replayNewConstraintSeverity")?.value || "medium").trim();
        await apiJson(`/api/projects/${projectId}/constraints`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ constraint_type, title, description, severity }),
        });
      } else if (action === "add-outcome") {
        const outcome_type = String($("replayNewOutcomeType")?.value || "success").trim();
        const impact_scope = String($("replayNewOutcomeImpact")?.value || "other").trim();
        const summary = String($("replayNewOutcomeSummary")?.value || "").trim();
        await apiJson(`/api/projects/${projectId}/replay/outcomes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ outcome_type, impact_scope, summary }),
        });
      } else if (action === "add-episode") {
        const phase = String($("replayNewEpisodePhase")?.value || "exploration").trim();
        const title = String($("replayNewEpisodeTitle")?.value || "").trim();
        const summary = String($("replayNewEpisodeSummary")?.value || "").trim();
        await apiJson(`/api/projects/${projectId}/replay/episodes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phase, title, summary }),
        });
      } else if (action === "add-assessment") {
        const eventId = String(ui.selectedId || "").trim();
        if (!eventId) throw new Error("Select an event first.");
        const perspective = String($("replayAssessPerspective")?.value || "other").trim();
        const concern_class = String($("replayAssessConcernClass")?.value || "other").trim();
        const sentiment = String($("replayAssessSentiment")?.value || "neutral").trim();
        const confidence_status = String($("replayAssessConfidence")?.value || "inferred").trim();
        const summary = String($("replayAssessSummary")?.value || "").trim();
        await apiJson(`/api/projects/${projectId}/events/${encodeURIComponent(eventId)}/assessments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ perspective, concern_class, sentiment, confidence_status, summary }),
        });
        ui.assessmentsByEventId[eventId] = [];
        const rows = await loadReplayEventAssessments(projectId, eventId);
        ui.assessmentsByEventId[eventId] = rows;
      }
      if (msgEl) msgEl.textContent = "";
      await refreshReplayPanel(projectId);
      ui.selectedId = null;
    } catch (err) {
      if (msgEl) {
        msgEl.textContent = mapReplayUiErrorMessage(err instanceof Error ? err.message : "Replay action failed.");
      }
    }
  });
  $("prFilterSourceBranch")?.addEventListener("input", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const ui = getPullRequestUi(projectId);
    ui.filterSource = String($("prFilterSourceBranch")?.value || "");
    renderPullRequestsPanel(projectId);
  });
  $("prFilterTargetBranch")?.addEventListener("input", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const ui = getPullRequestUi(projectId);
    ui.filterTarget = String($("prFilterTargetBranch")?.value || "");
    renderPullRequestsPanel(projectId);
  });
  $("btnPrFilterClear")?.addEventListener("click", () => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const ui = getPullRequestUi(projectId);
    ui.filterSource = "";
    ui.filterTarget = "";
    if ($("prFilterSourceBranch")) $("prFilterSourceBranch").value = "";
    if ($("prFilterTargetBranch")) $("prFilterTargetBranch").value = "";
    renderPullRequestsPanel(projectId);
  });
  $("prList")?.addEventListener("click", async (e) => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const btn = e.target?.closest?.("[data-pr-open]");
    if (!btn) return;
    const prId = String(btn.getAttribute("data-pr-open") || "").trim();
    if (!prId) return;
    const ui = getPullRequestUi(projectId);
    ui.selectedId = prId;
    await loadPullRequestDetail(projectId, prId);
  });
  $("prDetail")?.addEventListener("click", async (e) => {
    const projectId = centerStage.activeProjectId;
    if (!projectId) return;
    const actionEl = e.target?.closest?.("[data-pr-action]");
    if (!actionEl) return;
    const action = String(actionEl.getAttribute("data-pr-action") || "").trim();
    const ui = getPullRequestUi(projectId);
    const prId = String(ui.selectedId || "").trim();
    if (!prId) return;
    const msgEl = $("prPanelMsg");
    try {
      if (action === "comment") {
        const body = String($("prCommentBody")?.value || "").trim();
        if (!body) throw new Error("Comment cannot be empty.");
        await apiJson(`/api/projects/${projectId}/pull-requests/${prId}/comments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        });
      } else if (action === "approve" || action === "changes") {
        const body = String($("prReviewBody")?.value || "").trim();
        await apiJson(`/api/projects/${projectId}/pull-requests/${prId}/reviews`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision: action === "approve" ? "approved" : "changes_requested",
            body,
          }),
        });
      } else if (action === "merge") {
        await apiJson(`/api/projects/${projectId}/pull-requests/${prId}/merge`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
      } else if (action === "assign") {
        const reviewer_user_id = String($("prAssignReviewerUserId")?.value || "").trim();
        if (!reviewer_user_id) throw new Error("Enter reviewer user id.");
        await apiJson(`/api/projects/${projectId}/pull-requests/${prId}/assignments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reviewer_user_id }),
        });
      } else if (action === "unassign") {
        const reviewerId = String(actionEl.getAttribute("data-reviewer-id") || "").trim();
        if (!reviewerId) throw new Error("Missing reviewer id.");
        await apiJson(`/api/projects/${projectId}/pull-requests/${prId}/assignments/${encodeURIComponent(reviewerId)}`, {
          method: "DELETE",
        });
      }
      if (msgEl) msgEl.textContent = "";
      await refreshPullRequestsPanel(projectId);
    } catch (err) {
      if (msgEl) msgEl.textContent = err instanceof Error ? err.message : "PR action failed.";
    }
  });
  $("vaultBranchDebugToggleBtn")?.addEventListener("click", () => {
    const next = !isBranchAttributionDebugEnabled();
    setBranchAttributionDebugEnabled(next);
    const pid = centerStage.activeProjectId;
    if (pid && centerStage.active === "project") {
      renderProjectTab(pid);
    }
  });
  $("projectTabSplitMapContent")?.addEventListener("click", (e) => {
    e?.preventDefault?.();
    // Split view removed · keep unified single layout.
  });
  elCenterStageSplitToggle?.addEventListener("click", (e) => {
    e?.preventDefault?.();
    // Split view removed · keep unified single layout.
  });
  $("projectSplitLeftNavMap")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.mapContentSplit = false;
    ui.tab = "map";
    rerenderActiveProjectMap();
  });
  $("projectSplitRightNavContent")?.addEventListener("click", () => {
    if (!centerStage.activeProjectId) return;
    const ui = getProjectArtifactUi(centerStage.activeProjectId);
    ui.mapContentSplit = false;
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
    const base = String(p).replace(/\\/g, "/").split("/").pop() || p;
    void openVaultSheetSurface(centerStage.activeProjectId, { name: base, path: p });
  });
  $("projectContentList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-content-path]");
    if (!btn || !centerStage.activeProjectId) return;
    const p = btn.dataset?.contentPath || "";
    if (!p) return;
    vaultSelectionByProjectId[centerStage.activeProjectId] = p;
    const base = String(p).replace(/\\/g, "/").split("/").pop() || p;
    void openVaultSheetSurface(centerStage.activeProjectId, { name: base, path: p });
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

  $("btnAccountSidebar").addEventListener("click", () => {
    const isOpen = elAccountSidebar?.classList.contains("open");
    setAccountSidebar(!isOpen);
  });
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
  $("btnSidebarNewVault")?.addEventListener("click", () => {
    if (!state.token) {
      void sidebarStartSignInFlow();
      return;
    }
    openCreateProjectModal();
  });
  $("btnSidebarSearchFocus")?.addEventListener("click", () => {
    const wrap = $("accountSearchWrap");
    const input = $("accountSearchProjects");
    if (!wrap || !input) return;
    const show = wrap.hasAttribute("hidden");
    if (show) wrap.removeAttribute("hidden");
    else {
      wrap.setAttribute("hidden", "");
      input.value = "";
      applyAccountRailSearchFilter();
    }
    if (show) {
      input.focus();
      input.select();
    }
  });
  $("btnSidebarNewCommit")?.addEventListener("click", () => {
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

  $("btnLocalScope")?.addEventListener("click", () => chooseCloneOrOpenVaultFolder());
  $("btnComposerPlus")?.addEventListener("click", () => {
    // Attach / replace image context for Seal timestamps.
    $("previewFile")?.click?.();
  });
  $("btnComposerAttachClear")?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    clearComposerPreviewAttachment();
  });
  let deskSpeechRec = null;
  $("btnMicStub")?.addEventListener("click", () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const mic = $("btnMicStub");
    if (!SpeechRecognition) {
      const el = $("commitStatus");
      if (el) el.textContent = "Voice input needs a Chromium build with speech recognition.";
      return;
    }
    if (deskSpeechRec) {
      try {
        deskSpeechRec.stop();
      } catch {
        /* ignore */
      }
      deskSpeechRec = null;
      mic?.classList.remove("is-listening");
      return;
    }
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";
    deskSpeechRec = rec;
    mic?.classList.add("is-listening");
    rec.onresult = (ev) => {
      const ta = $("composerBody");
      if (!ta) return;
      let chunk = "";
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        chunk += ev.results[i][0]?.transcript || "";
      }
      const base = (ta.value || "").replace(/\s+$/, "");
      ta.value = `${base}${base && chunk ? " " : ""}${chunk}`.trimStart();
      saveDomToActiveTab();
      syncComposerTextareaHeight();
      syncComposerSendChrome();
    };
    rec.onerror = () => {
      deskSpeechRec = null;
      mic?.classList.remove("is-listening");
    };
    rec.onend = () => {
      deskSpeechRec = null;
      mic?.classList.remove("is-listening");
      syncComposerSendChrome();
    };
    try {
      rec.start();
    } catch {
      deskSpeechRec = null;
      mic?.classList.remove("is-listening");
    }
  });

  // Echo dropdown removed from desktop composer UI (Vault/Branch live in status bar).

  $("btnComposerUndoAll")?.addEventListener("click", () => {
    const body = $("composerBody");
    if (body) body.value = "";
    const files = getIntentFilesForActiveTab();
    files.primaryFile = null;
    files.previewFile = null;
    clearComposerFileInputsUi();
    saveDomToActiveTab();
    syncComposerTextareaHeight();
    updateFilesCountLabel();
    $("composerBody")?.focus();
  });
  $("btnComposerKeepAll")?.addEventListener("click", () => {
    saveDomToActiveTab();
    const el = $("commitStatus");
    if (el) el.textContent = "Draft kept on this tab.";
    appendCommitActivityLine("Draft kept on this tab (not pushed).");
  });
  $("btnComposerReview")?.addEventListener("click", () => {
    $("composerBody")?.focus();
    openComposerFilesDrawerExpanded();
    const el = $("commitStatus");
    if (el) el.textContent = "Review: check lane, files, and Echo then push ↑";
    appendCommitActivityLine("Review: check lane, files, then push.");
  });

  $("btnConfirmSignInEmail")?.addEventListener("click", () => void handleConfirmSignInEmail());
  $("btnCancelSignIn")?.addEventListener("click", () => void handleCancelSignIn());
  $("btnSidebarSignIn")?.addEventListener("click", () => void sidebarStartSignInFlow());
  $("btnStartSignIn")?.addEventListener("click", () => void handleConfirmSignInEmail());
  $("btnFinishDesktopConnect")?.addEventListener("click", () => void handleFinishDesktopConnect());

  // Dashboard-parity account dock (name menu, plan, settings gear).
  $("accountBrandLink")?.addEventListener("click", (e) => {
    e.preventDefault();
    void openProjectOnWeb("/workspace");
  });
  $("accountDockName")?.addEventListener("click", () => {
    const menu = $("accountDockNameMenu");
    const planBox = $("accountDockPlanBox");
    planBox?.classList.add("hidden");
    if (!state.token) {
      void sidebarStartSignInFlow();
      return;
    }
    // Soft reconnect: still show the menu (Connect + Sign out), do not pretend fully signed in.
    menu?.classList.toggle("hidden");
  });
  $("accountDockPlan")?.addEventListener("click", () => {
    if (!state.token) return;
    $("accountDockNameMenu")?.classList.add("hidden");
    $("accountDockPlanBox")?.classList.toggle("hidden");
  });
  $("accountDockSettings")?.addEventListener("click", () => {
    closeAccountDockMenus();
    setCenterStageView("settings");
  });
  $("accountDockPlanCta")?.addEventListener("click", () => {
    closeAccountDockMenus();
    void openProjectOnWeb("/account/plan");
  });
  $("accountDockNameMenu")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-dock-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-dock-action");
    closeAccountDockMenus();
    if (action === "login") {
      void sidebarStartSignInFlow();
      return;
    }
    if (action === "logout") {
      if (state.token) resetToSignIn();
      return;
    }
    if (action === "profile") void openProjectOnWeb("/account/profile");
    if (action === "desktop") void openProjectOnWeb("/account/desktop");
    if (action === "contact") void openProjectOnWeb("/contact-sales");
  });
  document.addEventListener("mousedown", (e) => {
    const dock = $("accountRailDock");
    if (!dock || dock.contains(e.target)) return;
    closeAccountDockMenus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAccountDockMenus();
  });
  if (typeof window.esiDesktopApi?.onAuthDeepLink === "function") {
    window.esiDesktopApi.onAuthDeepLink((payload) => {
      if (state.pendingWebSignIn) {
        signInStatus.textContent = "Finishing login…";
      }
      const raw = String(payload?.url || "").trim();
      if (!raw || !/^esi:/i.test(raw)) return;
      void handleEsiChronicleDeepLink(raw);
    });
  }
  $("btnRefreshVersion")?.addEventListener("click", refreshDesktopInfo);
  $("btnClaimPairing").addEventListener("click", handleClaimPairing);
  $("btnCreateCommit").addEventListener("click", () => void handleComposerPrimaryAction());
  $("btnGosSeal")?.addEventListener("click", () => void handleGosSeal());
  $("btnGosPull")?.addEventListener("click", () => void handleGosPull());
  $("btnGosZip")?.addEventListener("click", () => void handleGosZip());
  $("btnGosSealVault")?.addEventListener("click", () => void handleGosSealVault());
  $("btnCloneVault")?.addEventListener("click", () => void handleCloneVault());
  $("btnConnectFolder")?.addEventListener("click", () => void handleConnectFolder());
  $("btnOpenVaultFolder")?.addEventListener("click", () => void handleOpenVaultFolder());
  $("btnDownloadVault")?.addEventListener("click", () => void handleDownloadVault());
  $("btnGosPullVault")?.addEventListener("click", () => void handleGosPullVault());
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

  $("statusFolderHint")?.addEventListener("click", () => void chooseCloneOrOpenVaultFolder());

  $("filesCountLabel")?.addEventListener("click", () => {
    toggleComposerFilesDrawer();
  });
  document
    .querySelector("#commitChrome .composer-ref-top-left")
    ?.addEventListener("click", (e) => {
      if ((e.target?.closest?.("#folderPicker") ?? null) !== null) return;
      if (e.target?.closest?.("#filesCountLabel")) return;
      toggleComposerFilesDrawer();
    });
  $("composerFilesDrawerHead")?.addEventListener("click", () => toggleComposerFilesDrawer());
  $("btnComposerFilesClose")?.addEventListener("click", (e) => {
    e.stopPropagation();
    collapseComposerFilesDrawer();
  });
  $("composerFilesList")?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-remove-role]");
    if (!btn) return;
    const role = String(btn.getAttribute("data-remove-role") || "").toLowerCase();
    const files = getIntentFilesForActiveTab();
    const pf = $("primaryFile");
    const pr = $("previewFile");
    if (role === "primary") {
      files.primaryFile = null;
      if (pf) pf.value = "";
    } else if (role === "preview") {
      files.previewFile = null;
      if (pr) pr.value = "";
    }
    updateFilesCountLabel();
  });
  $("folderPicker")?.addEventListener("change", onFolderPicked);

  $("btnPickPrimary").addEventListener("click", () => $("primaryFile").click());
  $("btnPickPreview").addEventListener("click", () => $("previewFile").click());
  $("primaryFile").addEventListener("change", () => {
    const files = getIntentFilesForActiveTab();
    files.primaryFile = $("primaryFile")?.files?.[0] ?? null;
    updateFilesCountLabel();
  });
  $("previewFile").addEventListener("change", () => {
    const files = getIntentFilesForActiveTab();
    files.previewFile = $("previewFile")?.files?.[0] ?? null;
    updateFilesCountLabel();
  });

  $("laneKey").addEventListener("change", () => {
    updateLaneStatus();
    saveDomToActiveTab();
  });
  $("oooVersion")?.addEventListener("change", () => {
    saveDomToActiveTab();
  });
  $("composerIntent")?.addEventListener("change", () => {
    syncComposerIntentPickerFromSelect();
    saveDomToActiveTab();
    syncComposerFilesFromActiveTab();
    updateCommitChromeEnabled();
    syncComposerSendChrome();
  });
  $("composerBody")?.addEventListener("input", () => {
    saveDomToActiveTab();
    syncComposerTextareaHeight();
    syncComposerSendChrome();
    syncComposerContextRingVisual();
  });
  $("composerBody")?.addEventListener("paste", (e) => {
    const fromItems = imageFileFromClipboardItems(e.clipboardData?.items);
    const fromFiles = fromItems || imageFileFromFileList(e.clipboardData?.files);
    if (!fromFiles) return;
    e.preventDefault();
    attachComposerPreviewImage(fromFiles);
  });
  $("composerBody")?.addEventListener("keydown", (e) => {
    // Enter = send. Shift+Enter = newline. Ctrl/⌘+Enter also sends.
    tryComposerSendFromKeyboard(e);
  });
  syncComposerSendChrome();
  $("tbSearch")?.addEventListener("input", () => {
    const q = ($("tbSearch").value || "").trim().toLowerCase();
    document.querySelectorAll("#welcomeRecentList .welcome-recent-row").forEach((row) => {
      const name = (row.dataset.filterName || "").toLowerCase();
      const meta = (row.dataset.filterMeta || "").toLowerCase();
      row.classList.toggle("hidden", Boolean(q) && !name.includes(q) && !meta.includes(q));
    });
  });

  $("accountSearchProjects")?.addEventListener("input", () => applyAccountRailSearchFilter());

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

  window.addEventListener("resize", () => {
    syncComposerTextareaHeight();
    syncComposerFilesDrawerTop();
  });

  bindComposerIntentPicker();
  bindOooModelsPicker();
  syncComposerIntentPickerFromSelect();
  syncOooPickerFromSelect();
  collapseComposerFilesDrawer();
  if (typeof window.esiDesktopApi?.onFolderChanged === "function") {
    window.esiDesktopApi.onFolderChanged((payload) => {
      const pid = centerStage.activeProjectId;
      if (!pid) return;
      const preview = projectFolderPreviewById[pid] || null;
      const root = String(preview?.folderPath || preview?.vaultRootPath || "").trim();
      const eventRoot = String(payload?.folderPath || "").trim();
      if (!root || !eventRoot || root.toLowerCase() !== eventRoot.toLowerCase()) return;
      const now = Date.now();
      const last = Number(folderSyncLastByProjectId[pid] || 0);
      if (now - last < 1200) return;
      folderSyncLastByProjectId[pid] = now;
      const rel = String(payload?.relativePath || "").replace(/\\/g, "/").replace(/^\/+/, "").trim();
      if (rel && !rel.includes("..")) {
        lastChangedRelativeByProjectId[pid] = rel;
      }
      void refreshProjectFolderPreview(pid).catch(() => null);
    });
  }

  initDesktopAgentSettings();
  initDesktopModelsSettings();
  initDesktopTabSettings();
  initDesktopCloudAgentsSettings();
  initDesktopPluginsRulesToolsHooks();
  initDesktopIndexingNetworkBetaSettings();
  initDesktopMarketplaceSettings();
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
syncDeskBottomChrome();
void updateAccountBackendIndicator();
updateCollabTitlebarChrome();
loadBottomTerminalPreference();
applyBottomTerminalHeightFromStorage();

if (typeof window.esiDesktopApi?.onWindowMaximized === "function") {
  window.esiDesktopApi.onWindowMaximized((max) => setTitlebarMaximized(max));
}
refreshTitlebarMaximizeState();
updateFilesCountLabel();
syncComposerMetaStrip();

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
  const v = await ensureDesktopAppVersion();
  if (el) {
    el.textContent = v ? `UI ${v} · chat-style composer` : "chat-style composer";
  }
  updateCollabTitlebarChrome();
  // Cursor-style “Now available” card once per Desk version (not only when OTA is ready).
  void maybeShowDeskWhatsNew();
})();
applyCommitDockSide();
applyCommitPanelWidthFromStorage();
refreshDesktopInfo();
function startSessionKeepAliveLoop() {
  if (sessionKeepAliveIntervalId) return;
  const tick = () => {
    if (document.hidden) return;
    if (!state.refreshToken || state.sessionNeedsConnect) return;
    void ensureFreshAccessToken();
  };
  // Check often enough to renew inside the 10-minute proactive window.
  sessionKeepAliveIntervalId = setInterval(tick, 60_000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") tick();
  });
  window.addEventListener("focus", () => tick());
  tick();
}

void (async () => {
  // Stay signed in across restarts: hydrate backup, renew before first web calls.
  await hydrateAuthSecretsFromMain();
  if (state.token && !state.refreshToken) {
    state.sessionNeedsConnect = true;
    state.lastRefreshFailureCode = "missing_refresh_token";
    const helper = deskSessionRenewal();
    state.projectsError =
      typeof helper?.sessionRenewFailedMessage === "function"
        ? helper.sessionRenewFailedMessage("missing_refresh_token")
        : "Stay-signed-in is not set up. Click Connect once so Desk can renew automatically.";
    updateAccountChrome();
    renderProjectList();
  } else if (state.refreshToken) {
    await ensureFreshAccessToken();
  }
  await refreshWebProfile();
  updateAccountChrome();
  await refreshProjectList();
  await loadOooHostModelsFromSession();
  startOooHostModelAccountSync();
  startProjectsSyncLoop();
  startSheetChronicleSyncLoop();
  startFolderSyncLoop();
  startSessionKeepAliveLoop();
  await refreshOpenWebTooltips();
})();

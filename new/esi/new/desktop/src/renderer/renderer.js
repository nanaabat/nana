const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

const state = {
  deviceId: getOrCreateDeviceId(),
  exchangeKey: null,
  token: null,
  userId: null,
  projectId: null,
  folderLabel: null,
};

const elOverlay = $("mainOverlay");
const elBlockPairing = $("blockPairing");
const elSidebarCommit = $("sidebarCommitChrome");

const signInStatus = $("signInStatus");
const pairingStatus = $("pairingStatus");
const commitStatus = $("commitStatus");
const desktopVersion = $("desktopVersion");
const appVersionLabel = $("appVersionLabel");
const filesCountLabel = $("filesCountLabel");
const statusLane = $("statusLane");
const statusMoments = $("statusMoments");
const statusFolderHint = $("statusFolderHint");
const recentEmpty = $("recentEmpty");
const commitsList = $("commitsList");

async function getWebBase() {
  try {
    return (await window.esiDesktopApi.getWebBaseUrl()) || "";
  } catch {
    return "";
  }
}

async function refreshDesktopInfo() {
  try {
    const info = await window.esiDesktopApi.getInfo();
    const version = info?.app?.version ?? null;
    const releaseDate = info?.app?.releaseDate ?? null;
    if (version) {
      appVersionLabel.textContent = `Echo ${version}`;
      desktopVersion.textContent = `Latest on web: ${version}${releaseDate ? ` · ${releaseDate}` : ""}`;
    } else {
      appVersionLabel.textContent = "Echo …";
      desktopVersion.textContent = "Latest on web: not published yet";
    }
  } catch {
    appVersionLabel.textContent = "Echo …";
    desktopVersion.textContent = "Latest on web: unavailable";
  }
}

function updateFilesCountLabel() {
  const primaryFile = $("primaryFile").files?.[0];
  const previewFile = $("previewFile").files?.[0];
  const n = (primaryFile ? 1 : 0) + (previewFile ? 1 : 0);
  filesCountLabel.textContent = n === 0 ? "> 0 Files" : n === 1 ? "> 1 File" : "> 2 Files";
}

function updateLaneStatus() {
  statusLane.textContent = $("laneKey")?.value || "main";
}

function updateMomentsCount() {
  const n = commitsList.querySelectorAll("li").length;
  statusMoments.textContent = `${n} moment${n === 1 ? "" : "s"} on timeline`;
}

function showScreen(which) {
  const signIn = which === "signIn";
  const pairing = which === "pairing";
  const commit = which === "commit";

  elOverlay.classList.toggle("hidden", !signIn);
  elBlockPairing.classList.toggle("hidden", !pairing);
  elSidebarCommit.classList.toggle("sidebar-disabled", !commit);

  $("btnCreateCommit").disabled = !commit;

  if (commit) {
    $("pairingCode").value = "";
    pairingStatus.textContent = "";
  }
}

async function pollForExchangeToken({ exchangeKey, intervalMs = 2000, timeoutMs = 300000 }) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await window.esiDesktopApi.exchangeAuth({ exchange_key: exchangeKey });
      if (res?.token) return res;
    } catch {
      // Expected until finalize occurs; ignore.
    }
    await sleep(intervalMs);
  }
  throw new Error("Timed out waiting for desktop auth exchange");
}

async function handleStartSignIn() {
  signInStatus.textContent = "Generating desktop exchange key…";

  const exchangeKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const exchangeKey = Array.from(exchangeKeyBytes)
    .map((b) => String.fromCharCode(b))
    .join("");

  state.exchangeKey = exchangeKey;

  const exchangeKeyHash = await sha256HexString(exchangeKey);

  signInStatus.textContent = "Starting sign-in handoff…";
  const { authUrl } = await window.esiDesktopApi.startAuth({
    device_id: state.deviceId,
    exchange_key_hash: exchangeKeyHash,
  });

  signInStatus.textContent = "Open browser to complete sign-in. Waiting…";
  await window.open(authUrl, "_blank", "noopener,noreferrer");

  try {
    const res = await pollForExchangeToken({ exchangeKey });
    state.token = res.token;
    state.userId = res.user_id ?? null;
    signInStatus.textContent = "Signed in. Pair your project below.";
    showScreen("pairing");
  } catch (e) {
    signInStatus.textContent = `Sign-in failed: ${e?.message ?? e}`;
  }
}

async function handleClaimPairing() {
  const pairingCode = $("pairingCode").value.trim();
  if (!pairingCode) {
    pairingStatus.textContent = "Enter a pairing code first.";
    return;
  }

  pairingStatus.textContent = "Claiming pairing code…";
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
    pairingStatus.textContent = `Paired · project ${state.projectId}`;
    showScreen("commit");
  } catch (e) {
    pairingStatus.textContent = `Pairing failed: ${e?.message ?? e}`;
  }
}

function resetToSignIn() {
  state.exchangeKey = null;
  state.token = null;
  state.userId = null;
  state.projectId = null;
  state.folderLabel = null;
  $("pairingCode").value = "";
  $("commitMessage").value = "";
  $("snapshotHint").value = "";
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
  showScreen("signIn");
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
  if (!state.projectId) {
    commitStatus.textContent = "No project paired.";
    return;
  }
  const commitMessage = $("commitMessage").value.trim();
  if (!commitMessage) {
    commitStatus.textContent = "Describe this moment first.";
    return;
  }
  const { primaryFile, previewFile } = pickFiles();
  if (!primaryFile) {
    commitStatus.textContent = "Choose a primary file (📄).";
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

    const form = new FormData();
    form.append("commit_message", commitMessage);
    form.append("lane_key", laneKey);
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
      headers: {
        Authorization: `Bearer ${state.token}`,
      },
      body: form,
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.error ?? "Commit upload failed");
    }

    commitStatus.textContent = "Committed. Open View history to see it on the web.";
    appendCommitToList(commitMessage);
    $("commitMessage").value = "";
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

async function handleTileHistory() {
  if (state.projectId) {
    await openProjectOnWeb(`/projects/${state.projectId}`);
  } else {
    await openProjectOnWeb("/");
  }
}

function bindUi() {
  $("btnStartSignIn").addEventListener("click", handleStartSignIn);
  $("btnClaimPairing").addEventListener("click", handleClaimPairing);
  $("btnCreateCommit").addEventListener("click", handleCreateCommit);
  $("btnSignOut").addEventListener("click", resetToSignIn);
  $("btnSignOutMid").addEventListener("click", resetToSignIn);
  $("btnOpenLatest").addEventListener("click", refreshDesktopInfo);
  $("btnRefreshVersion").addEventListener("click", refreshDesktopInfo);

  $("btnChooseFolder").addEventListener("click", triggerFolderPicker);
  $("tileLinkFolder").addEventListener("click", triggerFolderPicker);
  $("folderPicker").addEventListener("change", onFolderPicked);

  $("btnPickPrimary").addEventListener("click", () => $("primaryFile").click());
  $("btnPickPreview").addEventListener("click", () => $("previewFile").click());
  $("tilePreview").addEventListener("click", () => $("previewFile").click());

  $("primaryFile").addEventListener("change", updateFilesCountLabel);
  $("previewFile").addEventListener("change", updateFilesCountLabel);

  $("laneKey").addEventListener("change", updateLaneStatus);

  $("tileHistory").addEventListener("click", handleTileHistory);
}

bindUi();
updateLaneStatus();
updateFilesCountLabel();
updateMomentsCount();
showScreen("signIn");
refreshDesktopInfo();

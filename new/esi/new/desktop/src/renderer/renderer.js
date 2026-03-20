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
};

const elSignIn = $("screenSignIn");
const elPairing = $("screenPairing");
const elCommit = $("screenCommit");

const signInStatus = $("signInStatus");
const pairingStatus = $("pairingStatus");
const commitStatus = $("commitStatus");
const desktopVersion = $("desktopVersion");

async function refreshDesktopInfo() {
  try {
    const info = await window.esiDesktopApi.getInfo();
    const version = info?.app?.version ?? null;
    const releaseDate = info?.app?.releaseDate ?? null;
    desktopVersion.textContent = version
      ? `Latest on web: ${version}${releaseDate ? ` · ${releaseDate}` : ""}`
      : "Latest on web: not published yet";
  } catch {
    desktopVersion.textContent = "Latest on web: unavailable";
  }
}

function showScreen(which) {
  elSignIn.classList.toggle("hidden", which !== "signIn");
  elPairing.classList.toggle("hidden", which !== "pairing");
  elCommit.classList.toggle("hidden", which !== "commit");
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

  // Desktop exchange key is a raw string that the server hashes and stores.
  const exchangeKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const exchangeKey = Array.from(exchangeKeyBytes)
    .map((b) => String.fromCharCode(b))
    .join("");

  state.exchangeKey = exchangeKey;

  const exchangeKeyHash = await sha256HexString(exchangeKey);

  signInStatus.textContent = "Starting sign-in handoff…";
  const { authUrl, expiresAt } = await window.esiDesktopApi.startAuth({
    device_id: state.deviceId,
    exchange_key_hash: exchangeKeyHash,
  });

  signInStatus.textContent = "Open browser to complete sign-in. Waiting…";
  // Open in user browser so Supabase can do OAuth/magic link.
  await window.open(authUrl, "_blank", "noopener,noreferrer");

  // Poll until the callback sets status="authenticated", then exchange will succeed.
  try {
    const res = await pollForExchangeToken({ exchangeKey });
    state.token = res.token;
    state.userId = res.user_id ?? null;
    signInStatus.textContent = "Signed in. Continue to project pairing.";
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
    // Use folder name (if user picked one) as device_name so it shows up meaningfully later.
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
    pairingStatus.textContent = `Paired. Project ID: ${state.projectId}`;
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
  $("pairingCode").value = "";
  $("commitMessage").value = "";
  $("primaryFile").value = "";
  $("previewFile").value = "";
  commitStatus.textContent = "";
  pairingStatus.textContent = "";
  signInStatus.textContent = "";
  showScreen("signIn");
}

function pickFiles() {
  const primaryFile = $("primaryFile").files?.[0] ?? null;
  const previewFile = $("previewFile").files?.[0] ?? null;
  return { primaryFile, previewFile };
}

async function handleCreateCommit() {
  if (!state.projectId) {
    commitStatus.textContent = "No project paired.";
    return;
  }
  const commitMessage = $("commitMessage").value.trim();
  if (!commitMessage) {
    commitStatus.textContent = "Commit message is required.";
    return;
  }
  const { primaryFile, previewFile } = pickFiles();
  if (!primaryFile) {
    commitStatus.textContent = "Choose a primary file first.";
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

    commitStatus.textContent = "Uploading + creating commit…";
    const res = await fetch(`/api/projects/${state.projectId}/states`, {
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

    commitStatus.textContent = "Commit created. Refresh the web timeline to see it.";
  } catch (e) {
    commitStatus.textContent = `Commit failed: ${e?.message ?? e}`;
  }
}

function bindUi() {
  $("btnStartSignIn").addEventListener("click", handleStartSignIn);
  $("btnClaimPairing").addEventListener("click", handleClaimPairing);
  $("btnCreateCommit").addEventListener("click", handleCreateCommit);
  $("btnSignOut").addEventListener("click", resetToSignIn);
  $("btnOpenLatest").addEventListener("click", refreshDesktopInfo);
}

bindUi();
showScreen("signIn");
refreshDesktopInfo();


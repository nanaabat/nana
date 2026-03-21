import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Screen = "signIn" | "pairing" | "commit";

type CommitRow = { message: string; time: string };

function hexFromArrayBuffer(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256HexString(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return hexFromArrayBuffer(digest);
}

async function sha256HexBytes(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return hexFromArrayBuffer(digest);
}

function getOrCreateDeviceId(): string {
  const key = "esi_device_id";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const created =
    (crypto.randomUUID && crypto.randomUUID()) ||
    `device-${Math.random().toString(16).slice(2)}-${Date.now()}`;
  localStorage.setItem(key, created);
  return created;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function App() {
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);

  const [screen, setScreen] = useState<Screen>("signIn");
  const [token, setToken] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [folderLabel, setFolderLabel] = useState<string | null>(null);

  const [signInStatus, setSignInStatus] = useState("");
  const [pairingStatus, setPairingStatus] = useState("");
  const [commitStatus, setCommitStatus] = useState("");
  const [pairingCode, setPairingCode] = useState("");
  const [commitMessage, setCommitMessage] = useState("");
  const [snapshotHint, setSnapshotHint] = useState("");
  const [laneKey, setLaneKey] = useState("model");
  const [commits, setCommits] = useState<CommitRow[]>([]);
  const [commitBusy, setCommitBusy] = useState(false);

  const [desktopVersionLine, setDesktopVersionLine] = useState(
    "Latest on web: …"
  );
  const [appVersionLabel, setAppVersionLabel] = useState("Echo …");

  const folderPickerRef = useRef<HTMLInputElement>(null);
  const primaryFileRef = useRef<HTMLInputElement>(null);
  const previewFileRef = useRef<HTMLInputElement>(null);

  const [primaryFile, setPrimaryFile] = useState<File | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);

  const getWebBase = useCallback(async () => {
    try {
      return (await window.esiDesktopApi.getWebBaseUrl()) || "";
    } catch {
      return "";
    }
  }, []);

  const refreshDesktopInfo = useCallback(async () => {
    try {
      const info = await window.esiDesktopApi.getInfo();
      const version = info?.app?.version ?? null;
      const releaseDate = info?.app?.releaseDate ?? null;
      if (version) {
        setAppVersionLabel(`Echo ${version}`);
        setDesktopVersionLine(
          `Latest on web: ${version}${releaseDate ? ` · ${releaseDate}` : ""}`
        );
      } else {
        setAppVersionLabel("Echo …");
        setDesktopVersionLine("Latest on web: not published yet");
      }
    } catch {
      setAppVersionLabel("Echo …");
      setDesktopVersionLine("Latest on web: unavailable");
    }
  }, []);

  useEffect(() => {
    void refreshDesktopInfo();
  }, [refreshDesktopInfo]);

  const filesCountLabel = useMemo(() => {
    const n = (primaryFile ? 1 : 0) + (previewFile ? 1 : 0);
    if (n === 0) return "> 0 Files";
    if (n === 1) return "> 1 File";
    return "> 2 Files";
  }, [primaryFile, previewFile]);

  const pollForExchangeToken = useCallback(
    async ({
      key,
      intervalMs = 2000,
      timeoutMs = 300000,
    }: {
      key: string;
      intervalMs?: number;
      timeoutMs?: number;
    }) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        try {
          const res = await window.esiDesktopApi.exchangeAuth({
            exchange_key: key,
          });
          if (res?.token) return res;
        } catch {
          /* wait for finalize */
        }
        await sleep(intervalMs);
      }
      throw new Error("Timed out waiting for desktop auth exchange");
    },
    []
  );

  const handleStartSignIn = useCallback(async () => {
    setSignInStatus("Generating desktop exchange key…");

    const exchangeKeyBytes = crypto.getRandomValues(new Uint8Array(32));
    const key = Array.from(exchangeKeyBytes)
      .map((b) => String.fromCharCode(b))
      .join("");

    const exchangeKeyHash = await sha256HexString(key);

    setSignInStatus("Starting sign-in handoff…");
    const startRes = await window.esiDesktopApi.startAuth({
      device_id: deviceId,
      exchange_key_hash: exchangeKeyHash,
    });

    const authUrl = startRes.authUrl ?? startRes.auth_url;
    if (!authUrl) {
      setSignInStatus("Sign-in failed: no auth URL returned.");
      return;
    }

    setSignInStatus("Open browser to complete sign-in. Waiting…");
    await window.esiDesktopApi.openExternal(authUrl);

    try {
      const res = await pollForExchangeToken({ key });
      setToken(res.token ?? null);
      setSignInStatus("Signed in. Pair your project below.");
      setScreen("pairing");
    } catch (e: unknown) {
      setSignInStatus(
        `Sign-in failed: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }, [deviceId, pollForExchangeToken]);

  const handleClaimPairing = useCallback(async () => {
    const code = pairingCode.trim();
    if (!code) {
      setPairingStatus("Enter a pairing code first.");
      return;
    }

    setPairingStatus("Claiming pairing code…");
    try {
      const input = folderPickerRef.current;
      let deviceName = "esi-desktop";
      const files = input?.files;
      if (files && files.length > 0) {
        const maybeRel = files[0].webkitRelativePath || files[0].name || "";
        const firstSegment = String(maybeRel).split("/")[0];
        if (firstSegment) deviceName = firstSegment.slice(0, 80);
      }

      const res = await window.esiDesktopApi.claimPairing({
        token,
        pairing_code: code,
        device_name: deviceName,
        device_id: deviceId,
      });

      if (!res?.project_id) throw new Error("No project_id returned.");
      setProjectId(res.project_id);
      setPairingStatus(`Paired · project ${res.project_id}`);
      setPairingCode("");
      setScreen("commit");
    } catch (e: unknown) {
      setPairingStatus(
        `Pairing failed: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }, [deviceId, pairingCode, token]);

  const resetToSignIn = useCallback(() => {
    setToken(null);
    setProjectId(null);
    setFolderLabel(null);
    setPairingCode("");
    setCommitMessage("");
    setSnapshotHint("");
    setPrimaryFile(null);
    setPreviewFile(null);
    if (folderPickerRef.current) folderPickerRef.current.value = "";
    if (primaryFileRef.current) primaryFileRef.current.value = "";
    if (previewFileRef.current) previewFileRef.current.value = "";
    setCommitStatus("");
    setPairingStatus("");
    setSignInStatus("");
    setCommits([]);
    setScreen("signIn");
  }, []);

  const appendCommitToList = useCallback((message: string) => {
    const t = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    setCommits((prev) => [{ message, time: t }, ...prev]);
  }, []);

  const handleCreateCommit = useCallback(async () => {
    if (!projectId) {
      setCommitStatus("No project paired.");
      return;
    }
    const msg = commitMessage.trim();
    if (!msg) {
      setCommitStatus("Describe this moment first.");
      return;
    }
    if (!primaryFile) {
      setCommitStatus("Choose a primary file (📄).");
      return;
    }

    setCommitBusy(true);
    setCommitStatus("Hashing files…");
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

      const form = new FormData();
      form.append("commit_message", msg);
      form.append("lane_key", laneKey);
      form.append("primary_file", primaryFile);
      form.append("primary_sha256", primaryHash);
      if (previewFile) {
        form.append("preview_file", previewFile);
        form.append("preview_sha256", previewHash);
      }

      const base = await getWebBase();
      const url = `${base.replace(/\/+$/, "")}/api/projects/${projectId}/states`;

      setCommitStatus("Uploading…");
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: form,
      });

      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json?.error ?? "Commit upload failed");
      }

      setCommitStatus("Committed. Open View history to see it on the web.");
      appendCommitToList(msg);
      setCommitMessage("");
    } catch (e: unknown) {
      setCommitStatus(
        `Commit failed: ${e instanceof Error ? e.message : String(e)}`
      );
    } finally {
      setCommitBusy(false);
    }
  }, [
    appendCommitToList,
    commitMessage,
    getWebBase,
    laneKey,
    previewFile,
    primaryFile,
    projectId,
    token,
  ]);

  const onFolderPicked = useCallback(() => {
    const files = folderPickerRef.current?.files;
    if (files && files.length > 0) {
      const rel = files[0].webkitRelativePath || files[0].name || "";
      const seg = String(rel).split("/")[0];
      setFolderLabel(seg || null);
    }
  }, []);

  const openProjectOnWeb = useCallback(
    async (pathSuffix: string) => {
      const base = await getWebBase();
      if (!base) return;
      const clean = base.replace(/\/+$/, "");
      const url = pathSuffix ? `${clean}${pathSuffix}` : clean;
      await window.esiDesktopApi.openExternal(url);
    },
    [getWebBase]
  );

  const handleTileHistory = useCallback(async () => {
    if (projectId) {
      await openProjectOnWeb(`/projects/${projectId}`);
    } else {
      await openProjectOnWeb("/");
    }
  }, [openProjectOnWeb, projectId]);

  return (
    <div className="app-v2">
      <header className="titlebar">
        <div className="titlebar__drag-region" aria-hidden />
        <div className="titlebar__menus">
          <button
            type="button"
            className="titlebar__sidebar-btn"
            aria-label="Menu"
          >
            ☰
          </button>
          <nav className="titlebar__nav" aria-label="Quick nav">
            <span className="titlebar__nav-item">File</span>
            <span className="titlebar__nav-item">Edit</span>
            <span className="titlebar__nav-item">View</span>
          </nav>
        </div>
        <div className="titlebar__center">
          <div className="titlebar__search">Search esi…</div>
        </div>
        <div className="titlebar__tools">
          <div className="titlebar__tool-group">
            <button type="button" className="titlebar__tool" title="Layout">
              ▦
            </button>
            <button type="button" className="titlebar__tool" title="Panel">
              ⊞
            </button>
          </div>
        </div>
      </header>

      {screen !== "commit" ? (
        <main className="main-v2" style={{ position: "relative", flex: 1 }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 24,
              background: "rgba(10,10,11,0.72)",
              backdropFilter: "blur(8px)",
              zIndex: 20,
            }}
          >
            <div className="card auth-hero" style={{ maxWidth: 440, width: "100%" }}>
              <div className="auth-hero__header">
                <div>
                  <h2>{screen === "signIn" ? "Sign in" : "Pair project"}</h2>
                </div>
                <span className="status-pill">{screen === "signIn" ? "Step 1" : "Step 2"}</span>
              </div>

              {screen === "signIn" ? (
                <>
                  <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--esi-text-muted)" }}>
                    Open your browser to complete sign-in. Esi Desktop receives your token when you&apos;re done.
                  </p>
                  <div className="auth-steps">
                    <div className="auth-step active">
                      <strong>Browser</strong>
                      <span style={{ fontSize: 12, color: "var(--esi-text-muted)" }}>
                        Complete Harvard / Esi sign-in in the system browser.
                      </span>
                    </div>
                    <div className="auth-step">
                      <strong>Desktop</strong>
                      <span style={{ fontSize: 12, color: "var(--esi-text-muted)" }}>
                        This window will advance automatically.
                      </span>
                    </div>
                  </div>
                  <div className="row" style={{ marginTop: 16 }}>
                    <button type="button" className="button" onClick={handleStartSignIn}>
                      Start sign-in
                    </button>
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => void refreshDesktopInfo()}
                    >
                      Check latest
                    </button>
                  </div>
                  {signInStatus ? (
                    <p style={{ marginTop: 12, fontSize: 11, color: "var(--esi-text-muted)" }}>
                      {signInStatus}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--esi-text-muted)" }}>
                    Paste the pairing code from the Esi web app.
                  </p>
                  <div className="field">
                    <label htmlFor="pairingCodeInput">Pairing code</label>
                    <input
                      id="pairingCodeInput"
                      value={pairingCode}
                      onChange={(e) => setPairingCode(e.target.value)}
                      placeholder="Pairing code"
                      autoComplete="off"
                    />
                  </div>
                  <div className="row">
                    <button type="button" className="button" onClick={handleClaimPairing}>
                      Claim pairing
                    </button>
                    <button type="button" className="button ghost" onClick={resetToSignIn}>
                      Sign out
                    </button>
                  </div>
                  {pairingStatus ? (
                    <p style={{ marginTop: 12, fontSize: 11, color: "var(--esi-text-muted)" }}>
                      {pairingStatus}
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div
            className="project-v2 project-v2--split"
            style={{ flex: 1, minHeight: 0, opacity: 0.35, pointerEvents: "none" }}
            aria-hidden
          >
            <div className="project-v2__left-panel project-v2__composer">
              <div className="project-v2__left-header">
                <div className="project-v2__left-heading">
                  <span className="project-v2__left-title">esi</span>
                  <span className="project-v2__left-subtitle">Preview</span>
                </div>
              </div>
            </div>
          </div>
        </main>
      ) : (
        <main className="main-v2 main-v2--commit-workspace" style={{ flex: 1, minHeight: 0 }}>
          <div className="commit-workspace-bar">
            <div className="commit-workspace-bar__breadcrumb">
              <span className="commit-workspace-bar__name">esi</span>
              <span className="commit-workspace-bar__dot">›</span>
              <span className="commit-workspace-bar__meta">Project {projectId}</span>
            </div>
          </div>

          <div className="project-v2 project-v2--split" style={{ flex: 1, minHeight: 0 }}>
            <div className="project-v2__left-panel project-v2__composer">
              <div className="project-v2__left-header">
                <div className="project-v2__left-heading">
                  <span className="project-v2__left-title">local #1</span>
                  <span className="project-v2__left-subtitle">Commit workspace</span>
                </div>
                <div className="project-v2__left-actions">
                  <button
                    type="button"
                    className="project-v2__icon-btn"
                    title="Sign out"
                    onClick={resetToSignIn}
                  >
                    ⎋
                  </button>
                </div>
              </div>

              <div className="project-v2__composer-topbar">
                <button type="button" className="project-v2__composer-files-toggle">
                  <span className="project-v2__composer-chevron project-v2__composer-chevron--open">
                    ›
                  </span>
                  {filesCountLabel}
                </button>
                <div className="project-v2__composer-topbar-actions">
                  <button type="button" className="project-v2__composer-link" tabIndex={-1}>
                    Undo All
                  </button>
                  <button type="button" className="project-v2__composer-link" tabIndex={-1}>
                    Keep All
                  </button>
                  <button type="button" className="project-v2__composer-review" tabIndex={-1}>
                    Review
                  </button>
                </div>
              </div>

              <div className="project-v2__composer-file-list">
                {primaryFile ? (
                  <div className="project-v2__composer-file-row">📄 {primaryFile.name}</div>
                ) : null}
                {previewFile ? (
                  <div className="project-v2__composer-file-row">🖼 {previewFile.name}</div>
                ) : null}
                {!primaryFile && !previewFile ? (
                  <p className="project-v2__composer-file-empty">No files attached yet.</p>
                ) : null}
              </div>

              <div className="project-v2__composer-scroll">
                <div className="project-v2__history-area--composer project-v2__placeholder">
                  <p className="project-v2__composer-hint">
                    {snapshotHint.trim()
                      ? snapshotHint
                      : "Describe this design moment — it becomes an immutable snapshot on the web."}
                  </p>
                </div>
              </div>

              <div className="project-v2__composer-dock">
                <div className="project-v2__composer-box-wrap">
                  <div className="project-v2__composer-box">
                    <div className="project-v2__composer-input-shell">
                      <textarea
                        className="project-v2__composer-textarea"
                        placeholder="Describe this moment…"
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        rows={3}
                      />
                    </div>
                    <div className="project-v2__composer-toolbar">
                      <div className="project-v2__composer-pills">
                        <div className="project-v2__pill-wrap">
                          <button
                            type="button"
                            className="project-v2__pill project-v2__pill--version"
                            onClick={() => folderPickerRef.current?.click()}
                          >
                            <span className="project-v2__pill-folder">📁</span>
                            <span className="project-v2__pill-text">
                              {folderLabel || "Choose folder"}
                            </span>
                            <span className="project-v2__pill-chevron">▾</span>
                          </button>
                        </div>
                        <span className="project-v2__selector project-v2__selector--version">
                          Lane:{" "}
                          <select
                            value={laneKey}
                            onChange={(e) => setLaneKey(e.target.value)}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "inherit",
                              font: "inherit",
                            }}
                          >
                            <option value="model">model</option>
                            <option value="drawings">drawings</option>
                            <option value="presentation">presentation</option>
                            <option value="other">other</option>
                          </select>
                        </span>
                      </div>
                      <div className="project-v2__composer-toolbar-right">
                        <span
                          className="project-v2__pill"
                          style={{ cursor: "default", maxWidth: 200 }}
                          title="Web app version"
                        >
                          {appVersionLabel}
                        </span>
                        <button
                          type="button"
                          className="project-v2__toolbar-icon"
                          title="Refresh version"
                          onClick={() => void refreshDesktopInfo()}
                        >
                          ↻
                        </button>
                        <button
                          type="button"
                          className="project-v2__toolbar-icon"
                          title="Primary file"
                          onClick={() => primaryFileRef.current?.click()}
                        >
                          📄
                        </button>
                        <button
                          type="button"
                          className="project-v2__toolbar-icon"
                          title="Preview"
                          onClick={() => previewFileRef.current?.click()}
                        >
                          🖼
                        </button>
                        <button
                          type="button"
                          className="project-v2__composer-submit"
                          title="Commit"
                          disabled={
                            commitBusy || !commitMessage.trim() || !primaryFile
                          }
                          onClick={() => void handleCreateCommit()}
                        >
                          {commitBusy ? (
                            <span className="project-v2__composer-submit-spinner" />
                          ) : (
                            "↑"
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="project-v2__composer-usage">
                  <span className="project-v2__composer-usage-icon">ⓘ</span>
                  <span>
                    Commits upload to the web timeline for this project. Use Preview for an optional
                    thumbnail.
                  </span>
                </div>
                {commitStatus ? (
                  <p style={{ padding: "0 12px 8px", fontSize: 11, color: "var(--cursor-text-muted)" }}>
                    {commitStatus}
                  </p>
                ) : null}
              </div>

              <div className="project-v2__statusbar">
                <div className="project-v2__statusbar-left">
                  <span>{commits.length} moment{commits.length === 1 ? "" : "s"} this session</span>
                  <span className="project-v2__statusbar-sep" />
                  <span className="project-v2__statusbar-branch">lane</span>
                  <span className="project-v2__statusbar-sep" />
                  <span>{laneKey}</span>
                </div>
                <div className="project-v2__statusbar-right">
                  <span className="project-v2__statusbar-project" title={projectId ?? ""}>
                    {projectId ? `project ${projectId.slice(0, 8)}…` : "—"}
                  </span>
                </div>
              </div>

              <input
                ref={primaryFileRef}
                type="file"
                hidden
                accept=".3dm,.ai,.psd,.indd,.pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  setPrimaryFile(e.target.files?.[0] ?? null);
                }}
              />
              <input
                ref={previewFileRef}
                type="file"
                hidden
                accept=".png,.jpg,.jpeg,.pdf"
                onChange={(e) => {
                  setPreviewFile(e.target.files?.[0] ?? null);
                }}
              />
            </div>

            <div className="project-v2__right-panel">
              <div className="project-v2__right-content">
                <div className="project-v2__logo">esi</div>
                <div className="project-v2__subtitle">Project</div>

                <div className="project-v2__timeline-visual">
                  <div className="project-v2__timeline-line">
                    <span className="project-v2__timeline-dot" />
                    <span className="project-v2__timeline-dot" />
                    <span className="project-v2__timeline-dot" />
                    <span className="project-v2__timeline-dot" />
                    <span className="project-v2__timeline-dot project-v2__timeline-dot--now" />
                  </div>
                  <div className="project-v2__timeline-labels">
                    <span>Aug</span>
                    <span>Sep</span>
                    <span>Oct</span>
                    <span>Nov</span>
                    <span className="project-v2__timeline-now">NOW</span>
                  </div>
                </div>

                <div className="project-v2__actions-grid">
                  <button
                    type="button"
                    className="project-v2__action-card"
                    onClick={() => folderPickerRef.current?.click()}
                  >
                    <span style={{ fontSize: 22 }}>📁</span>
                    Link folder
                  </button>
                  <button
                    type="button"
                    className="project-v2__action-card"
                    onClick={() => void handleTileHistory()}
                  >
                    <span style={{ fontSize: 22 }}>⏱</span>
                    View history
                  </button>
                  <button
                    type="button"
                    className="project-v2__action-card"
                    onClick={() => previewFileRef.current?.click()}
                  >
                    <span style={{ fontSize: 22 }}>👁</span>
                    Preview
                  </button>
                </div>

                <div className="project-v2__recent">
                  <div className="project-v2__recent-title">Recent commits (this session)</div>
                  {commits.length === 0 ? (
                    <div className="project-v2__recent-empty">
                      No commits yet. Describe a moment and press ↑ to upload.
                    </div>
                  ) : (
                    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                      {commits.map((c, i) => (
                        <li key={`${c.time}-${i}`} className="project-v2__recent-item">
                          <span
                            className="project-v2__recent-name"
                            dangerouslySetInnerHTML={{
                              __html: `${escapeHtml(c.message)} · ${escapeHtml(c.time)}`,
                            }}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="field" style={{ width: "100%", marginTop: 16 }}>
                  <label htmlFor="snapshotArea">Snapshot note (local)</label>
                  <textarea
                    id="snapshotArea"
                    rows={3}
                    value={snapshotHint}
                    onChange={(e) => setSnapshotHint(e.target.value)}
                    placeholder="Optional longer note for your draft…"
                  />
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      <footer className="project-v2__statusbar" style={{ flexShrink: 0 }}>
        <div className="project-v2__statusbar-left">
          <span className="project-v2__statusbar-count">
            {commits.length} moment{commits.length === 1 ? "" : "s"} on timeline
          </span>
          <span className="project-v2__statusbar-sep" />
          <span>
            {folderLabel ? `Folder: ${folderLabel}` : "Link a folder to commit files"}
          </span>
        </div>
        <div style={{ fontSize: 11, color: "var(--cursor-text-muted)" }}>{desktopVersionLine}</div>
        <div className="project-v2__statusbar-right">
          <span className="project-v2__statusbar-branch">⎇ {laneKey}</span>
          <button
            type="button"
            className="button ghost"
            style={{ fontSize: 11, padding: "4px 10px" }}
            onClick={resetToSignIn}
            disabled={!token}
          >
            Sign out
          </button>
        </div>
      </footer>

      <input
        ref={folderPickerRef}
        type="file"
        hidden
        multiple
        {...({ webkitdirectory: "" } as Record<string, string>)}
        onChange={onFolderPicked}
      />
    </div>
  );
}

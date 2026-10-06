/**
 * Browser helper: download exact CAD for a Chronicle frame (state primary or GOS sheet).
 * Click-time tip-cad readiness is the unlock gate (not stale frame.canDownload).
 * Also pulls vault-bind companion so Fork / dual-laptop OooConnect can rejoin.
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { tipCadBlockedMessage } from "@/lib/ooo/tip-cad-pointer";

type GosMaterializeResponse = {
  ok?: boolean;
  error?: string;
  original_filename?: string | null;
  assemble?: string;
  chunks?: Array<{ index: number; signed_url: string; byte_size: number }>;
};

export type TipCadLiveReadiness = {
  tip_ready: boolean;
  tip_state_id: string | null;
  tip_filename: string | null;
  project_id: string | null;
  ooo_vault_id: string | null;
  reason: string;
};

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function downloadGosSheetExact(vaultId: string, momentId: string, fallbackName: string) {
  const res = await fetch("/api/gos/materialize", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vault_id: vaultId, moment_id: momentId }),
  });
  const data = (await res.json().catch(() => ({}))) as GosMaterializeResponse;
  if (!res.ok) {
    throw new Error(data.error || "Could not materialize exact CAD");
  }
  if (data.assemble !== "concat_chunks_in_index_order" || !data.chunks?.length) {
    throw new Error(
      "This moment is host-delta geometry. Open Exact in CAD (Land) instead of browser download.",
    );
  }
  const ordered = [...data.chunks].sort((a, b) => a.index - b.index);
  const parts: ArrayBuffer[] = [];
  let total = 0;
  for (const chunk of ordered) {
    const partRes = await fetch(chunk.signed_url);
    if (!partRes.ok) {
      throw new Error(`Missing CAD piece ${chunk.index + 1}/${ordered.length}`);
    }
    const buf = await partRes.arrayBuffer();
    total += buf.byteLength;
    parts.push(buf);
  }
  if (!total) {
    throw new Error("Downloaded CAD file was empty");
  }
  const filename =
    String(data.original_filename || fallbackName || "sheet.bin").trim() || "sheet.bin";
  triggerBlobDownload(new Blob(parts, { type: "application/octet-stream" }), filename);
}

/** Live tip CAD readiness for a vault project (click-time / banner). */
export async function fetchTipCadReadiness(projectId: string): Promise<TipCadLiveReadiness> {
  const pid = projectId.trim();
  if (!pid) {
    return {
      tip_ready: false,
      tip_state_id: null,
      tip_filename: null,
      project_id: null,
      ooo_vault_id: null,
      reason: "project_missing",
    };
  }
  const res = await fetch(`/api/projects/${encodeURIComponent(pid)}/ooo/tip-cad`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    return {
      tip_ready: false,
      tip_state_id: null,
      tip_filename: null,
      project_id: pid,
      ooo_vault_id: null,
      reason: res.status === 404 ? "project_missing" : "no_tip_on_project",
    };
  }
  const tipStateId = String(data.tip_state_id || data.tipStateId || "").trim() || null;
  const tipReady = Boolean(data.tip_ready ?? data.tipReady) && Boolean(tipStateId);
  return {
    tip_ready: tipReady,
    tip_state_id: tipStateId,
    tip_filename: String(data.tip_filename || data.tipFilename || "").trim() || null,
    project_id: String(data.project_id || data.projectId || pid).trim() || pid,
    ooo_vault_id:
      String(data.ooo_vault_id || data.oooVaultId || data.vaultId || "").trim() || null,
    reason: String(data.reason || (tipReady ? "ready" : "no_tip_on_project")),
  };
}

function ensureBrowserCadFilename(name: string | null | undefined): string {
  const raw = String(name || "").trim().replace(/[/\\?%*:|"<>]/g, "_") || "tip.3dm";
  if (/\.[a-z0-9]{2,8}$/i.test(raw)) return raw;
  return `${raw}.3dm`;
}

/** Force CAD bytes + filename via blob (signed-URL Content-Disposition alone lost .3dm). */
async function downloadStateExactCad(stateId: string): Promise<string> {
  const metaRes = await fetch(`/api/states/${encodeURIComponent(stateId)}/download?format=json`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  const meta = (await metaRes.json().catch(() => ({}))) as {
    url?: string;
    filename?: string;
    error?: string;
    byte_size?: number | null;
    byteSize?: number | null;
  };
  if (!metaRes.ok || !meta.url) {
    throw new Error(meta.error || "Download not available");
  }
  const declared =
    meta.byte_size != null
      ? Number(meta.byte_size)
      : meta.byteSize != null
        ? Number(meta.byteSize)
        : null;
  if (declared === 0) {
    throw new Error("Downloaded CAD file was empty");
  }
  const filename = ensureBrowserCadFilename(meta.filename);
  const fileRes = await fetch(meta.url);
  if (!fileRes.ok) {
    throw new Error("Could not fetch exact CAD bytes");
  }
  const blob = await fileRes.blob();
  if (!blob.size) {
    throw new Error("Downloaded CAD file was empty");
  }
  triggerBlobDownload(blob, filename);
  return filename;
}

async function downloadProjectVaultBind(projectId: string, tipFilename: string): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/vault-package`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) return;
  const data = (await res.json().catch(() => ({}))) as { vault_bind?: Record<string, unknown> | null };
  if (!data.vault_bind) return;
  const sidecar = `${ensureBrowserCadFilename(tipFilename)}.ooo.json`;
  triggerBlobDownload(
    new Blob([JSON.stringify(data.vault_bind, null, 2) + "\n"], { type: "application/json" }),
    sidecar,
  );
}

/** Companion vault bind for Fork / dual-laptop OooConnect (place next to the .3dm). */
async function downloadVaultBindCompanion(stateId: string, tipFilename: string): Promise<void> {
  const res = await fetch(
    `/api/states/${encodeURIComponent(stateId)}/download?format=vault-bind`,
    { method: "GET", credentials: "include", cache: "no-store" },
  );
  if (!res.ok) return; // Bind optional; CAD is the critical file.
  const text = await res.text();
  if (!text.trim()) return;
  const sidecar = `${ensureBrowserCadFilename(tipFilename)}.ooo.json`;
  triggerBlobDownload(new Blob([text], { type: "application/json" }), sidecar);
}

async function downloadStateWithVaultBind(stateId: string): Promise<void> {
  const filename = await downloadStateExactCad(stateId);
  // Second file: tip.3dm.ooo.json (browser Downloads). Desk prefers format=json + sidecar write.
  window.setTimeout(() => {
    void downloadVaultBindCompanion(stateId, filename);
  }, 400);
}

/**
 * Download the exact host file for this Chronicle frame (.3dm, .ai, …).
 * Prefer frame state / GOS; if blocked, resolve tip CAD at click time for the vault.
 */
export async function downloadChronicleExactCad(
  frame: PublicChronicleFrame,
  projectId?: string,
): Promise<void> {
  if (frame.downloadKind === "gos_sheet" && frame.gosMomentId && frame.gosVaultId) {
    const name = frame.downloadFilename || frame.filename || "sheet.bin";
    await downloadGosSheetExact(
      frame.gosVaultId,
      frame.gosMomentId,
      name,
    );
    const pid = (projectId || "").trim();
    if (pid) {
      window.setTimeout(() => {
        void downloadProjectVaultBind(pid, name);
      }, 400);
    }
    return;
  }

  if (frame.canDownload) {
    const stateId = frame.stateId?.trim();
    if (stateId) {
      await downloadStateWithVaultBind(stateId);
      return;
    }
  }

  const pid = (projectId || "").trim();
  if (pid) {
    const readiness = await fetchTipCadReadiness(pid);
    if (readiness.tip_ready && readiness.tip_state_id) {
      await downloadStateWithVaultBind(readiness.tip_state_id);
      return;
    }
    const host = frame.openInCadLabel?.replace(/^Open in\s+/i, "") || "CAD";
    throw new Error(tipCadBlockedMessage(host, readiness.reason as "no_tip_on_project"));
  }

  const host = frame.openInCadLabel?.replace(/^Open in\s+/i, "") || "CAD";
  throw new Error(
    tipCadBlockedMessage(host, frame.tipCadBlockedReason ?? "no_tip_on_project"),
  );
}

/**
 * Open-in-CAD on web: hand off to Desk via esi:// (real Open).
 * Browsers cannot launch Rhino; Download exact remains the save-to-disk action.
 */
export async function openChronicleInCad(
  frame: PublicChronicleFrame,
  projectId?: string,
): Promise<string> {
  const host = frame.openInCadLabel?.replace(/^Open in\s+/i, "") || "your CAD app";
  const pid = (projectId || "").trim();

  let stateId =
    frame.canDownload && frame.stateId && !String(frame.stateId).startsWith("local")
      ? String(frame.stateId).trim()
      : "";

  if ((!stateId || stateId.startsWith("gos:")) && pid) {
    const readiness = await fetchTipCadReadiness(pid);
    if (readiness.tip_ready && readiness.tip_state_id) {
      stateId = readiness.tip_state_id;
    } else {
      throw new Error(tipCadBlockedMessage(host, readiness.reason as "no_tip_on_project"));
    }
  }

  if (!pid || !stateId) {
    throw new Error(tipCadBlockedMessage(host, frame.tipCadBlockedReason ?? "no_tip_on_project"));
  }

  const deskUrl =
    `esi://chronicle/open?project=${encodeURIComponent(pid)}` +
    `&state=${encodeURIComponent(stateId)}&open=1`;

  try {
    const a = document.createElement("a");
    a.href = deskUrl;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    // Custom protocol may be blocked; message still guides the user.
  }

  return (
    `Opening in Desk for ${host}. If Desk did not come forward, install or update Desk, ` +
    `then use Download exact and open the .3dm (Connect (dc) after).`
  );
}

type VaultPackageSheet = {
  filename?: string;
  download_url?: string | null;
  source?: string;
  byte_size?: number | null;
};

type VaultPackageManifest = {
  title?: string;
  folder_name?: string;
  empty?: boolean;
  sheets?: VaultPackageSheet[];
  warnings?: string[];
  error?: string;
  vault_bind?: Record<string, unknown> | null;
};

/**
 * Web Download vault: fetch tip CAD sheets from the package manifest.
 * Prefer Desk for large vaults / full folder bind (.ooo/).
 */
export async function downloadVaultPackage(projectId: string): Promise<string> {
  const pid = (projectId || "").trim();
  if (!pid) throw new Error("Vault required");

  const res = await fetch(
    `/api/projects/${encodeURIComponent(pid)}/vault-package?lane_key=main`,
    { method: "GET", credentials: "include", cache: "no-store" },
  );
  const manifest = (await res.json().catch(() => ({}))) as VaultPackageManifest;
  if (!res.ok) {
    throw new Error(manifest.error || "Vault package not available");
  }
  if (manifest.empty || !manifest.sheets?.length) {
    return "Vault folder has no tip sheets yet. Seal once in Rhino, then Download vault again. Prefer Desk Download vault for the full folder + .ooo bind.";
  }

  let saved = 0;
  let skipped = 0;
  let firstFilename = "";
  for (const sheet of manifest.sheets) {
    const url = String(sheet.download_url || "").trim();
    const name = String(sheet.filename || "tip.3dm").trim() || "tip.3dm";
    if (!firstFilename) firstFilename = name;
    if (!url) {
      skipped += 1;
      continue;
    }
    if (sheet.byte_size === 0) {
      skipped += 1;
      continue;
    }
    const fileRes = await fetch(url);
    if (!fileRes.ok) {
      skipped += 1;
      continue;
    }
    const blob = await fileRes.blob();
    if (!blob.size) {
      skipped += 1;
      continue;
    }
    triggerBlobDownload(blob, name);
    saved += 1;
    // Stagger browser download prompts.
    await new Promise((r) => window.setTimeout(r, 350));
  }

  const bind = manifest.vault_bind;
  if (bind && typeof bind === "object" && String(bind.vault_id || "").trim()) {
    const sidecar = `${ensureBrowserCadFilename(firstFilename || "tip.3dm")}.ooo.json`;
    triggerBlobDownload(
      new Blob([JSON.stringify(bind, null, 2) + "\n"], { type: "application/json" }),
      sidecar,
    );
  }

  const warn = manifest.warnings?.[0] ? ` ${manifest.warnings[0]}` : "";
  return (
    `Downloaded ${saved} tip sheet(s)` +
    (skipped ? `, ${skipped} skipped` : "") +
    ` for ${manifest.title || "vault"}.` +
    ` Keep the .ooo.json beside the CAD file, then Connect in Doud.` +
    warn
  );
}

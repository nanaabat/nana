/**
 * Browser helper: download exact CAD for a Chronicle frame (state primary or GOS sheet).
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

type GosMaterializeResponse = {
  ok?: boolean;
  error?: string;
  original_filename?: string | null;
  assemble?: string;
  chunks?: Array<{ index: number; signed_url: string; byte_size: number }>;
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
  for (const chunk of ordered) {
    const partRes = await fetch(chunk.signed_url);
    if (!partRes.ok) {
      throw new Error(`Missing CAD piece ${chunk.index + 1}/${ordered.length}`);
    }
    parts.push(await partRes.arrayBuffer());
  }
  const filename =
    String(data.original_filename || fallbackName || "sheet.bin").trim() || "sheet.bin";
  triggerBlobDownload(new Blob(parts, { type: "application/octet-stream" }), filename);
}

/** Download the exact host file for this Chronicle frame (.3dm, .ai, …). */
export async function downloadChronicleExactCad(frame: PublicChronicleFrame): Promise<void> {
  if (!frame.canDownload) {
    throw new Error(
      "Exact CAD is not stored on web for this History step. Seal a tip file, commit the sheet, or Land in Rhino.",
    );
  }

  if (frame.downloadKind === "gos_sheet" && frame.gosMomentId && frame.gosVaultId) {
    await downloadGosSheetExact(
      frame.gosVaultId,
      frame.gosMomentId,
      frame.downloadFilename || frame.filename || "sheet.bin",
    );
    return;
  }

  // state_primary (and default): signed URL forces Content-Disposition with original name
  const stateId = frame.stateId?.trim();
  if (!stateId) {
    throw new Error("No state linked to this moment");
  }
  window.open(`/api/states/${stateId}/download`, "_blank", "noopener,noreferrer");
}

/**
 * Open-in-CAD path for web: download exact bytes when available, else guide Land in host.
 * Browsers cannot launch Rhino with geometry; Desktop/Rhino History can.
 */
export async function openChronicleInCad(frame: PublicChronicleFrame): Promise<string> {
  if (frame.canDownload) {
    await downloadChronicleExactCad(frame);
    const name = frame.downloadFilename || frame.filename || "the CAD file";
    const host = frame.openInCadLabel?.replace(/^Open in\s+/i, "") || "your CAD app";
    return `Saved ${name}. Open it in ${host} (Desktop can open the linked folder file for you).`;
  }

  const host = frame.openInCadLabel?.replace(/^Open in\s+/i, "") || "CAD";
  throw new Error(
    `No exact file for this History moment yet. In ${host}: Save or Seal that tip while connected — Download attaches to that moment (and Seal tips). Intermediate command rows still Land in the host for exact geometry.`,
  );
}

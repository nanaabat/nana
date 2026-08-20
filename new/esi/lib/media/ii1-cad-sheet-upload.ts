"use client";

import { ii1SheetKeyFromFilename } from "@/lib/ii1/cad-sheet-key";

const MAX_SHEET_BYTES = 80 * 1024 * 1024;

function hexFromBuffer(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return hexFromBuffer(digest);
}

function apiMessage(data: Record<string, unknown>, fallback: string): string {
  if (typeof data.error === "string" && data.error.trim()) return data.error;
  if (typeof data.message === "string" && data.message.trim()) return data.message;
  return fallback;
}

/**
 * Put a CAD sheet on a vault (CAS then tip-cad). Does not Land geometry.
 * Fork of the linked post copies this vault, including the sheet.
 */
export async function uploadIi1CadSheet(input: {
  projectId: string;
  file: File;
}): Promise<{ sheetKey: string }> {
  if (input.file.size <= 0) throw new Error("Pick a CAD file to upload.");
  if (input.file.size > MAX_SHEET_BYTES) {
    throw new Error("Sheet must be 80 MB or smaller. Larger files Seal from Rhino.");
  }

  const sheetKey = ii1SheetKeyFromFilename(input.file.name);
  const sha256 = await sha256Hex(input.file);
  const mime = input.file.type || "application/octet-stream";

  const presignRes = await fetch("/api/cas/presign", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project_id: input.projectId,
      hash_algo: "sha256",
      blob_hash: sha256,
      byte_size: input.file.size,
      mime_type: mime,
    }),
  });
  const presign = (await presignRes.json().catch(() => ({}))) as Record<string, unknown>;
  if (!presignRes.ok) {
    throw new Error(apiMessage(presign, "Could not open a CAD upload slot"));
  }

  if (!presign.exists) {
    const signedUrl = typeof presign.signedUrl === "string" ? presign.signedUrl : "";
    if (!signedUrl) throw new Error("Could not open a CAD upload slot");
    const put = await fetch(signedUrl, {
      method: "PUT",
      headers: { "Content-Type": mime },
      body: input.file,
    });
    if (!put.ok) throw new Error(`CAD upload failed (${put.status})`);
  }

  const completeRes = await fetch("/api/cas/complete", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project_id: input.projectId,
      hash_algo: "sha256",
      blob_hash: sha256,
      byte_size: input.file.size,
      mime_type: mime,
      filename: sheetKey,
    }),
  });
  if (!completeRes.ok) {
    const data = (await completeRes.json().catch(() => ({}))) as Record<string, unknown>;
    throw new Error(apiMessage(data, "Could not register the CAD sheet"));
  }

  const tipRes = await fetch(`/api/projects/${encodeURIComponent(input.projectId)}/ooo/tip-cad`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sha256,
      byte_size: input.file.size,
      filename: sheetKey,
      commit_message: `II.I sheet ${sheetKey}`,
    }),
  });
  if (!tipRes.ok) {
    const data = (await tipRes.json().catch(() => ({}))) as Record<string, unknown>;
    throw new Error(apiMessage(data, "Could not link the CAD sheet"));
  }

  return { sheetKey };
}

"use client";

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function errorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string") {
    return (data as { error: string }).error;
  }
  if (data && typeof data === "object" && "message" in data && typeof (data as { message: unknown }).message === "string") {
    return (data as { message: string }).message;
  }
  return fallback;
}

/** Hash, CAS PUT, then tip-cad commit so the sheet Lands with Fork of this vault. */
export async function uploadIi1CadSheet(input: {
  projectId: string;
  file: File;
}): Promise<{ filename: string }> {
  const name = input.file.name.toLowerCase().endsWith(".3dm")
    ? input.file.name
    : `${input.file.name.replace(/\.[^.]+$/, "") || "sheet"}.3dm`;
  if (input.file.size <= 0) throw new Error("Pick a CAD sheet (.3dm) to upload.");

  const blobHash = await sha256Hex(input.file);
  const presignRes = await fetch("/api/cas/presign", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project_id: input.projectId,
      hash_algo: "sha256",
      blob_hash: blobHash,
      byte_size: input.file.size,
      mime_type: "application/octet-stream",
    }),
  });
  const presign = (await presignRes.json().catch(() => ({}))) as {
    exists?: boolean;
    signedUrl?: string;
    error?: string;
    message?: string;
  };
  if (!presignRes.ok) throw new Error(errorMessage(presign, "Could not prepare CAD upload"));

  if (!presign.exists) {
    const signedUrl = String(presign.signedUrl ?? "");
    if (!signedUrl) throw new Error("CAD upload slot missing signed URL");
    const put = await fetch(signedUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream" },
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
      blob_hash: blobHash,
      byte_size: input.file.size,
      filename: name,
      mime_type: "application/octet-stream",
    }),
  });
  const complete = await completeRes.json().catch(() => ({}));
  if (!completeRes.ok) throw new Error(errorMessage(complete, "Could not finish CAD upload"));

  const tipRes = await fetch(`/api/projects/${encodeURIComponent(input.projectId)}/ooo/tip-cad`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sha256: blobHash,
      byte_size: input.file.size,
      filename: name,
      commit_message: `II.I sheet ${name}`,
    }),
  });
  const tip = await tipRes.json().catch(() => ({}));
  if (!tipRes.ok) throw new Error(errorMessage(tip, "Could not bind CAD sheet to the vault"));
  return { filename: name };
}

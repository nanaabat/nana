/** Multipart fields for Git-like multi-file OOO commits (indexed other_0_*, other_1_*, …). */

export type OtherArtifactFormInput = {
  file?: File | null;
  sha256: string;
  sourceRelativePath?: string | null;
  hashAlgo?: "sha256" | null;
  byteSize?: number | null;
  filename?: string | null;
  mimeType?: string | null;
  allowMissingBlob?: boolean;
};

const MAX_OTHER = 48;

export function parseOtherArtifactsFromFormData(form: FormData): {
  otherArtifacts: OtherArtifactFormInput[];
  error: string | null;
} {
  const raw = form.get("other_count");
  const n = Math.min(MAX_OTHER, Math.max(0, parseInt(String(raw ?? "0"), 10) || 0));
  const otherArtifacts: OtherArtifactFormInput[] = [];
  for (let i = 0; i < n; i++) {
    const relRaw = String(form.get(`other_${i}_relative_path`) ?? "").replace(/\\/g, "/").trim();
    const rel =
      relRaw && !relRaw.includes("..") ? relRaw.replace(/^\/+/, "").slice(0, 500) : null;
    const sha = String(form.get(`other_${i}_sha256`) ?? "").trim().toLowerCase();
    const mode = String(form.get(`other_${i}_mode`) ?? "").trim().toLowerCase();
    const file = form.get(`other_${i}_file`);
    if (mode === "cas_ref") {
      const blobHash = String(form.get(`other_${i}_blob_hash`) ?? "").trim().toLowerCase();
      const byteSize = Number(form.get(`other_${i}_byte_size`) ?? 0) || 0;
      const filename = String(form.get(`other_${i}_filename`) ?? "").trim();
      const mimeType = String(form.get(`other_${i}_mime_type`) ?? "").trim();
      const allowMissing = String(form.get(`other_${i}_allow_missing_blob`) ?? "").trim() === "1";
      if (!blobHash) {
        return { otherArtifacts: [], error: `Invalid bundled artifact ${i}: CAS hash required` };
      }
      otherArtifacts.push({
        file: null,
        sha256: blobHash,
        sourceRelativePath: rel,
        hashAlgo: "sha256",
        byteSize: byteSize > 0 ? byteSize : null,
        filename: filename || null,
        mimeType: mimeType || null,
        allowMissingBlob: allowMissing,
      });
      continue;
    }
    if (!(file instanceof File) || file.size <= 0) {
      return { otherArtifacts: [], error: `Invalid bundled artifact ${i}: file required` };
    }
    if (!sha || sha === "pending") {
      return { otherArtifacts: [], error: `Invalid bundled artifact ${i}: sha256 required` };
    }
    otherArtifacts.push({ file, sha256: sha, sourceRelativePath: rel });
  }
  return { otherArtifacts, error: null };
}

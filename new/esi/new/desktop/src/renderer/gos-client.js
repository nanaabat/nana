/**
 * GOS client for Esi Desk (Geometry Object Store).
 * Uses the same /api/gos/* flow as packages/gos-cli.
 * Exposes window.EsiGos for renderer.js.
 */
(function (global) {
  const CHUNK_DEFAULT = 4 * 1024 * 1024;
  const WHOLE_THRESHOLD = 64 * 1024 * 1024;

  function planChunks(totalSize) {
    const size = Number(totalSize);
    if (!Number.isFinite(size) || size <= 0) throw new Error("Invalid file size");
    if (size <= WHOLE_THRESHOLD) {
      return {
        chunk_size: null,
        chunks: [{ index: 0, offset: 0, length: size, kind: "sheet_whole" }],
      };
    }
    const chunks = [];
    let offset = 0;
    let index = 0;
    while (offset < size) {
      const length = Math.min(CHUNK_DEFAULT, size - offset);
      chunks.push({ index, offset, length, kind: "sheet_chunk" });
      offset += length;
      index += 1;
    }
    return { chunk_size: CHUNK_DEFAULT, chunks };
  }

  async function sha256Hex(buffer) {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  /**
   * @param {{ apiJson: Function, vaultId: string, bytes: ArrayBuffer, filename: string, sheetKey?: string, label?: string }} opts
   */
  async function sealSheet(opts) {
    const vaultId = String(opts.vaultId || "").trim();
    if (!vaultId) throw new Error("Select a vault first");
    if (!opts.apiJson) throw new Error("apiJson required");
    const bytes = opts.bytes;
    if (!bytes || !(bytes instanceof ArrayBuffer)) throw new Error("bytes ArrayBuffer required");
    const filename = String(opts.filename || "sheet.bin").trim() || "sheet.bin";
    const sheetKey = String(opts.sheetKey || filename).replace(/\\/g, "/").replace(/^\/+/, "");
    const label = String(opts.label || `Seal ${filename}`).trim() || `Seal ${filename}`;
    const totalSize = bytes.byteLength;
    const planned = planChunks(totalSize);
    const fileHash = await sha256Hex(bytes);
    const u8 = new Uint8Array(bytes);

    let uploadedBytes = 0;
    let reusedBytes = 0;
    const chunkRefs = [];

    for (const c of planned.chunks) {
      const slice = u8.subarray(c.offset, c.offset + c.length);
      const sliceBuf = slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength);
      const blobHash = await sha256Hex(sliceBuf);

      const has = await opts.apiJson("/api/gos/pieces/has", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vault_id: vaultId,
          blob_hash: blobHash,
          byte_size: c.length,
        }),
      });

      if (!has?.exists) {
        const pre = await opts.apiJson("/api/gos/pieces/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vault_id: vaultId,
            blob_hash: blobHash,
            byte_size: c.length,
            mime_type: "application/octet-stream",
          }),
        });
        if (!pre?.exists) {
          const putRes = await fetch(pre.signedUrl, {
            method: "PUT",
            headers: {
              "Content-Type": pre.mime_type || "application/octet-stream",
              ...(pre.token ? { Authorization: `Bearer ${pre.token}` } : {}),
            },
            body: sliceBuf,
          });
          if (!putRes.ok) {
            const t = await putRes.text().catch(() => "");
            throw new Error(`GOS upload chunk ${c.index} failed (${putRes.status}): ${t.slice(0, 120)}`);
          }
          await opts.apiJson("/api/gos/pieces/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              vault_id: vaultId,
              blob_hash: blobHash,
              byte_size: c.length,
              mime_type: "application/octet-stream",
            }),
          });
          uploadedBytes += c.length;
        } else {
          reusedBytes += c.length;
        }
      } else {
        reusedBytes += c.length;
      }

      chunkRefs.push({
        index: c.index,
        blob_hash: blobHash,
        byte_size: c.length,
        kind: c.kind,
      });
    }

    let parentMomentId = String(opts.parentMomentId || "").trim() || null;
    const laneKey = String(opts.laneKey || "main").trim() || "main";
    if (!parentMomentId) {
      try {
        const q = new URLSearchParams({
          vault_id: vaultId,
          sheet_key: sheetKey,
          lane_key: laneKey,
          head: "1",
        });
        const head = await opts.apiJson(`/api/gos/moments?${q.toString()}`, { method: "GET" });
        parentMomentId = head?.moment?.id || null;
      } catch {
        parentMomentId = null;
      }
    }

    const sealed = await opts.apiJson("/api/gos/seal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vault_id: vaultId,
        label,
        sheet_key: sheetKey,
        original_filename: filename,
        total_size: totalSize,
        chunk_size: planned.chunk_size,
        file_blob_hash: fileHash,
        chunks: chunkRefs,
        parent_moment_id: parentMomentId,
        lane_key: laneKey,
        mode: "sheet_file",
      }),
    });

    return {
      moment: sealed.moment,
      moment_id: sealed.moment?.id,
      file_bytes: totalSize,
      uploaded_bytes: uploadedBytes,
      reused_bytes: reusedBytes,
      file_blob_hash: fileHash,
      sheet_key: sheetKey,
      lane_key: sealed.moment?.lane_key || laneKey,
      concurrent: Boolean(sealed.concurrent),
      concurrent_message: sealed.message || null,
    };
  }

  /**
   * @param {{ apiJson: Function, vaultId: string, momentId?: string, sheetKey?: string }} opts
   * @returns {Promise<{ bytes: Uint8Array, filename: string, file_blob_hash: string, moment_id: string }>}
   */
  async function pullSheet(opts) {
    const vaultId = String(opts.vaultId || "").trim();
    if (!vaultId) throw new Error("Select a vault first");
    let momentId = String(opts.momentId || "").trim();
    const sheetKey = String(opts.sheetKey || "").trim();

    if (!momentId) {
      if (!sheetKey) throw new Error("momentId or sheetKey required");
      const q = new URLSearchParams({
        vault_id: vaultId,
        sheet_key: sheetKey,
        head: "1",
      });
      const head = await opts.apiJson(`/api/gos/moments?${q.toString()}`, { method: "GET" });
      momentId = head?.moment?.id || "";
      if (!momentId) throw new Error("No GOS head moment for that sheet");
    }

    const mat = await opts.apiJson("/api/gos/materialize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vault_id: vaultId, moment_id: momentId }),
    });

    const parts = [];
    for (const c of mat.chunks || []) {
      const res = await fetch(c.signed_url);
      if (!res.ok) throw new Error(`Download chunk ${c.index} failed (${res.status})`);
      parts.push(new Uint8Array(await res.arrayBuffer()));
    }
    let total = 0;
    for (const p of parts) total += p.byteLength;
    const out = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
      out.set(p, off);
      off += p.byteLength;
    }
    const got = await sha256Hex(out.buffer);
    if (got !== mat.file_blob_hash) {
      throw new Error(`GOS pull hash mismatch (expected ${mat.file_blob_hash}, got ${got})`);
    }
    return {
      bytes: out,
      filename: mat.original_filename || "sheet.bin",
      file_blob_hash: got,
      moment_id: momentId,
      total_size: mat.total_size,
    };
  }

  global.EsiGos = {
    planChunks,
    sealSheet,
    pullSheet,
    CHUNK_DEFAULT,
    WHOLE_THRESHOLD,
  };
})(typeof window !== "undefined" ? window : globalThis);

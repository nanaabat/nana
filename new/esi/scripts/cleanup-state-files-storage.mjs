#!/usr/bin/env node
/**
 * List state-files bucket objects, find orphans (not referenced in DB), delete them.
 *
 * Usage:
 *   node scripts/cleanup-state-files-storage.mjs --dry-run
 *   node scripts/cleanup-state-files-storage.mjs --execute
 *
 * Loads new/esi/.env.test.local for NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const BUCKET = "state-files";
const EXECUTE = process.argv.includes("--execute");
const DRY_RUN = !EXECUTE;

function loadEnvFile(path) {
  let content;
  try {
    content = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile(resolve(ROOT, ".env.test.local"));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.test.local");
  process.exit(1);
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function isFolder(entry) {
  return entry.metadata == null && entry.id == null;
}

async function listPrefix(prefix) {
  const out = [];
  let offset = 0;
  const limit = 1000;

  while (true) {
    const { data, error } = await admin.storage.from(BUCKET).list(prefix, {
      limit,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error(`list ${prefix || "/"}: ${error.message}`);

    if (!data?.length) break;

    for (const entry of data) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (isFolder(entry)) {
        out.push(...(await listPrefix(path)));
      } else {
        const size = Number(entry.metadata?.size ?? entry.metadata?.contentLength ?? 0);
        out.push({
          path,
          size: Number.isFinite(size) ? size : 0,
          updatedAt: entry.updated_at ?? entry.created_at ?? null,
        });
      }
    }

    if (data.length < limit) break;
    offset += limit;
  }

  return out;
}

async function fetchReferencedPaths() {
  const referenced = new Set();

  const addPath = (p) => {
    if (typeof p !== "string") return;
    const trimmed = p.trim();
    if (!trimmed || trimmed.startsWith("cas://")) return;
    referenced.add(trimmed);
  };

  const queries = [
    async () => {
      const { data, error } = await admin.from("state_files").select("storage_path");
      if (error) throw error;
      for (const row of data ?? []) addPath(row.storage_path);
    },
    async () => {
      const { data, error } = await admin.from("cas_objects").select("storage_path");
      if (error) throw error;
      for (const row of data ?? []) addPath(row.storage_path);
    },
    async () => {
      const { data, error } = await admin
        .from("ooo_events")
        .select("payload")
        .not("payload", "is", null);
      if (error) throw error;
      for (const row of data ?? []) {
        const payload = row.payload;
        if (payload && typeof payload === "object" && !Array.isArray(payload)) {
          addPath(payload.viewport_storage_path);
        }
      }
    },
    async () => {
      const { data, error } = await admin
        .from("ooo_staging_sets")
        .select("source_storage_path, target_storage_path");
      if (error) throw error;
      for (const row of data ?? []) {
        addPath(row.source_storage_path);
        addPath(row.target_storage_path);
      }
    },
  ];

  for (const run of queries) {
    try {
      await run();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[warn] DB query skipped: ${message.slice(0, 200)}`);
    }
  }

  return referenced;
}

function formatBytes(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)} MB`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} KB`;
  return `${n} B`;
}

async function removeBatch(paths) {
  const { data, error } = await admin.storage.from(BUCKET).remove(paths);
  if (error) throw new Error(`remove batch: ${error.message}`);
  return data ?? [];
}

async function main() {
  console.log(`Mode: ${DRY_RUN ? "DRY RUN" : "EXECUTE"}`);
  console.log(`Bucket: ${BUCKET}`);
  console.log(`Supabase: ${url}`);

  console.log("\nListing storage objects (recursive)…");
  const objects = await listPrefix("");
  console.log(`Found ${objects.length} files in storage.`);

  const totalBytes = objects.reduce((sum, o) => sum + o.size, 0);
  console.log(`Total listed size: ${formatBytes(totalBytes)}`);

  console.log("\nLoading referenced paths from database…");
  const referenced = await fetchReferencedPaths();
  console.log(`Referenced paths in DB: ${referenced.size}`);

  const orphans = objects.filter((o) => !referenced.has(o.path));
  orphans.sort((a, b) => b.size - a.size);

  const orphanBytes = orphans.reduce((sum, o) => sum + o.size, 0);
  console.log(`\nOrphan files: ${orphans.length} (${formatBytes(orphanBytes)})`);

  const top = orphans.slice(0, 25);
  if (top.length) {
    console.log("\nLargest orphans:");
    for (const o of top) {
      console.log(`  ${formatBytes(o.size).padStart(10)}  ${o.path}`);
    }
  }

  if (!orphans.length) {
    console.log("\nNothing to delete.");
    return;
  }

  if (DRY_RUN) {
    console.log("\nRe-run with --execute to delete orphan objects.");
    return;
  }

  console.log("\nDeleting orphans in batches of 100…");
  let deleted = 0;
  let deletedBytes = 0;
  const batchSize = 100;

  for (let i = 0; i < orphans.length; i += batchSize) {
    const batch = orphans.slice(i, i + batchSize).map((o) => o.path);
    const batchBytes = orphans.slice(i, i + batchSize).reduce((s, o) => s + o.size, 0);
    await removeBatch(batch);
    deleted += batch.length;
    deletedBytes += batchBytes;
    console.log(`  deleted ${deleted}/${orphans.length} (${formatBytes(deletedBytes)})`);
  }

  console.log(`\nDone. Removed ${deleted} files, ~${formatBytes(deletedBytes)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

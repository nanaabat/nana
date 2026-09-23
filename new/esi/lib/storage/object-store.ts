/**
 * Object store: every file Esi keeps (tip CAD, Seal stills, viewport PNGs, resumes,
 * lounge media, receipts, issue attachments) goes straight to AWS S3.
 *
 * The API mirrors the small slice of `supabase.storage.from(bucket)` the app used
 * (`upload`, `download`, `createSignedUrl(s)`, `createSignedUploadUrl`, `list`, `remove`)
 * so call sites swap `admin.storage.from(B)` for `objectStore(B)` and keep their
 * `{ data, error }` handling. `stat` is new: HEAD the object after a client PUT.
 *
 * Layout: `{ESI_OBJECT_STORE_S3_PREFIX}/{bucket}/{name}` in the II.I media bucket
 * (same bucket + IAM user as chronicle captures, `s3m:state-files/...`). Objects the
 * old Supabase Storage API wrote (pre 2026-08-20) were mirrored flat into
 * `esi-object-store-test` as `{bucket}/{name}` (no tenant, no version) on 2026-08-21;
 * `public.esi_object_index.legacy_version` (seeded from `storage.objects`) marks
 * the rows to read from there once `ESI_OBJECT_STORE_LEGACY_S3_BUCKET` is set and
 * IAM allows it. `ESI_OBJECT_STORE_LEGACY_S3_PREFIX` is an optional folder inside
 * that bucket (empty for the 2026-08-21 mirror).
 *
 * `ESI_OBJECT_STORE_MODE=supabase` keeps the old Storage API path for a rollback.
 */

import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { ii1MediaS3Bucket, ii1MediaS3Configured, ii1MediaS3Region } from "@/lib/media/ii1-s3-media";

export type ObjectStoreError = { message: string; statusCode?: string; name?: string };

export type ObjectStoreFile = {
  name: string;
  id: string | null;
  updated_at: string | null;
  created_at: string | null;
  last_accessed_at: string | null;
  metadata: Record<string, unknown> | null;
};

export type ObjectStoreResult<T> = { data: T | null; error: ObjectStoreError | null };

export type ObjectStoreUploadOptions = {
  contentType?: string;
  upsert?: boolean;
  cacheControl?: string;
};

export type ObjectStoreListOptions = {
  limit?: number;
  offset?: number;
  search?: string;
  sortBy?: { column?: string; order?: string };
};

export type ObjectStoreSignedUrlOptions = { download?: string | boolean };

export type ObjectStoreStat = {
  size: number;
  contentType: string;
  lastModified: string | null;
};

export type ObjectStoreBody = ArrayBuffer | ArrayBufferView | Blob | Buffer | string;

export interface ObjectStoreBucket {
  readonly bucket: string;
  upload(
    path: string,
    body: ObjectStoreBody,
    options?: ObjectStoreUploadOptions,
  ): Promise<ObjectStoreResult<{ path: string; fullPath: string }>>;
  download(path: string): Promise<ObjectStoreResult<Blob>>;
  createSignedUrl(
    path: string,
    expiresIn: number,
    options?: ObjectStoreSignedUrlOptions,
  ): Promise<ObjectStoreResult<{ signedUrl: string }>>;
  createSignedUrls(
    paths: string[],
    expiresIn: number,
  ): Promise<ObjectStoreResult<Array<{ path: string | null; signedUrl: string | null; error: string | null }>>>;
  createSignedUploadUrl(
    path: string,
    options?: { upsert?: boolean },
  ): Promise<ObjectStoreResult<{ signedUrl: string; token: string; path: string }>>;
  list(prefix?: string, options?: ObjectStoreListOptions): Promise<ObjectStoreResult<ObjectStoreFile[]>>;
  remove(paths: string[]): Promise<ObjectStoreResult<ObjectStoreFile[]>>;
  /** HEAD the object (S3 truth) and refresh the index. `data` is null when missing. */
  stat(path: string): Promise<ObjectStoreResult<ObjectStoreStat>>;
}

const INDEX_TABLE = "esi_object_index";
const SIGNED_PUT_SECONDS = 60 * 60 * 2;
const DEFAULT_LIST_LIMIT = 100;
const INDEX_PAGE = 1000;

export function objectStoreMode(): "s3" | "supabase" {
  const forced = (process.env.ESI_OBJECT_STORE_MODE ?? "").trim().toLowerCase();
  if (forced === "supabase") return "supabase";
  if (forced === "s3") return "s3";
  return objectStoreS3Bucket() && ii1MediaS3Configured() ? "s3" : "supabase";
}

export function objectStoreS3Bucket(): string {
  return (process.env.ESI_OBJECT_STORE_S3_BUCKET ?? "").trim() || ii1MediaS3Bucket();
}

function objectStoreRegion(): string {
  return (process.env.ESI_OBJECT_STORE_S3_REGION ?? "").trim() || ii1MediaS3Region();
}

function objectStorePrefix(): string {
  return (process.env.ESI_OBJECT_STORE_S3_PREFIX ?? "").trim().replace(/^\/+|\/+$/g, "");
}

/** Bucket holding the pre 2026-08-20 mirror. Legacy reads stay off until this is set. */
function legacyBucket(): string {
  return (process.env.ESI_OBJECT_STORE_LEGACY_S3_BUCKET ?? "").trim();
}

/** Optional folder inside the legacy bucket. The 2026-08-21 mirror is flat (empty). */
function legacyPrefix(): string {
  return (process.env.ESI_OBJECT_STORE_LEGACY_S3_PREFIX ?? "").trim().replace(/^\/+|\/+$/g, "");
}

function legacyEnabled(): boolean {
  return legacyBucket().length > 0;
}

function credentials(): { accessKeyId: string; secretAccessKey: string } {
  return {
    accessKeyId: (
      process.env.ESI_OBJECT_STORE_AWS_ACCESS_KEY_ID ??
      process.env.ESI_II1_MEDIA_AWS_ACCESS_KEY_ID ??
      process.env.AWS_ACCESS_KEY_ID ??
      ""
    ).trim(),
    secretAccessKey: (
      process.env.ESI_OBJECT_STORE_AWS_SECRET_ACCESS_KEY ??
      process.env.ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY ??
      process.env.AWS_SECRET_ACCESS_KEY ??
      ""
    ).trim(),
  };
}

let cachedClient: { key: string; client: S3Client } | null = null;

function s3(): S3Client {
  const creds = credentials();
  const region = objectStoreRegion();
  const key = `${region}|${creds.accessKeyId}`;
  if (cachedClient && cachedClient.key === key) return cachedClient.client;
  const client = new S3Client({ region, credentials: creds });
  cachedClient = { key, client };
  return client;
}

export function normalizeObjectPath(path: string): string {
  return String(path ?? "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/{2,}/g, "/");
}

export function objectStoreKey(bucket: string, name: string): string {
  const prefix = objectStorePrefix();
  return `${prefix ? `${prefix}/` : ""}${bucket}/${normalizeObjectPath(name)}`;
}

function legacyKey(bucket: string, name: string): string {
  const prefix = legacyPrefix();
  return `${prefix ? `${prefix}/` : ""}${bucket}/${normalizeObjectPath(name)}`;
}

function errorOf(e: unknown, fallback: string): ObjectStoreError {
  if (e && typeof e === "object") {
    const o = e as { message?: unknown; name?: unknown; $metadata?: { httpStatusCode?: number } };
    const status = o.$metadata?.httpStatusCode;
    return {
      message: typeof o.message === "string" && o.message ? o.message : fallback,
      name: typeof o.name === "string" ? o.name : undefined,
      statusCode: status ? String(status) : undefined,
    };
  }
  return { message: fallback };
}

function isNotFound(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const o = e as { name?: unknown; Code?: unknown; $metadata?: { httpStatusCode?: number } };
  const name = typeof o.name === "string" ? o.name : "";
  const code = typeof o.Code === "string" ? o.Code : "";
  return (
    name === "NoSuchKey" ||
    name === "NotFound" ||
    code === "NoSuchKey" ||
    code === "NotFound" ||
    o.$metadata?.httpStatusCode === 404
  );
}

function toBytes(body: ObjectStoreBody): Promise<Uint8Array> | Uint8Array {
  if (typeof body === "string") return new TextEncoder().encode(body);
  if (body instanceof Blob) return body.arrayBuffer().then((b) => new Uint8Array(b));
  if (body instanceof ArrayBuffer) return new Uint8Array(body);
  if (ArrayBuffer.isView(body)) return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
  return new Uint8Array(0);
}

function contentDisposition(download: string | boolean | undefined): string | undefined {
  if (download === undefined || download === false) return undefined;
  if (download === true) return "attachment";
  const clean = String(download).replace(/[\r\n"]/g, "").trim();
  if (!clean) return "attachment";
  return `attachment; filename="${clean}"; filename*=UTF-8''${encodeURIComponent(clean)}`;
}

type IndexRow = {
  bucket: string;
  name: string;
  size: number | null;
  content_type: string | null;
  legacy_version: string | null;
  created_at: string | null;
  updated_at: string | null;
  metadata: Record<string, unknown> | null;
};

const INDEX_COLUMNS = "bucket,name,size,content_type,legacy_version,created_at,updated_at,metadata";

function indexClient() {
  return createSupabaseServiceRoleClient();
}

async function indexRow(bucket: string, name: string): Promise<IndexRow | null> {
  const admin = indexClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from(INDEX_TABLE)
    .select(INDEX_COLUMNS)
    .eq("bucket", bucket)
    .eq("name", name)
    .maybeSingle();
  if (error || !data) return null;
  return data as unknown as IndexRow;
}

async function indexUpsert(row: {
  bucket: string;
  name: string;
  size: number | null;
  content_type: string | null;
  legacy_version: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const admin = indexClient();
  if (!admin) return;
  const now = new Date().toISOString();
  const { error } = await admin.from(INDEX_TABLE).upsert(
    {
      bucket: row.bucket,
      name: row.name,
      size: row.size,
      content_type: row.content_type,
      legacy_version: row.legacy_version,
      metadata: row.metadata ?? { size: row.size, mimetype: row.content_type },
      updated_at: now,
    },
    { onConflict: "bucket,name" },
  );
  if (error && /schema cache|PGRST205|does not exist/i.test(error.message)) {
    console.error("[object-store] esi_object_index missing; apply the migration and reload PostgREST", error.message);
  }
}

async function indexDelete(bucket: string, names: string[]): Promise<void> {
  const admin = indexClient();
  if (!admin || !names.length) return;
  await admin.from(INDEX_TABLE).delete().eq("bucket", bucket).in("name", names);
}

async function indexListPrefix(bucket: string, prefix: string): Promise<{ rows: IndexRow[]; error: ObjectStoreError | null }> {
  const admin = indexClient();
  if (!admin) return { rows: [], error: { message: "Object index unavailable (service role missing)" } };
  const rows: IndexRow[] = [];
  for (let from = 0; from < 50_000; from += INDEX_PAGE) {
    let query = admin.from(INDEX_TABLE).select(INDEX_COLUMNS).eq("bucket", bucket).order("name", { ascending: true });
    if (prefix) {
      const escaped = prefix.replace(/[\\%_]/g, (m) => `\\${m}`);
      query = query.like("name", `${escaped}/%`);
    }
    const { data, error } = await query.range(from, from + INDEX_PAGE - 1);
    if (error) return { rows, error: { message: error.message } };
    const page = (data ?? []) as unknown as IndexRow[];
    rows.push(...page);
    if (page.length < INDEX_PAGE) break;
  }
  return { rows, error: null };
}

function fileFromRow(row: IndexRow, name: string): ObjectStoreFile {
  return {
    name,
    id: `${row.bucket}/${row.name}`,
    updated_at: row.updated_at,
    created_at: row.created_at,
    last_accessed_at: null,
    metadata: {
      ...(row.metadata ?? {}),
      size: row.size ?? undefined,
      mimetype: row.content_type ?? undefined,
    },
  };
}

class S3ObjectStore implements ObjectStoreBucket {
  constructor(readonly bucket: string) {}

  private async locate(name: string): Promise<{ bucket: string; key: string; legacy: boolean }> {
    const row = await indexRow(this.bucket, name);
    if (row?.legacy_version && legacyEnabled()) {
      return { bucket: legacyBucket(), key: legacyKey(this.bucket, name), legacy: true };
    }
    return { bucket: objectStoreS3Bucket(), key: objectStoreKey(this.bucket, name), legacy: false };
  }

  private async head(name: string): Promise<ObjectStoreStat | null> {
    const loc = await this.locate(name);
    try {
      const res = await s3().send(new HeadObjectCommand({ Bucket: loc.bucket, Key: loc.key }));
      return {
        size: Number(res.ContentLength ?? 0),
        contentType: String(res.ContentType || "application/octet-stream"),
        lastModified: res.LastModified ? res.LastModified.toISOString() : null,
      };
    } catch (e) {
      if (isNotFound(e)) {
        if (!loc.legacy) return null;
        // Legacy pointer stale: fall back to the direct key.
        try {
          const res = await s3().send(
            new HeadObjectCommand({ Bucket: objectStoreS3Bucket(), Key: objectStoreKey(this.bucket, name) }),
          );
          return {
            size: Number(res.ContentLength ?? 0),
            contentType: String(res.ContentType || "application/octet-stream"),
            lastModified: res.LastModified ? res.LastModified.toISOString() : null,
          };
        } catch (inner) {
          if (isNotFound(inner)) return null;
          throw inner;
        }
      }
      throw e;
    }
  }

  async upload(path: string, body: ObjectStoreBody, options?: ObjectStoreUploadOptions) {
    const name = normalizeObjectPath(path);
    if (!name) return { data: null, error: { message: "Object path is required" } };
    try {
      if (options?.upsert === false) {
        const existing = await this.head(name);
        if (existing) {
          return { data: null, error: { message: "The resource already exists", statusCode: "409", name: "Duplicate" } };
        }
      }
      const bytes = await toBytes(body);
      const contentType = options?.contentType || "application/octet-stream";
      await s3().send(
        new PutObjectCommand({
          Bucket: objectStoreS3Bucket(),
          Key: objectStoreKey(this.bucket, name),
          Body: bytes,
          ContentType: contentType,
          CacheControl: options?.cacheControl ? `max-age=${options.cacheControl}` : undefined,
        }),
      );
      await indexUpsert({
        bucket: this.bucket,
        name,
        size: bytes.byteLength,
        content_type: contentType,
        legacy_version: null,
      });
      return { data: { path: name, fullPath: `${this.bucket}/${name}` }, error: null };
    } catch (e) {
      return { data: null, error: errorOf(e, "Upload failed") };
    }
  }

  async download(path: string) {
    const name = normalizeObjectPath(path);
    const loc = await this.locate(name);
    const read = async (bucket: string, key: string) => {
      const res = await s3().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const bytes = res.Body ? await res.Body.transformToByteArray() : new Uint8Array(0);
      return new Blob([bytes.slice().buffer as ArrayBuffer], { type: String(res.ContentType || "application/octet-stream") });
    };
    try {
      return { data: await read(loc.bucket, loc.key), error: null };
    } catch (e) {
      if (isNotFound(e) && loc.legacy) {
        try {
          return { data: await read(objectStoreS3Bucket(), objectStoreKey(this.bucket, name)), error: null };
        } catch (inner) {
          return { data: null, error: isNotFound(inner) ? { message: "Object not found", statusCode: "404" } : errorOf(inner, "Download failed") };
        }
      }
      return { data: null, error: isNotFound(e) ? { message: "Object not found", statusCode: "404" } : errorOf(e, "Download failed") };
    }
  }

  async createSignedUrl(path: string, expiresIn: number, options?: ObjectStoreSignedUrlOptions) {
    const name = normalizeObjectPath(path);
    try {
      const loc = await this.locate(name);
      const signedUrl = await getSignedUrl(
        s3(),
        new GetObjectCommand({
          Bucket: loc.bucket,
          Key: loc.key,
          ResponseContentDisposition: contentDisposition(options?.download),
        }),
        { expiresIn: Math.max(1, Math.min(Math.floor(expiresIn || 900), 60 * 60 * 24 * 7)) },
      );
      return { data: { signedUrl }, error: null };
    } catch (e) {
      return { data: null, error: errorOf(e, "Could not sign URL") };
    }
  }

  async createSignedUrls(paths: string[], expiresIn: number) {
    const out = await Promise.all(
      paths.map(async (p) => {
        const res = await this.createSignedUrl(p, expiresIn);
        return { path: p, signedUrl: res.data?.signedUrl ?? null, error: res.error?.message ?? null };
      }),
    );
    return { data: out, error: null };
  }

  async createSignedUploadUrl(path: string, options?: { upsert?: boolean }) {
    const name = normalizeObjectPath(path);
    if (!name) return { data: null, error: { message: "Object path is required" } };
    try {
      if (options?.upsert === false) {
        const existing = await this.head(name);
        if (existing) {
          return { data: null, error: { message: "The resource already exists", statusCode: "409", name: "Duplicate" } };
        }
      }
      const signedUrl = await getSignedUrl(
        s3(),
        new PutObjectCommand({ Bucket: objectStoreS3Bucket(), Key: objectStoreKey(this.bucket, name) }),
        { expiresIn: SIGNED_PUT_SECONDS },
      );
      // Clients PUT the bytes with no Authorization header (S3 rejects a second auth mechanism).
      return { data: { signedUrl, token: "s3", path: name }, error: null };
    } catch (e) {
      return { data: null, error: errorOf(e, "Could not create signed upload URL") };
    }
  }

  async list(prefix?: string, options?: ObjectStoreListOptions) {
    const folder = normalizeObjectPath(prefix ?? "").replace(/\/+$/, "");
    const { rows, error } = await indexListPrefix(this.bucket, folder);
    if (error) return { data: null, error };
    const base = folder ? `${folder}/` : "";
    const files = new Map<string, ObjectStoreFile>();
    const folders = new Set<string>();
    for (const row of rows) {
      if (!row.name.startsWith(base)) continue;
      const rest = row.name.slice(base.length);
      if (!rest) continue;
      const slash = rest.indexOf("/");
      if (slash === -1) files.set(rest, fileFromRow(row, rest));
      else folders.add(rest.slice(0, slash));
    }
    let items: ObjectStoreFile[] = [
      ...[...folders].map((f) => ({
        name: f,
        id: null,
        updated_at: null,
        created_at: null,
        last_accessed_at: null,
        metadata: null,
      })),
      ...files.values(),
    ];
    const search = (options?.search ?? "").trim().toLowerCase();
    if (search) items = items.filter((i) => i.name.toLowerCase().includes(search));
    const column = options?.sortBy?.column || "name";
    const desc = (options?.sortBy?.order || "asc").toLowerCase() === "desc";
    items.sort((a, b) => {
      const av = column === "name" ? a.name : String((a as unknown as Record<string, unknown>)[column] ?? "");
      const bv = column === "name" ? b.name : String((b as unknown as Record<string, unknown>)[column] ?? "");
      const cmp = av < bv ? -1 : av > bv ? 1 : 0;
      return desc ? -cmp : cmp;
    });
    const offset = Math.max(0, Math.floor(options?.offset ?? 0));
    const limit = Math.max(1, Math.floor(options?.limit ?? DEFAULT_LIST_LIMIT));
    return { data: items.slice(offset, offset + limit), error: null };
  }

  async remove(paths: string[]) {
    const names = paths.map(normalizeObjectPath).filter(Boolean);
    if (!names.length) return { data: [], error: null };
    try {
      const removed: ObjectStoreFile[] = [];
      const primaryKeys: string[] = [];
      const legacyKeys: string[] = [];
      for (const name of names) {
        const row = await indexRow(this.bucket, name);
        primaryKeys.push(objectStoreKey(this.bucket, name));
        if (row?.legacy_version && legacyEnabled()) legacyKeys.push(legacyKey(this.bucket, name));
        removed.push(
          row
            ? fileFromRow(row, name)
            : { name, id: null, updated_at: null, created_at: null, last_accessed_at: null, metadata: null },
        );
      }
      for (let i = 0; i < primaryKeys.length; i += 1000) {
        await s3().send(
          new DeleteObjectsCommand({
            Bucket: objectStoreS3Bucket(),
            Delete: { Objects: primaryKeys.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true },
          }),
        );
      }
      if (legacyKeys.length) {
        try {
          await s3().send(
            new DeleteObjectsCommand({
              Bucket: legacyBucket(),
              Delete: { Objects: legacyKeys.map((Key) => ({ Key })), Quiet: true },
            }),
          );
        } catch (e) {
          console.warn("[object-store] legacy delete skipped", errorOf(e, "").message);
        }
      }
      await indexDelete(this.bucket, names);
      return { data: removed, error: null };
    } catch (e) {
      return { data: null, error: errorOf(e, "Remove failed") };
    }
  }

  async stat(path: string) {
    const name = normalizeObjectPath(path);
    try {
      const head = await this.head(name);
      if (!head) return { data: null, error: null };
      const row = await indexRow(this.bucket, name);
      if (!row || row.size !== head.size || row.content_type !== head.contentType) {
        await indexUpsert({
          bucket: this.bucket,
          name,
          size: head.size,
          content_type: head.contentType,
          legacy_version: row?.legacy_version ?? null,
        });
      }
      return { data: head, error: null };
    } catch (e) {
      return { data: null, error: errorOf(e, "Stat failed") };
    }
  }
}

/** Rollback path: the Supabase Storage API containers. Removed once S3 has run clean. */
class SupabaseObjectStore implements ObjectStoreBucket {
  constructor(readonly bucket: string) {}

  private api() {
    const admin = createSupabaseServiceRoleClient();
    if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required for storage");
    return admin.storage.from(this.bucket);
  }

  async upload(path: string, body: ObjectStoreBody, options?: ObjectStoreUploadOptions) {
    try {
      const bytes = await toBytes(body);
      const { data, error } = await this.api().upload(path, bytes, {
        contentType: options?.contentType,
        upsert: options?.upsert,
        cacheControl: options?.cacheControl,
      });
      if (error) return { data: null, error: { message: error.message } };
      return { data: { path: data?.path ?? path, fullPath: data?.fullPath ?? `${this.bucket}/${path}` }, error: null };
    } catch (e) {
      return { data: null, error: errorOf(e, "Upload failed") };
    }
  }

  async download(path: string) {
    try {
      const { data, error } = await this.api().download(path);
      if (error) return { data: null, error: { message: error.message } };
      return { data: data ?? null, error: data ? null : { message: "Object not found" } };
    } catch (e) {
      return { data: null, error: errorOf(e, "Download failed") };
    }
  }

  async createSignedUrl(path: string, expiresIn: number, options?: ObjectStoreSignedUrlOptions) {
    try {
      const { data, error } = await this.api().createSignedUrl(
        path,
        expiresIn,
        options?.download !== undefined ? { download: options.download } : undefined,
      );
      if (error || !data?.signedUrl) return { data: null, error: { message: error?.message || "Could not sign URL" } };
      return { data: { signedUrl: data.signedUrl }, error: null };
    } catch (e) {
      return { data: null, error: errorOf(e, "Could not sign URL") };
    }
  }

  async createSignedUrls(paths: string[], expiresIn: number) {
    try {
      const { data, error } = await this.api().createSignedUrls(paths, expiresIn);
      if (error) return { data: null, error: { message: error.message } };
      return {
        data: (data ?? []).map((d) => ({ path: d.path ?? null, signedUrl: d.signedUrl ?? null, error: d.error ?? null })),
        error: null,
      };
    } catch (e) {
      return { data: null, error: errorOf(e, "Could not sign URLs") };
    }
  }

  async createSignedUploadUrl(path: string, options?: { upsert?: boolean }) {
    try {
      const { data, error } = await this.api().createSignedUploadUrl(path, { upsert: options?.upsert === true });
      if (error || !data?.signedUrl || !data?.token) {
        return { data: null, error: { message: error?.message || "Could not create signed upload URL" } };
      }
      return { data: { signedUrl: data.signedUrl, token: data.token, path: data.path ?? path }, error: null };
    } catch (e) {
      return { data: null, error: errorOf(e, "Could not create signed upload URL") };
    }
  }

  async list(prefix?: string, options?: ObjectStoreListOptions) {
    try {
      const { data, error } = await this.api().list(prefix, {
        limit: options?.limit,
        offset: options?.offset,
        search: options?.search,
        sortBy: options?.sortBy?.column
          ? { column: options.sortBy.column, order: options.sortBy.order ?? "asc" }
          : undefined,
      });
      if (error) return { data: null, error: { message: error.message } };
      return {
        data: (data ?? []).map((f) => ({
          name: f.name,
          id: f.id ?? null,
          updated_at: f.updated_at ?? null,
          created_at: f.created_at ?? null,
          last_accessed_at: f.last_accessed_at ?? null,
          metadata: (f.metadata as Record<string, unknown> | null) ?? null,
        })),
        error: null,
      };
    } catch (e) {
      return { data: null, error: errorOf(e, "List failed") };
    }
  }

  async remove(paths: string[]) {
    try {
      const { data, error } = await this.api().remove(paths);
      if (error) return { data: null, error: { message: error.message } };
      return {
        data: (data ?? []).map((f) => ({
          name: f.name,
          id: f.id ?? null,
          updated_at: f.updated_at ?? null,
          created_at: f.created_at ?? null,
          last_accessed_at: f.last_accessed_at ?? null,
          metadata: (f.metadata as Record<string, unknown> | null) ?? null,
        })),
        error: null,
      };
    } catch (e) {
      return { data: null, error: errorOf(e, "Remove failed") };
    }
  }

  async stat(path: string) {
    const signed = await this.createSignedUrl(path, 60);
    if (!signed.data?.signedUrl) return { data: null, error: signed.error };
    try {
      const head = await fetch(signed.data.signedUrl, { method: "HEAD" });
      if (head.status === 404 || head.status === 400) return { data: null, error: null };
      if (!head.ok) return { data: null, error: { message: `HEAD ${head.status}` } };
      return {
        data: {
          size: Number(head.headers.get("content-length") ?? 0),
          contentType: head.headers.get("content-type") || "application/octet-stream",
          lastModified: head.headers.get("last-modified"),
        },
        error: null,
      };
    } catch (e) {
      return { data: null, error: errorOf(e, "Stat failed") };
    }
  }
}

const cache = new Map<string, ObjectStoreBucket>();

/** Object store for a logical bucket (`state-files`, `careers-resumes`, ...). */
export function objectStore(bucket: string): ObjectStoreBucket {
  const mode = objectStoreMode();
  const key = `${mode}:${bucket}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const store = mode === "s3" ? new S3ObjectStore(bucket) : new SupabaseObjectStore(bucket);
  cache.set(key, store);
  return store;
}

/** True when a signed URL points at S3 (clients must not add an Authorization header). */
export function isS3SignedUrl(url: string): boolean {
  return /[?&]X-Amz-Signature=/i.test(url);
}

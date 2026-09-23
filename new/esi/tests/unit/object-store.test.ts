import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const s3 = vi.hoisted(() => ({
  send: vi.fn(),
  commands: [] as Array<{ name: string; input: Record<string, unknown> }>,
}));

vi.mock("@aws-sdk/client-s3", () => {
  const make = (name: string) =>
    class {
      input: Record<string, unknown>;
      name = name;
      constructor(input: Record<string, unknown>) {
        this.input = input;
        s3.commands.push({ name, input });
      }
    };
  return {
    S3Client: class {
      send = s3.send;
    },
    PutObjectCommand: make("PutObject"),
    GetObjectCommand: make("GetObject"),
    HeadObjectCommand: make("HeadObject"),
    DeleteObjectsCommand: make("DeleteObjects"),
  };
});

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: vi.fn(async (_client: unknown, cmd: { name: string; input: { Bucket: string; Key: string } }) =>
    `https://${cmd.input.Bucket}.s3.us-east-2.amazonaws.com/${cmd.input.Key}?X-Amz-Signature=abc&op=${cmd.name}`,
  ),
}));

const index = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  upserts: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/lib/db/service-role", () => ({
  createSupabaseServiceRoleClient: () => ({
    from: () => {
      const filters: Array<(r: Record<string, unknown>) => boolean> = [];
      const q = {
        select: () => q,
        eq: (col: string, val: unknown) => {
          filters.push((r) => r[col] === val);
          return q;
        },
        like: (col: string, pattern: string) => {
          const prefix = pattern.replace(/\\(.)/g, "$1").replace(/%$/, "");
          filters.push((r) => String(r[col]).startsWith(prefix));
          return q;
        },
        in: (col: string, vals: unknown[]) => {
          filters.push((r) => vals.includes(r[col]));
          return q;
        },
        order: () => q,
        range: async () => ({ data: index.rows.filter((r) => filters.every((f) => f(r))), error: null }),
        maybeSingle: async () => ({ data: index.rows.find((r) => filters.every((f) => f(r))) ?? null, error: null }),
        upsert: async (row: Record<string, unknown>) => {
          index.upserts.push(row);
          const i = index.rows.findIndex((r) => r.bucket === row.bucket && r.name === row.name);
          if (i >= 0) index.rows[i] = { ...index.rows[i], ...row };
          else index.rows.push(row);
          return { error: null };
        },
        delete: () => q,
        then: undefined,
      };
      // delete().eq().in() resolves through range-less await: emulate by returning a thenable at the end.
      const origIn = q.in;
      q.in = (col: string, vals: unknown[]) => {
        origIn(col, vals);
        index.rows = index.rows.filter((r) => !filters.every((f) => f(r)));
        return Object.assign(Promise.resolve({ error: null }), q) as unknown as typeof q;
      };
      return q;
    },
    storage: { from: () => ({}) },
  }),
}));

import { isS3SignedUrl, objectStore, objectStoreKey, objectStoreMode } from "@/lib/storage/object-store";

const ENV_KEYS = [
  "ESI_OBJECT_STORE_MODE",
  "ESI_OBJECT_STORE_S3_BUCKET",
  "ESI_OBJECT_STORE_S3_PREFIX",
  "ESI_OBJECT_STORE_LEGACY_S3_BUCKET",
  "ESI_OBJECT_STORE_LEGACY_S3_PREFIX",
  "ESI_II1_MEDIA_S3_BUCKET",
  "ESI_II1_MEDIA_AWS_ACCESS_KEY_ID",
  "ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY",
];
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  process.env.ESI_II1_MEDIA_S3_BUCKET = "esi-ii1-media-main";
  process.env.ESI_II1_MEDIA_AWS_ACCESS_KEY_ID = "AKIATEST";
  process.env.ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY = "secret";
  delete process.env.ESI_OBJECT_STORE_MODE;
  delete process.env.ESI_OBJECT_STORE_S3_BUCKET;
  delete process.env.ESI_OBJECT_STORE_S3_PREFIX;
  delete process.env.ESI_OBJECT_STORE_LEGACY_S3_BUCKET;
  delete process.env.ESI_OBJECT_STORE_LEGACY_S3_PREFIX;
  s3.send.mockReset();
  s3.commands.length = 0;
  index.rows = [];
  index.upserts = [];
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("object store mode", () => {
  it("goes straight to S3 when the II.I media bucket is configured", () => {
    expect(objectStoreMode()).toBe("s3");
  });
  it("can be forced back to the Storage API for a rollback", () => {
    process.env.ESI_OBJECT_STORE_MODE = "supabase";
    expect(objectStoreMode()).toBe("supabase");
  });
  it("falls back to the Storage API when no AWS bucket is set", () => {
    process.env.ESI_II1_MEDIA_S3_BUCKET = "";
    expect(objectStoreMode()).toBe("supabase");
  });
});

describe("S3 key layout", () => {
  it("matches the chronicle capture layout ({bucket}/{path}) so s3m: refs stay valid", () => {
    expect(objectStoreKey("state-files", "p/ooo-viewports/r.png")).toBe("state-files/p/ooo-viewports/r.png");
  });
  it("honours an optional prefix and strips leading slashes", () => {
    process.env.ESI_OBJECT_STORE_S3_PREFIX = "/object-store/";
    expect(objectStoreKey("careers-resumes", "/resumes/a.pdf")).toBe("object-store/careers-resumes/resumes/a.pdf");
  });
});

describe("S3 object store", () => {
  it("uploads to the II.I bucket and records the object in the index", async () => {
    s3.send.mockResolvedValue({});
    const res = await objectStore("state-files").upload("u/cas/sha256/abc", new Uint8Array([1, 2, 3]), {
      contentType: "application/octet-stream",
      upsert: true,
    });
    expect(res.error).toBeNull();
    expect(res.data?.path).toBe("u/cas/sha256/abc");
    const put = s3.commands.find((c) => c.name === "PutObject");
    expect(put?.input).toMatchObject({ Bucket: "esi-ii1-media-main", Key: "state-files/u/cas/sha256/abc" });
    expect(index.upserts[0]).toMatchObject({ bucket: "state-files", name: "u/cas/sha256/abc", size: 3, legacy_version: null });
  });

  it("refuses to overwrite when upsert is false (Supabase-compatible 409)", async () => {
    s3.send.mockResolvedValue({ ContentLength: 10, ContentType: "image/png" });
    const res = await objectStore("careers-resumes").upload("resumes/x.pdf", "bytes", { upsert: false });
    expect(res.data).toBeNull();
    expect(res.error?.statusCode).toBe("409");
  });

  it("signs upload URLs that clients PUT to without an Authorization header", async () => {
    const res = await objectStore("state-files").createSignedUploadUrl("u/cas/sha256/def", { upsert: true });
    expect(res.data?.signedUrl).toContain("state-files/u/cas/sha256/def");
    expect(isS3SignedUrl(res.data?.signedUrl ?? "")).toBe(true);
    expect(res.data?.token).toBe("s3");
  });

  it("lists immediate children (files + folders) from the index like the Storage API did", async () => {
    index.rows = [
      { bucket: "state-files", name: "p/ooo-viewports/e1.png", size: 5, content_type: "image/png", updated_at: "2026-09-01T00:00:00Z", created_at: null, metadata: {}, legacy_version: null },
      { bucket: "state-files", name: "p/ooo-viewports/e2.studio.png", size: 6, content_type: "image/png", updated_at: "2026-09-02T00:00:00Z", created_at: null, metadata: {}, legacy_version: null },
      { bucket: "state-files", name: "p/ooo-viewports/nested/deep.png", size: 1, content_type: "image/png", updated_at: null, created_at: null, metadata: {}, legacy_version: null },
      { bucket: "state-files", name: "other/ooo-viewports/x.png", size: 1, content_type: "image/png", updated_at: null, created_at: null, metadata: {}, legacy_version: null },
    ];
    const res = await objectStore("state-files").list("p/ooo-viewports", {
      limit: 1000,
      sortBy: { column: "updated_at", order: "desc" },
    });
    expect(res.error).toBeNull();
    const names = (res.data ?? []).map((f) => f.name);
    expect(names).toEqual(["e2.studio.png", "e1.png", "nested"]);
    expect(res.data?.[0].metadata).toMatchObject({ size: 6, mimetype: "image/png" });
  });

  it("reads legacy objects from the flat {bucket}/{name} mirror when the legacy bucket is set", async () => {
    process.env.ESI_OBJECT_STORE_LEGACY_S3_BUCKET = "esi-object-store-test";
    index.rows = [
      { bucket: "state-files", name: "old/tip.3dm", size: 9, content_type: "model/3dm", legacy_version: "v-123", updated_at: null, created_at: null, metadata: {} },
    ];
    const res = await objectStore("state-files").createSignedUrl("old/tip.3dm", 600);
    expect(res.data?.signedUrl).toContain("esi-object-store-test.s3");
    expect(res.data?.signedUrl).toContain("/state-files/old/tip.3dm?");
    expect(res.data?.signedUrl).not.toContain("v-123");
  });

  it("applies the optional legacy prefix as a folder inside the legacy bucket", async () => {
    process.env.ESI_OBJECT_STORE_LEGACY_S3_BUCKET = "esi-object-store-test";
    process.env.ESI_OBJECT_STORE_LEGACY_S3_PREFIX = "stub-main";
    index.rows = [
      { bucket: "state-files", name: "old/tip.3dm", size: 9, content_type: "model/3dm", legacy_version: "v-123", updated_at: null, created_at: null, metadata: {} },
    ];
    const res = await objectStore("state-files").createSignedUrl("old/tip.3dm", 600);
    expect(res.data?.signedUrl).toContain("esi-object-store-test.s3");
    expect(res.data?.signedUrl).toContain("/stub-main/state-files/old/tip.3dm?");
  });

  it("ignores legacy pointers until the legacy bucket is configured", async () => {
    index.rows = [
      { bucket: "state-files", name: "old/tip.3dm", size: 9, content_type: "model/3dm", legacy_version: "v-123", updated_at: null, created_at: null, metadata: {} },
    ];
    const res = await objectStore("state-files").createSignedUrl("old/tip.3dm", 600);
    expect(res.data?.signedUrl).toContain("esi-ii1-media-main.s3");
    expect(res.data?.signedUrl).toContain("/state-files/old/tip.3dm?");
  });

  it("stat returns null for a missing object and indexes a present one", async () => {
    const notFound = Object.assign(new Error("nope"), { name: "NotFound", $metadata: { httpStatusCode: 404 } });
    s3.send.mockRejectedValueOnce(notFound);
    expect((await objectStore("state-files").stat("missing")).data).toBeNull();

    s3.send.mockResolvedValueOnce({ ContentLength: 42, ContentType: "application/octet-stream", LastModified: new Date("2026-09-23T00:00:00Z") });
    const res = await objectStore("state-files").stat("u/cas/sha256/xyz");
    expect(res.data).toMatchObject({ size: 42, contentType: "application/octet-stream" });
    expect(index.upserts.at(-1)).toMatchObject({ bucket: "state-files", name: "u/cas/sha256/xyz", size: 42 });
  });

  it("removes primary keys and drops the index rows", async () => {
    s3.send.mockResolvedValue({});
    index.rows = [
      { bucket: "state-files", name: "a/1.png", size: 1, content_type: "image/png", legacy_version: null, updated_at: null, created_at: null, metadata: {} },
    ];
    const res = await objectStore("state-files").remove(["a/1.png", "a/2.png"]);
    expect(res.error).toBeNull();
    const del = s3.commands.find((c) => c.name === "DeleteObjects");
    expect((del?.input.Delete as { Objects: Array<{ Key: string }> }).Objects.map((o) => o.Key)).toEqual([
      "state-files/a/1.png",
      "state-files/a/2.png",
    ]);
    expect(index.rows).toEqual([]);
  });
});

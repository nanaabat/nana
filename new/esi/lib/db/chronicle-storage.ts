import { getIi1S3MediaObject, putIi1S3MediaObject, ii1MediaS3Configured } from "@/lib/media/ii1-s3-media";
import { objectStore, objectStoreMode } from "@/lib/storage/object-store";

/** Call only after checking access to the owning vault. Never fetch arbitrary URLs. */
async function readAws(key: string): Promise<Uint8Array | null> {
  try { return (await getIi1S3MediaObject({ objectKey: key }))?.bytes ?? null; }
  catch { return null; }
}
export async function readChronicleObject(path: string): Promise<Uint8Array | null> {
  const raw = path.trim();
  if (!raw || raw.startsWith("cas://")) return null;
  if (raw.startsWith("s3m:")) {
    return readAws(raw.slice(4));
  }
  // Older manifests sometimes saved a signed storage URL rather than the object key.
  let key = raw;
  if (/^https?:\/\//i.test(key)) {
    try {
      const url = new URL(key);
      const match = url.pathname.match(/^\/storage\/v1\/object\/(?:sign|public|authenticated)\/state-files\/(.+)$/);
      if (!match) return null;
      key = decodeURIComponent(match[1]);
    } catch { return null; }
  }
  key = key.replace(/^\/?state-files\//, "").replace(/^\/+/, "");
  if (!key || key.split("/").some((s) => s === "..")) return null;
  // Object store first (S3 direct, legacy pointer aware), then the raw AWS keys older
  // chronicle writes used before the store existed.
  const { data } = await objectStore("state-files").download(key);
  if (data?.size) return new Uint8Array(await data.arrayBuffer());
  if (ii1MediaS3Configured()) {
    for (const objectKey of [`state-files/${key}`, key]) {
      const bytes = await readAws(objectKey);
      if (bytes?.length) return bytes;
    }
  }
  return null;
}

/** Captures land in the object store (`state-files` bucket) and return a plain path. */
export async function writeChronicleBytes(
  path: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<string> {
  const { error } = await objectStore("state-files").upload(path, bytes, { contentType, upsert: true });
  if (!error) return path;
  if (objectStoreMode() !== "s3" && ii1MediaS3Configured()) {
    const key = `state-files/${path}`;
    try {
      await putIi1S3MediaObject({ objectKey: key, body: Buffer.from(bytes), contentType });
      return `s3m:${key}`;
    } catch { /* fall through */ }
  }
  throw new Error(`Capture upload failed: ${error.message}`);
}

export async function writeChroniclePng(path: string, bytes: Uint8Array): Promise<string> {
  return writeChronicleBytes(path, bytes, "image/png");
}

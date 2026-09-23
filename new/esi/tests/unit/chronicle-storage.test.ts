import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  download: vi.fn(),
  upload: vi.fn(),
  get: vi.fn(),
  put: vi.fn(),
  configured: vi.fn(),
  mode: vi.fn(),
}));
vi.mock("@/lib/storage/object-store", () => ({
  objectStore: () => ({ download: mocks.download, upload: mocks.upload }),
  objectStoreMode: mocks.mode,
}));
vi.mock("@/lib/media/ii1-s3-media", () => ({
  getIi1S3MediaObject: mocks.get,
  putIi1S3MediaObject: mocks.put,
  ii1MediaS3Configured: mocks.configured,
}));
import { readChronicleObject, writeChroniclePng } from "@/lib/db/chronicle-storage";
beforeEach(() => {
  vi.resetAllMocks();
  mocks.configured.mockReturnValue(true);
  mocks.mode.mockReturnValue("s3");
  mocks.download.mockResolvedValue({ data: null, error: { message: "missing" } });
  mocks.upload.mockResolvedValue({ data: { path: "x" }, error: null });
  mocks.get.mockResolvedValue(null);
});
it("recovers migrated storage objects without using expired URL tokens", async () => {
  mocks.get.mockResolvedValueOnce({ bytes: new Uint8Array([1, 2]) });
  expect(await readChronicleObject("https://old.supabase.co/storage/v1/object/sign/state-files/p/preview.png?token=expired")).toEqual(new Uint8Array([1, 2]));
  expect(mocks.download).toHaveBeenCalledWith("p/preview.png");
  expect(mocks.get).toHaveBeenCalledWith({ objectKey: "state-files/p/preview.png" });
});
it("reads from the object store before the raw AWS fallback", async () => {
  mocks.download.mockResolvedValue({ data: new Blob([new Uint8Array([7])]), error: null });
  expect(await readChronicleObject("p/old.png")).toEqual(new Uint8Array([7]));
  expect(mocks.get).not.toHaveBeenCalled();
});
it("writes new captures through the object store and returns the plain path", async () => {
  const bytes = new Uint8Array([9]);
  expect(await writeChroniclePng("p/ooo-viewports/r.png", bytes)).toBe("p/ooo-viewports/r.png");
  expect(mocks.upload).toHaveBeenCalledWith("p/ooo-viewports/r.png", bytes, { contentType: "image/png", upsert: true });
  expect(mocks.put).not.toHaveBeenCalled();
});
it("still reads s3m: references written before the object store existed", async () => {
  const bytes = new Uint8Array([3]);
  mocks.get.mockResolvedValue({ bytes });
  expect(await readChronicleObject("s3m:state-files/p/ooo-viewports/r.png")).toEqual(bytes);
  expect(mocks.download).not.toHaveBeenCalled();
});
it("does not fetch arbitrary remote URLs or unresolved CAS placeholders", async () => {
  for (const path of ["https://example.com/private.png", "cas://sha256/123", "../private"]) expect(await readChronicleObject(path)).toBeNull();
  expect(mocks.get).not.toHaveBeenCalled();
  expect(mocks.download).not.toHaveBeenCalled();
});

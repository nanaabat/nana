import { describe, expect, it } from "vitest";
import { readMomentMediaInput } from "@/lib/media/moment-media-from-form";

describe("readMomentMediaInput", () => {
  it("ignores blob refs instead of failing the post", async () => {
    const form = new FormData();
    form.set("file_ref", "blob:https://tryesi.com/abc");
    const result = await readMomentMediaInput({
      form,
      fileKey: "file",
      refKey: "file_ref",
      userId: "user-1",
      momentId: "m1",
    });
    expect(result).toBeNull();
  });

  it("accepts a clean s3m ref", async () => {
    const form = new FormData();
    form.set("file_ref", "s3m:user-1/pending-abc/face.jpg");
    form.set("file_kind", "photo");
    const result = await readMomentMediaInput({
      form,
      fileKey: "file",
      refKey: "file_ref",
      kindKey: "file_kind",
      userId: "user-1",
      momentId: "m1",
    });
    expect(result).toEqual({
      mediaUrl: "s3m:user-1/pending-abc/face.jpg",
      mediaKind: "photo",
    });
  });
});

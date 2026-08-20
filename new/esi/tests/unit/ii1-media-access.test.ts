import { describe, expect, it } from "vitest";
import {
  mediaUrlCandidates,
  parseMediaStorageParts,
  resolveMomentForMediaAccess,
} from "@/lib/media/ii1-media-access";

describe("ii1 media access", () => {
  it("parses owner and folder from an object key", () => {
    expect(parseMediaStorageParts("user-1/batch-9/face.jpg")).toEqual({
      ownerUserId: "user-1",
      folderId: "batch-9",
    });
    expect(parseMediaStorageParts("user-1/only-two")).toBeNull();
  });

  it("includes s3m and raw keys so batch folders still match stored refs", () => {
    const refs = mediaUrlCandidates("s3m:user-1/batch-9/face.jpg", "user-1/batch-9/face.jpg");
    expect(refs).toContain("s3m:user-1/batch-9/face.jpg");
    expect(refs).toContain("user-1/batch-9/face.jpg");
  });

  it("finds a public post by stored cover ref when the folder id is a batch uuid", async () => {
    const cover = {
      id: "moment-1",
      user_id: "user-1",
      visibility: "public",
    };
    const admin = {
      from(table: string) {
        const result = (data: unknown) => ({
          data,
          error: null,
          maybeSingle: async () => ({ data: Array.isArray(data) ? data[0] ?? null : data, error: null }),
          limit: async () => ({ data: Array.isArray(data) ? data : data ? [data] : [], error: null }),
          in() {
            return this;
          },
          eq() {
            return this;
          },
        });
        return {
          select() {
            if (table === "esi_profile_moments") {
              return {
                eq(column: string) {
                  if (column === "id") {
                    return result(null);
                  }
                  return result([cover]);
                },
                in() {
                  return result([]);
                },
              };
            }
            return {
              in() {
                return result([]);
              },
              eq() {
                return result(null);
              },
            };
          },
        };
      },
    };
    const moment = await resolveMomentForMediaAccess(
      admin,
      "user-1",
      "batch-9",
      ["s3m:user-1/batch-9/face.jpg"],
    );
    expect(moment?.id).toBe("moment-1");
  });
});

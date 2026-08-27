import { describe, expect, it } from "vitest";
import {
  mediaUrlCandidates,
  normalizeMediaRefKey,
  parseMediaStorageParts,
  resolveMomentForMediaAccess,
  resolveProfileAvatarForMediaAccess,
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

  it("normalizes proxy and prefixed refs to object keys", () => {
    expect(normalizeMediaRefKey("s3m:user-1/pending-a/face.jpg")).toBe("user-1/pending-a/face.jpg");
    expect(
      normalizeMediaRefKey("/api/moments/media?path=s3m%3Auser-1%2Fpending-a%2Fface.jpg"),
    ).toBe("user-1/pending-a/face.jpg");
    expect(normalizeMediaRefKey("mm:user-1/m1/face.jpg")).toBe("user-1/m1/face.jpg");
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

  it("allows collab process media under a collaborator folder for the host post", async () => {
    const hostPost = {
      id: "moment-host",
      user_id: "turkson",
      visibility: "public",
    };
    const admin = {
      from(table: string) {
        const chain: Record<string, unknown> = {};
        const result = (data: unknown) => ({
          data,
          error: null,
          maybeSingle: async () => ({
            data: Array.isArray(data) ? data[0] ?? null : data,
            error: null,
          }),
          limit: async () => ({
            data: Array.isArray(data) ? data : data ? [data] : [],
            error: null,
          }),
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
                eq(column: string, value: string) {
                  if (column === "id" && value === "moment-host") {
                    return result(hostPost);
                  }
                  if (column === "id") {
                    return result(null);
                  }
                  if (column === "user_id") {
                    return {
                      in() {
                        return result([]);
                      },
                    };
                  }
                  return result(null);
                },
                in() {
                  return result([]);
                },
              };
            }
            if (table === "esi_moment_process_options") {
              return {
                in() {
                  return result([{ moment_id: "moment-host" }]);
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
      "lily",
      "pending-abc",
      ["s3m:lily/pending-abc/face.jpg"],
    );
    expect(moment).toEqual(hostPost);
  });

  it("allows forked cover media under the parent user folder", async () => {
    const childPost = {
      id: "moment-child",
      user_id: "child",
      visibility: "public",
    };
    const admin = {
      from(table: string) {
        const result = (data: unknown) => ({
          data,
          error: null,
          maybeSingle: async () => ({
            data: Array.isArray(data) ? data[0] ?? null : data,
            error: null,
          }),
          limit: async () => ({
            data: Array.isArray(data) ? data : data ? [data] : [],
            error: null,
          }),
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
                  if (column === "user_id") {
                    // Owned-by-path-owner cover miss (parent folder, child moment).
                    return {
                      in() {
                        return result([]);
                      },
                    };
                  }
                  return result(null);
                },
                in() {
                  // Any-owner cover hit.
                  return result([childPost]);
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
      "parent",
      "pending-parent",
      ["s3m:parent/pending-parent/cover.jpg"],
    );
    expect(moment).toEqual(childPost);
  });

  it("recognizes a profile avatar object for public chrome", async () => {
    const admin = {
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  maybeSingle: async () => ({
                    data: {
                      avatar_url: "s3m:lily/pending-av/avatar.jpg",
                    },
                    error: null,
                  }),
                };
              },
            };
          },
        };
      },
    };
    const ok = await resolveProfileAvatarForMediaAccess(
      admin,
      "lily",
      "lily/pending-av/avatar.jpg",
      mediaUrlCandidates("s3m:lily/pending-av/avatar.jpg", "lily/pending-av/avatar.jpg"),
    );
    expect(ok).toBe(true);
  });

  it("recognizes avatar_url saved as a media proxy path", async () => {
    const admin = {
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  maybeSingle: async () => ({
                    data: {
                      avatar_url: "/api/moments/media?path=s3m%3Alily%2Fpending-av%2Favatar.jpg",
                    },
                    error: null,
                  }),
                };
              },
            };
          },
        };
      },
    };
    const ok = await resolveProfileAvatarForMediaAccess(
      admin,
      "lily",
      "lily/pending-av/avatar.jpg",
      mediaUrlCandidates("s3m:lily/pending-av/avatar.jpg", "lily/pending-av/avatar.jpg"),
    );
    expect(ok).toBe(true);
  });

  it("rejects unrelated objects under the same user folder as avatars", async () => {
    const admin = {
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  maybeSingle: async () => ({
                    data: {
                      avatar_url: "s3m:lily/pending-av/avatar.jpg",
                    },
                    error: null,
                  }),
                };
              },
            };
          },
        };
      },
    };
    const ok = await resolveProfileAvatarForMediaAccess(
      admin,
      "lily",
      "lily/pending-other/secret.jpg",
      mediaUrlCandidates("s3m:lily/pending-other/secret.jpg", "lily/pending-other/secret.jpg"),
    );
    expect(ok).toBe(false);
  });
});

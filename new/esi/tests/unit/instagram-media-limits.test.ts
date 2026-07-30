import { describe, expect, it } from "vitest";
import {
  formatInstagramMediaHint,
  INSTAGRAM_IMAGE_MAX_BYTES,
  INSTAGRAM_MEDIA_MAX_PER_POST,
  INSTAGRAM_VIDEO_MAX_BYTES,
  validateInstagramMediaBatch,
  validateInstagramMediaFile,
} from "@/lib/media/instagram-limits";
import {
  loungeMediaUserFolder,
  sanitizeLoungeMediaPath,
} from "@/lib/db/beta-lounge-attachments";
import { titleFromMessage } from "@/lib/db/beta-lounge";
import { sanitizeChatMessageBody } from "@/lib/chat/message-security";
import {
  ISSUE_ATTACHMENT_IMAGE_MAX_BYTES,
  ISSUE_ATTACHMENT_MAX_PER_ISSUE,
  ISSUE_ATTACHMENT_VIDEO_MAX_BYTES,
} from "@/lib/db/program-issue-attachments";

describe("instagram media limits", () => {
  it("accepts jpeg under 8 MB", () => {
    const result = validateInstagramMediaFile({
      contentType: "image/jpeg",
      byteSize: 2 * 1024 * 1024,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.kind).toBe("image");
      expect(result.maxBytes).toBe(INSTAGRAM_IMAGE_MAX_BYTES);
    }
  });

  it("rejects image over 8 MB", () => {
    const result = validateInstagramMediaFile({
      contentType: "image/png",
      byteSize: INSTAGRAM_IMAGE_MAX_BYTES + 1,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toMatch(/8 MB/);
      expect(result.message).not.toMatch(/Instagram/i);
    }
  });

  it("accepts mp4 under 100 MB", () => {
    const result = validateInstagramMediaFile({
      contentType: "video/mp4",
      byteSize: 50 * 1024 * 1024,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.kind).toBe("video");
  });

  it("rejects video over 100 MB", () => {
    const result = validateInstagramMediaFile({
      contentType: "video/mp4",
      byteSize: INSTAGRAM_VIDEO_MAX_BYTES + 1,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toMatch(/100 MB/);
    }
  });

  it("rejects unsupported mime types", () => {
    const result = validateInstagramMediaFile({
      contentType: "application/pdf",
      byteSize: 1024,
    });
    expect(result.ok).toBe(false);
  });

  it("enforces carousel max of 10", () => {
    const files = Array.from({ length: INSTAGRAM_MEDIA_MAX_PER_POST + 1 }, () => ({
      contentType: "image/jpeg",
      byteSize: 1000,
    }));
    const batch = validateInstagramMediaBatch(files);
    expect(batch.ok).toBe(false);
    if (!batch.ok) expect(batch.message).toMatch(/10/);
  });

  it("accepts a valid batch", () => {
    const batch = validateInstagramMediaBatch([
      { contentType: "image/jpeg", byteSize: 1024 },
      { contentType: "video/mp4", byteSize: 5 * 1024 * 1024 },
    ]);
    expect(batch.ok).toBe(true);
    if (batch.ok) expect(batch.items).toHaveLength(2);
  });

  it("exposes a human hint string without Instagram branding", () => {
    expect(formatInstagramMediaHint()).toMatch(/8 MB/);
    expect(formatInstagramMediaHint()).toMatch(/100 MB/);
    expect(formatInstagramMediaHint()).not.toMatch(/Instagram/i);
  });
});

describe("lounge media paths", () => {
  it("sanitizes user folder and path ownership", () => {
    const userId = "abc-123_user!";
    const folder = loungeMediaUserFolder(userId);
    expect(folder).toBe("abc-123_user");
    expect(sanitizeLoungeMediaPath(`uploads/${folder}/file.jpg`, userId)).toBe(
      `uploads/${folder}/file.jpg`,
    );
    expect(sanitizeLoungeMediaPath("uploads/other/file.jpg", userId)).toBeNull();
    expect(sanitizeLoungeMediaPath(`uploads/${folder}/../x.jpg`, userId)).toBeNull();
  });
});

describe("lounge message body with media", () => {
  it("allows empty body when allowEmpty is set", () => {
    expect(sanitizeChatMessageBody("", 4000, { allowEmpty: true })).toBe("");
  });

  it("titles media-only messages", () => {
    expect(titleFromMessage("", true)).toBe("Shared media");
    expect(titleFromMessage("hello world", true)).toBe("hello world");
  });
});

describe("beta hub attachments use instagram caps", () => {
  it("shares image/video and carousel limits with Instagram", () => {
    expect(ISSUE_ATTACHMENT_IMAGE_MAX_BYTES).toBe(INSTAGRAM_IMAGE_MAX_BYTES);
    expect(ISSUE_ATTACHMENT_VIDEO_MAX_BYTES).toBe(INSTAGRAM_VIDEO_MAX_BYTES);
    expect(ISSUE_ATTACHMENT_MAX_PER_ISSUE).toBe(INSTAGRAM_MEDIA_MAX_PER_POST);
  });
});

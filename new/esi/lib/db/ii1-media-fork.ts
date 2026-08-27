import { loadMomentsByIds, createProfileMoment, getProfileByUserId } from "@/lib/db/profiles";
import { replaceMomentProcessStamps } from "@/lib/db/process-stamps";
import { momentHasVisualContent } from "@/lib/morpho/moment-has-visual";
import type { ProcessStampDraft, ProcessStampRecord, ProfileMoment } from "@/types/profile";

export class Ii1MediaForkError extends Error {
  constructor(
    message: string,
    readonly code:
      | "not_found"
      | "own_post"
      | "not_public"
      | "no_visual"
      | "forbidden",
  ) {
    super(message);
    this.name = "Ii1MediaForkError";
  }
}

function forkCaption(authorHandle: string | undefined): string {
  const h = (authorHandle ?? "").replace(/^@+/g, "").trim();
  return h ? `Fork of @${h}` : "Fork";
}

function stampsToDrafts(records: ProcessStampRecord[]): ProcessStampDraft[] {
  return records.map((r) => ({
    label: r.label,
    faceMediaUrl: r.faceMediaUrl,
    faceMediaKind: r.faceMediaKind,
    options: (r.options ?? []).map((o) => ({
      label: o.label,
      mediaUrl: o.mediaUrl,
      mediaKind: o.mediaKind,
      sortOrder: o.sortOrder,
      focal: o.focal,
    })),
  }));
}

/** Copy a public photo / video / process post onto the viewer's profile. */
export async function forkMediaMoment(
  sourceMomentId: string,
  viewerUserId: string,
): Promise<ProfileMoment> {
  const [source] = await loadMomentsByIds([sourceMomentId]);
  if (!source) {
    throw new Ii1MediaForkError("Post not found", "not_found");
  }
  if (source.userId === viewerUserId) {
    throw new Ii1MediaForkError("You already own this post", "own_post");
  }
  if (source.visibility !== "public") {
    throw new Ii1MediaForkError("Only public posts can be forked", "not_public");
  }
  if (
    !momentHasVisualContent({
      mediaUrl: source.mediaUrl,
      mediaSlides: source.mediaSlides,
      processStamps: source.processStamps,
    })
  ) {
    throw new Ii1MediaForkError("This post has no media to fork", "no_visual");
  }

  const author =
    source.author?.handle ??
    (source.userId ? (await getProfileByUserId(source.userId))?.handle : undefined);

  const copy = await createProfileMoment({
    userId: viewerUserId,
    kind: source.kind === "project" ? "media" : source.kind,
    visibility: "private",
    caption: forkCaption(author),
    mediaUrl: source.mediaUrl,
    mediaKind: source.mediaKind,
    mediaSlides: source.mediaSlides,
    mediaObjectPosition: source.mediaObjectPosition,
    feedLayout: source.feedLayout,
    collage: source.collage,
    aspect: source.aspect,
    forkParentMomentId: sourceMomentId,
  });

  const stamps = source.processStamps ?? [];
  if (stamps.length > 0) {
    await replaceMomentProcessStamps({
      momentId: copy.id,
      ownerUserId: viewerUserId,
      drafts: stampsToDrafts(stamps),
      inheritMediaUrl: copy.mediaUrl ?? source.mediaUrl,
      inheritMediaKind: copy.mediaKind ?? source.mediaKind,
    });
  }

  const [withStamps] = await loadMomentsByIds([copy.id]);
  return withStamps ?? copy;
}

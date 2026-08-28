import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import {
  II1_PROCESS_MAX_STEPS,
  type Ii1MediaKind,
  type Ii1MediaStep,
  type Ii1Post,
} from "@/lib/morpho/post-formats";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

const MEDIA_ID_RE = /^(.+)--m\d+$/;

/** Parent post id when a search tile came from flattened media. */
export function searchPinPostId(pin: Ii1Pin): string {
  const match = MEDIA_ID_RE.exec(pin.id);
  return match?.[1] ?? pin.id;
}

function isRenderableUrl(url: string | undefined | null): url is string {
  const src = url?.trim() ?? "";
  if (!src) return false;
  if (src === "about:blank") return false;
  if (/^data:image\/(?:gif|png|jpeg|webp);base64,?$/i.test(src)) return false;
  return true;
}

function pushStep(
  out: Array<{ url: string; mediaKind: Ii1MediaKind; key: string }>,
  seen: Set<string>,
  step: Ii1MediaStep | undefined,
  _key: string,
) {
  if (!step) return;
  const raw = step.url?.trim() ?? "";
  if (!isRenderableUrl(raw)) return;
  const url = resolveMomentMediaRef(raw) ?? raw;
  if (seen.has(url)) return;
  seen.add(url);
  const mediaKind: Ii1MediaKind =
    step.mediaKind ?? (/\.(mp4|webm|mov)(\?|$)/i.test(url) ? "video" : "image");
  out.push({ url, mediaKind, key: _key });
}

/** Search grid may show more media steps per post than the process editor cap. */
export const SEARCH_MAX_MEDIA_PER_POST = 40;

/** Collect up to `max` renderable images/videos from a post (main, slides, process matrix). */
export function collectPostMediaSteps(post: Ii1Post, max = II1_PROCESS_MAX_STEPS) {
  const out: Array<{ url: string; mediaKind: Ii1MediaKind; key: string }> = [];
  const seen = new Set<string>();

  pushStep(out, seen, post.main, "main");
  for (const slide of post.slides ?? []) {
    if (out.length >= max) break;
    pushStep(out, seen, slide, `slide-${slide.id}`);
  }

  for (const stamp of post.process ?? []) {
    if (out.length >= max) break;
    pushStep(out, seen, stamp.face, `face-${stamp.id}`);
    for (const opt of stamp.options ?? []) {
      if (out.length >= max) break;
      pushStep(out, seen, opt, `opt-${opt.id}`);
    }
  }

  return out.slice(0, max);
}

/** Flatten posts into search grid pins (one tile per media step). */
export function postsToSearchMediaPins(
  posts: Ii1Post[],
  fallbackPins: Ii1Pin[] = [],
  maxMediaPerPost = SEARCH_MAX_MEDIA_PER_POST,
): Ii1Pin[] {
  const pins: Ii1Pin[] = [];

  for (const post of posts) {
    const media = collectPostMediaSteps(post, maxMediaPerPost);
    if (media.length === 0) continue;

    const handle = post.author?.handle ?? "unknown";
    const title = (post.projectTitle || post.caption || "Process").slice(0, 96);

    media.forEach((step, index) => {
      pins.push({
        id: `${post.id}--m${index}`,
        title,
        caption: post.caption || undefined,
        handle,
        displayName: post.author?.displayName,
        avatarUrl: sanitizeAvatarUrl(post.author?.avatarUrl) ?? undefined,
        src: step.url,
        aspect: post.aspect,
        mediaKind: step.mediaKind,
        createdAt: post.createdAt,
        projectId: post.projectId,
      });
    });
  }

  return pins.length > 0 ? pins : fallbackPins;
}

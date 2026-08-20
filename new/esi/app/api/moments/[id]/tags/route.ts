import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { listTagsForMoments, replaceMomentTags } from "@/lib/db/ii1-moment-tags";
import { notifyEngagementRecipient } from "@/lib/social/engagement-notify";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    const map = await listTagsForMoments([id]);
    return jsonOk(request, { tags: map.get(id) ?? [] });
  } catch (e) {
    return jsonError(request, 503, {
      code: "tags_failed",
      message: e instanceof Error ? e.message : "Could not load tags",
    });
  }
}

export async function PUT(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => ({}))) as {
    taggedUserIds?: unknown;
    tags?: unknown;
  };
  const taggedUserIds = Array.isArray(body.taggedUserIds)
    ? body.taggedUserIds.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const pinDrafts = Array.isArray(body.tags)
    ? body.tags.flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const rec = row as { userId?: unknown; x?: unknown; y?: unknown; cellKey?: unknown };
        const userId = String(rec.userId ?? "").trim();
        if (!userId) return [];
        return [
          {
            userId,
            x: typeof rec.x === "number" ? rec.x : Number(rec.x),
            y: typeof rec.y === "number" ? rec.y : Number(rec.y),
            cellKey: rec.cellKey != null ? String(rec.cellKey) : undefined,
          },
        ];
      })
    : [];

  try {
    const before = await listTagsForMoments([id]);
    const prevIds = new Set((before.get(id) ?? []).map((t) => t.userId));
    const saved = await replaceMomentTags({
      momentId: id,
      ownerUserId: user.id,
      taggedUserIds,
      tags: pinDrafts,
    });
    const added = saved.filter((t) => !prevIds.has(t.userId));
    if (added.length > 0) {
      after(async () => {
        for (const person of added) {
          await notifyEngagementRecipient({
            recipientId: person.userId,
            actorId: user.id,
            kind: "tag",
            targetId: id,
          });
        }
      });
    }
    return jsonOk(request, { tags: saved });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not save tags";
    const code = /owner/i.test(message) ? "forbidden" : "tags_save_failed";
    return jsonError(request, /owner|not found/i.test(message) ? 403 : 503, { code, message });
  }
}

import { NextResponse } from "next/server";
import { listExploreFeedItems, realMomentId } from "@/lib/db/explore-feed";
import { getCurrentUser } from "@/lib/auth/session";
import { rankSimilarPosts } from "@/lib/social/similar-posts";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const seedId = String(searchParams.get("id") || "").trim();
  if (!seedId) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  const user = await getCurrentUser();
  const items = await listExploreFeedItems(80, { viewerUserId: user?.id ?? null });
  const seed =
    items.find((i) => i.id === seedId || realMomentId(i.id) === realMomentId(seedId)) ?? null;
  if (!seed) {
    return NextResponse.json({ seed: null, similar: [] });
  }

  const similar = rankSimilarPosts(seed, items, 16);
  return NextResponse.json({ seed, similar });
}

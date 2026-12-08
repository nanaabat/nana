import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ii1MomentOpen } from "@/app/m/[id]/Ii1MomentOpen";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { getCurrentUser } from "@/lib/auth/session";
import { listExploreFeedItems } from "@/lib/db/explore-feed";
import { loadMomentsByIds, getProfileByUserId } from "@/lib/db/profiles";
import {
  getIi1DemoPost,
  II1_DEMO_POSTS,
  momentsToIi1Posts,
} from "@/lib/morpho/moment-to-ii1";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import { loadPublicMomentOgPreview } from "@/lib/social/ii1-post-og";
import { parseShareLandingParams } from "@/lib/social/share-modes";
import { rankSimilarPosts } from "@/lib/social/similar-posts";
import { getSiteMetadataBase } from "@/lib/seo/site-metadata";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { headers } from "next/headers";
import "@/app/ii1-feed.css";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams?:
    | Promise<{ view?: string; i?: string; stamp?: string; state?: string }>
    | { view?: string; i?: string; stamp?: string; state?: string };
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const host = (await headers()).get("host");
  const siteName = isDoudServing(host) ? "Doud" : "II.I";
  const preview = await loadPublicMomentOgPreview(id).catch(() => null);
  if (!preview) {
    return { title: titleForServingHost(host, "II.I"), robots: { index: false, follow: false } };
  }
  const path = `/m/${encodeURIComponent(id)}`;
  const base = getSiteMetadataBase();
  const ogImage = new URL(`${path}/opengraph-image`, base).toString();
  const title = titleForServingHost(host, preview.ogTitle);
  return {
    title,
    description: preview.ogDescription,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      siteName,
      title,
      description: preview.ogDescription,
      url: path,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: preview.ogDescription,
      images: [ogImage],
    },
  };
}

function momentAsFeedItem(moment: PortfolioFeedMoment): ExploreFeedItem {
  const author = moment.author ?? { handle: "member", displayName: "Member" };
  return {
    ...moment,
    author: {
      handle: author.handle || "member",
      displayName: author.displayName || author.handle || "Member",
      avatarUrl: author.avatarUrl,
      userId: "userId" in author ? author.userId : undefined,
    },
  };
}

export default async function MomentSharePage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const sp = (await Promise.resolve(searchParams ?? {})) as {
    view?: string;
    i?: string;
    stamp?: string;
    state?: string;
  };
  const landing = parseShareLandingParams(sp);
  const shareView = landing.view;

  const user = await getCurrentUser();
  const viewerHandle = user?.id
    ? ((await getProfileByUserId(user.id).catch(() => null))?.handle ?? null)
    : null;

  const demo = getIi1DemoPost(id);
  const [moment] = demo ? [null] : await loadMomentsByIds([id]);
  const seedPost = demo ?? momentsToIi1Posts(moment ? [moment] : [])[0];
  if (!seedPost) notFound();

  if (!demo) {
    const owner = Boolean(user?.id && moment?.userId && user.id === moment.userId);
    if (moment && moment.visibility !== "public" && !owner) notFound();
  }

  let feedMoments: PortfolioFeedMoment[] = [];
  if (demo) {
    feedMoments = II1_DEMO_POSTS.filter((p) => p.id !== demo.id).map((p) => ({
      id: p.id,
      kind: "media" as const,
      visibility: "public" as const,
      caption: p.caption ?? "",
      createdAt: p.createdAt ?? new Date().toISOString(),
      mediaUrl: p.main.url,
      mediaKind: p.mediaKind === "video" ? ("video" as const) : ("photo" as const),
      author: {
        handle: p.author?.handle ?? "ii1",
        displayName: p.author?.displayName ?? p.author?.handle ?? "II.I",
        avatarUrl: p.author?.avatarUrl,
      },
    }));
  } else if (moment) {
    const feedItems = await listExploreFeedItems(80, { viewerUserId: user?.id ?? null });
    const seedItem =
      feedItems.find((item) => item.id === id) ?? momentAsFeedItem(moment);
    const similar = rankSimilarPosts(seedItem, feedItems, 16);
    feedMoments = [
      moment,
      ...similar.filter((item) => item.id !== id).map((item) => item as PortfolioFeedMoment),
    ];
  }

  const posts = demo
    ? [demo, ...momentsToIi1Posts(feedMoments)]
    : momentsToIi1Posts(feedMoments);

  const deduped = posts.filter(
    (post, index, list) => list.findIndex((p) => p.id === post.id) === index,
  );

  return (
    <Ii1DesktopShell>
      <Ii1MomentOpen
        seedId={seedPost.id}
        posts={deduped}
        viewerSignedIn={Boolean(user)}
        viewerHandle={viewerHandle}
        shareView={shareView}
        shareStillIndex={landing.stillIndex}
        shareStampId={landing.stampId}
        shareStateId={landing.stateId}
      />
    </Ii1DesktopShell>
  );
}

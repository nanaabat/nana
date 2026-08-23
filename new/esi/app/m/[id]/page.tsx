import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ii1MomentOpen } from "@/app/m/[id]/Ii1MomentOpen";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { getCurrentUser } from "@/lib/auth/session";
import { loadMomentsByIds, getProfileByUserId } from "@/lib/db/profiles";
import { getIi1DemoPost, momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import { loadPublicMomentOgPreview } from "@/lib/social/ii1-post-og";
import { getSiteMetadataBase } from "@/lib/seo/site-metadata";
import "@/app/ii1-feed.css";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const preview = await loadPublicMomentOgPreview(id).catch(() => null);
  if (!preview) {
    return { title: "II.I", robots: { index: false, follow: false } };
  }
  const path = `/m/${encodeURIComponent(id)}`;
  const base = getSiteMetadataBase();
  const ogImage = new URL(`${path}/opengraph-image`, base).toString();
  return {
    title: preview.ogTitle,
    description: preview.ogDescription,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      siteName: "II.I",
      title: preview.ogTitle,
      description: preview.ogDescription,
      url: path,
      images: [{ url: ogImage, width: 1200, height: 630, alt: preview.ogTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: preview.ogTitle,
      description: preview.ogDescription,
      images: [ogImage],
    },
  };
}

export default async function MomentSharePage({ params }: PageProps) {
  const { id } = await params;
  const user = await getCurrentUser();
  const viewerHandle = user?.id
    ? ((await getProfileByUserId(user.id).catch(() => null))?.handle ?? null)
    : null;
  const demo = getIi1DemoPost(id);
  const [moment] = demo ? [null] : await loadMomentsByIds([id]);
  const post = demo ?? momentsToIi1Posts(moment ? [moment] : [])[0];
  if (!post) notFound();
  if (!demo) {
    const owner = Boolean(user?.id && moment?.userId && user.id === moment.userId);
    if (moment && moment.visibility !== "public" && !owner) notFound();
  }

  return (
    <Ii1DesktopShell>
      <Ii1MomentOpen post={post} viewerSignedIn={Boolean(user)} viewerHandle={viewerHandle} />
    </Ii1DesktopShell>
  );
}

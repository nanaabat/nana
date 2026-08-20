import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ii1MomentOpen } from "@/app/m/[id]/Ii1MomentOpen";
import { Ii1DesktopShell } from "@/components/feed/Ii1DesktopShell";
import { getCurrentUser } from "@/lib/auth/session";
import { loadMomentsByIds } from "@/lib/db/profiles";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import { getSiteMetadataBase } from "@/lib/seo/site-metadata";
import "@/app/ii1-feed.css";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const [moment] = await loadMomentsByIds([id]);
  if (!moment || moment.visibility !== "public") {
    return { title: "II.I" };
  }
  const title = (moment.caption || "Process").slice(0, 70);
  const handle = moment.author?.handle;
  const raw = resolveMomentMediaRef(moment.mediaUrl);
  const base = getSiteMetadataBase();
  const image =
    raw && raw.startsWith("http")
      ? raw
      : raw
        ? new URL(raw, base).toString()
        : undefined;
  return {
    title: handle ? `@${handle} · ${title}` : title,
    description: "Open this process on II.I. Scrub every moment behind the post.",
    openGraph: {
      title,
      description: "A process on II.I",
      url: `/m/${encodeURIComponent(id)}`,
      images: image ? [{ url: image }] : undefined,
    },
  };
}

export default async function MomentSharePage({ params }: PageProps) {
  const { id } = await params;
  const user = await getCurrentUser();
  const [moment] = await loadMomentsByIds([id]);
  if (!moment) notFound();
  const owner = Boolean(user?.id && moment.userId && user.id === moment.userId);
  if (moment.visibility !== "public" && !owner) notFound();

  const [post] = momentsToIi1Posts([moment]);
  if (!post) notFound();

  return (
    <Ii1DesktopShell>
      <Ii1MomentOpen post={post} viewerSignedIn={Boolean(user)} />
    </Ii1DesktopShell>
  );
}

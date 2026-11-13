import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticlePage } from "@/components/nana-aba-turkson/WritingPage";
import { articleBySlug } from "@/content/nana-aba-turkson";
import { assertNanaArchiveHost, nanaArchiveMetadata } from "@/lib/nana-aba-turkson/guard";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = articleBySlug(slug);
  if (!article) return { title: "Not found", robots: { index: false, follow: false } };
  return nanaArchiveMetadata({
    title: `${article.title} · Nana Aba Aprewa Turkson`,
    description: article.summary,
    path: `/writing/${article.slug}`,
  });
}

export default async function Page({ params }: Props) {
  await assertNanaArchiveHost();
  const { slug } = await params;
  const article = articleBySlug(slug);
  if (!article) notFound();
  return <ArticlePage article={article} />;
}

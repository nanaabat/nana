import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChangelogArticle } from "@/components/time-travel/ChangelogArticle";
import { getChangelogEntry, getChangelogSlugs } from "@/lib/copy/changelog";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  return getChangelogSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = getChangelogEntry(slug);
  if (!item) return { title: "Changelog · Esi" };
  return {
    title: `${item.title} | Changelog · Esi`,
    description: item.teaser,
  };
}

export default async function ChangelogArticlePage({ params }: Props) {
  const { slug } = await params;
  const item = getChangelogEntry(slug);
  if (!item) notFound();

  return (
    <div className="esi-tt-index mx-auto max-w-3xl">
      <Link href="/changelog" className="esi-tt-index__back esi-tt-index__back--top">
        ← All changelog entries
      </Link>
      <ChangelogArticle item={item} />
    </div>
  );
}

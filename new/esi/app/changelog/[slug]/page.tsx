import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChangelogArticle } from "@/components/time-travel/ChangelogArticle";
import { ChangelogShell } from "@/components/time-travel/ChangelogShell";
import { ESI_CHANGELOG } from "@/lib/copy/changelog";
import { fetchChangelogBySlug } from "@/lib/db/team-content";

type Props = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = true;

export async function generateStaticParams() {
  return ESI_CHANGELOG.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = await fetchChangelogBySlug(slug);
  if (!item) return { title: "Changelog · Esi" };
  return {
    title: `${item.title} | Changelog · Esi`,
    description: item.teaser,
  };
}

export default async function ChangelogArticlePage({ params }: Props) {
  const { slug } = await params;
  const item = await fetchChangelogBySlug(slug);
  if (!item) notFound();

  return (
    <ChangelogShell variant="detail">
      <ChangelogArticle item={item} />
    </ChangelogShell>
  );
}

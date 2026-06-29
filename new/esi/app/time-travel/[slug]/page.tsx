import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TeamThoughtArticle } from "@/components/time-travel/TeamThoughtArticle";
import { fetchAllTeamNewsSlugs, fetchTeamNewsBySlug } from "@/lib/db/team-content";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  return (await fetchAllTeamNewsSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = await fetchTeamNewsBySlug(slug);
  if (!item) return { title: "Time travel · Esi" };
  return {
    title: `${item.title} | Time travel · Esi`,
    description: item.teaser,
  };
}

export default async function TimeTravelArticlePage({ params }: Props) {
  const { slug } = await params;
  const item = await fetchTeamNewsBySlug(slug);
  if (!item) notFound();

  return (
    <div className="esi-tt-index mx-auto max-w-3xl">
      <Link href="/time-travel" className="esi-tt-index__back esi-tt-index__back--top">
        ← All team notes
      </Link>
      <TeamThoughtArticle item={item} />
    </div>
  );
}

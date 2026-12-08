import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import { TeamThoughtArticle } from "@/components/time-travel/TeamThoughtArticle";
import { TeamNotesShell } from "@/components/time-travel/TeamNotesShell";
import { TEAM_THOUGHTS } from "@/lib/copy/team-thoughts";
import { fetchTeamNewsBySlug } from "@/lib/db/team-content";

type Props = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = true;

export async function generateStaticParams() {
  return TEAM_THOUGHTS.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const host = (await headers()).get("host");
  const item = await fetchTeamNewsBySlug(slug);
  if (!item) return { title: titleForServingHost(host, "Time travel · Esi") };
  return {
    title: titleForServingHost(host, `${item.title} | Time travel · Esi`),
    description: item.teaser,
  };
}

export default async function TimeTravelArticlePage({ params }: Props) {
  const { slug } = await params;
  const item = await fetchTeamNewsBySlug(slug);
  if (!item) notFound();

  return (
    <TeamNotesShell>
      <TeamThoughtArticle item={item} />
    </TeamNotesShell>
  );
}

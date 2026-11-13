import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectView } from "@/components/nana-aba-turkson/ProjectView";
import { projectBySlug } from "@/content/nana-aba-turkson";
import { assertNanaArchiveHost, nanaArchiveMetadata } from "@/lib/nana-aba-turkson/guard";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = projectBySlug(slug);
  if (!project) return { title: "Not found", robots: { index: false, follow: false } };
  return nanaArchiveMetadata({
    title: `${project.title} · Nana Aba Aprewa Turkson`,
    description: project.summary,
    path: `/work/${project.slug}`,
  });
}

export default async function Page({ params }: Props) {
  await assertNanaArchiveHost();
  const { slug } = await params;
  const project = projectBySlug(slug);
  if (!project) notFound();
  return <ProjectView project={project} />;
}

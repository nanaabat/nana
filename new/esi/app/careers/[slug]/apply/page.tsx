import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CareersApplyForm } from "@/components/careers/CareersApplyForm";
import { CareersShell } from "@/components/careers/CareersShell";
import { careersRoles } from "@/lib/careers/careers-content";
import { getCareersRole } from "@/lib/careers/careers";
import { headers } from "next/headers";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import { titleForServingHost } from "@/lib/seo/doud-document-title";

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return careersRoles.map((role) => ({ slug: role.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const host = (await headers()).get("host");
  const doud = isDoudServing(host);
  const role = getCareersRole(slug);
  if (!role) {
    return buildPageMetadata({
      title: titleForServingHost(host, "Apply · Careers · Esi"),
      description: doud ? "Apply for an open role at Doud." : "Apply for an open role at Esi.",
      path: "/careers",
    });
  }
  return buildPageMetadata({
    title: titleForServingHost(host, `Apply · ${role.title} · Esi`),
    description: doud ? `Apply for ${role.title} at Doud.` : `Apply for ${role.title} at Esi.`,
    path: `/careers/${role.slug}/apply`,
  });
}

export default async function CareersApplyPage({ params }: Props) {
  const { slug } = await params;
  const role = getCareersRole(slug);
  if (!role) notFound();

  return (
    <CareersShell variant="detail">
      <CareersApplyForm role={role} />
    </CareersShell>
  );
}

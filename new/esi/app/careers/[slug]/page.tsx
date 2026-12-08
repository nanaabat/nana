import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CareersRoleDetail } from "@/components/careers/CareersRoleDetail";
import { CareersShell } from "@/components/careers/CareersShell";
import { careersRoles } from "@/lib/careers/careers-content";
import { getCareersRole } from "@/lib/careers/careers";
import { headers } from "next/headers";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import { isDoudServing } from "@/lib/config/doud-domain-env";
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
  const role = getCareersRole(slug);
  if (!role) {
    return buildPageMetadata({
      title: titleForServingHost(host, "Careers · Esi"),
      description: isDoudServing(host) ? "Open roles at Doud." : "Open roles at Esi.",
      path: "/careers",
    });
  }
  return buildPageMetadata({
    title: titleForServingHost(host, `${role.title} · Careers · Esi`),
    description: role.mission,
    path: `/careers/${role.slug}`,
  });
}

export default async function CareersRolePage({ params }: Props) {
  const { slug } = await params;
  const role = getCareersRole(slug);
  if (!role) notFound();

  return (
    <CareersShell variant="detail">
      <CareersRoleDetail role={role} />
    </CareersShell>
  );
}

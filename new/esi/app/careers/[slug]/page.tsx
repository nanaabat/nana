import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CareersRoleDetail } from "@/components/careers/CareersRoleDetail";
import { CareersShell } from "@/components/careers/CareersShell";
import { careersRoles } from "@/lib/careers/careers-content";
import { getCareersRole } from "@/lib/careers/careers";

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return careersRoles.map((role) => ({ slug: role.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const role = getCareersRole(slug);
  if (!role) return { title: "Careers · Esi" };
  return {
    title: `${role.title} · Careers · Esi`,
    description: role.mission,
  };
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

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CareersApplyForm } from "@/components/careers/CareersApplyForm";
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
  if (!role) return { title: "Apply · Careers · Esi" };
  return {
    title: `Apply · ${role.title} · Esi`,
    description: `Apply for ${role.title} at Esi.`,
  };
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

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { DoudCampusPricing } from "@/components/doud-campus/DoudCampusPricing";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { DOUD_CAMPUS_ACCOUNT_PATH } from "@/lib/doud-campus/program";
import "@/app/doud-campus.css";

export const metadata: Metadata = {
  title: "Doud Campus pricing",
  robots: { index: false, follow: false },
};

export default async function DoudCampusPricingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user?.email) redirect(DOUD_CAMPUS_ACCOUNT_PATH);
  if (!(await doudCampusSurfaceOpen(user.email))) notFound();

  const params = await searchParams;

  return (
    <CareersShell variant="campus">
      <DoudCampusPricing canceled={params.checkout === "canceled"} />
    </CareersShell>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { JoinDoudCampusForm } from "@/components/doud-campus/JoinDoudCampusForm";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { DOUD_CAMPUS_STUDENT_PRICE_USD } from "@/lib/doud-campus/program";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/doud-campus.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Join Doud Campus",
  description: `Join the Doud Campus student beta with your .edu email. Student Beta access is $${DOUD_CAMPUS_STUDENT_PRICE_USD.toFixed(2)} a month.`,
  path: "/joindoudcampus",
});

export default async function JoinDoudCampusPage() {
  const user = await getCurrentUser();
  if (!(await doudCampusSurfaceOpen(user?.email))) notFound();

  return (
    <CareersShell>
      <JoinDoudCampusForm signedInEmail={user?.email?.toLowerCase()} />
    </CareersShell>
  );
}

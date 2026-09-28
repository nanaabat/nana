import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { JoinDoudCampusForm } from "@/components/doud-campus/JoinDoudCampusForm";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/doud-campus.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Join Doud Campus",
  description: "Join Doud Campus, the student track. Use your school email. Paid student plan, price at checkout.",
  path: "/joindoudcampus",
});

export default async function JoinDoudCampusPage() {
  const user = await getCurrentUser();
  if (!(await doudCampusSurfaceOpen(user?.email))) notFound();

  return (
    <CareersShell variant="campus">
      <JoinDoudCampusForm signedInEmail={user?.email?.toLowerCase()} />
    </CareersShell>
  );
}

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { DoudCampusPricing } from "@/components/doud-campus/DoudCampusPricing";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { resolveDoudCampusSignupForUser } from "@/lib/doud-campus/resolve-signup";
import "@/app/doud-campus.css";

export const metadata: Metadata = {
  title: "Doud Campus plans",
  robots: { index: false, follow: false },
};

export default async function DoudCampusPricingPage() {
  const user = await getCurrentUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!user || !email) redirect("/joindoudcampus");
  if (!(await doudCampusSurfaceOpen(email))) notFound();

  const signup = await resolveDoudCampusSignupForUser({ id: user.id, email });
  if (!signup) redirect("/joindoudcampus");

  return (
    <CareersShell>
      <DoudCampusPricing />
    </CareersShell>
  );
}

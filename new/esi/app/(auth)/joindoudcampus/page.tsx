import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CareersShell } from "@/components/careers/CareersShell";
import { JoinDoudCampusForm } from "@/components/doud-campus/JoinDoudCampusForm";
import { DoudCampusPrivacyArticle } from "@/app/legal/doud-campus-privacy/page";
import { DoudCampusTermsArticle } from "@/app/legal/doud-campus-beta/page";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  buildPageMetadata,
} from "@/lib/seo/site-metadata";
import "@/app/doud-campus.css";

export const metadata: Metadata = buildPageMetadata({
  title: DEFAULT_SITE_TITLE,
  description: DEFAULT_SITE_DESCRIPTION,
  path: "/joindoudcampus",
});

export default async function JoinDoudCampusPage() {
  const user = await getCurrentUser();
  if (!(await doudCampusSurfaceOpen(user?.email))) notFound();

  return (
    <CareersShell>
      <JoinDoudCampusForm
        signedInEmail={user?.email?.toLowerCase()}
        terms={<DoudCampusTermsArticle />}
        privacy={<DoudCampusPrivacyArticle />}
      />
    </CareersShell>
  );
}

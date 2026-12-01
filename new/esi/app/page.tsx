import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DoudHome } from "@/components/doud-home/DoudHome";
import { NanaAbaTurksonPage } from "@/components/nana-aba-turkson/NanaAbaTurksonPage";
import { NANA_PAGE_DESCRIPTION, NANA_PAGE_TITLE } from "@/content/nana-aba-turkson";
import { getCurrentUser } from "@/lib/auth/session";
import { isNanaAbaTurksonHost } from "@/lib/config/public-hosts";
import { automaticPathForCampusMember } from "@/lib/doud-campus/opening-session";
import { DOUD_PUBLIC_ORIGIN } from "@/lib/doud/public-site";
import {
  DEFAULT_SITE_DESCRIPTION,
  buildPageMetadata,
} from "@/lib/seo/site-metadata";

export async function generateMetadata(): Promise<Metadata> {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (isNanaAbaTurksonHost(host)) {
    return {
      title: { absolute: NANA_PAGE_TITLE },
      description: NANA_PAGE_DESCRIPTION,
      alternates: { canonical: "https://nanaabaturkson.com/" },
      openGraph: {
        type: "website",
        siteName: NANA_PAGE_TITLE,
        title: NANA_PAGE_TITLE,
        description: NANA_PAGE_DESCRIPTION,
        url: "https://nanaabaturkson.com/",
        images: [],
      },
      twitter: {
        card: "summary",
        title: NANA_PAGE_TITLE,
        description: NANA_PAGE_DESCRIPTION,
      },
    };
  }
  return {
    ...buildPageMetadata({
      title: "Doud",
      description: DEFAULT_SITE_DESCRIPTION,
      path: "/",
    }),
    title: { absolute: "Doud" },
    metadataBase: new URL(`${DOUD_PUBLIC_ORIGIN}/`),
  };
}

/**
 * Public home. The older hero, scroll film, and chapter components stay in the
 * repo and are not rendered here.
 */
export default async function LandingPage() {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (isNanaAbaTurksonHost(host)) {
    return <NanaAbaTurksonPage />;
  }

  const sessionUser = await getCurrentUser();
  if (sessionUser) {
    redirect((await automaticPathForCampusMember(sessionUser.id)) ?? "/workspace");
  }

  return <DoudHome />;
}

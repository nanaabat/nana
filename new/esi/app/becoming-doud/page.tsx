import type { Metadata } from "next";
import { headers } from "next/headers";
import { BecomingDoudStage } from "@/components/marketing/BecomingDoudStage";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { BECOMING_DOUD_PATH } from "@/lib/nav/public-site-menu";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Becoming Doud · Esi",
  description: "Help shape a new way to create your dream car.",
  path: BECOMING_DOUD_PATH,
});

type BecomingDoudPageProps = {
  searchParams: Promise<{ ref?: string }>;
};

export default async function BecomingDoudPage({ searchParams }: BecomingDoudPageProps) {
  const params = await searchParams;
  const h = await headers();
  const theme = h.get("x-esi-theme") === "dark" ? "dark" : "light";

  return (
    <PublicMarketingShell>
      <BecomingDoudStage referralCode={params.ref} theme={theme} />
    </PublicMarketingShell>
  );
}

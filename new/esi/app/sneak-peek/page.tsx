import type { Metadata } from "next";
import { headers } from "next/headers";
import { SneakPeekStage } from "@/components/marketing/SneakPeekStage";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { SNEAK_PEEK_PATH } from "@/lib/nav/public-site-menu";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Sneak Peek · Esi",
  description: "Watch the line move, then take a place.",
  path: SNEAK_PEEK_PATH,
});

type SneakPeekPageProps = {
  searchParams: Promise<{ ref?: string }>;
};

export default async function SneakPeekPage({ searchParams }: SneakPeekPageProps) {
  const params = await searchParams;
  const h = await headers();
  const theme = h.get("x-esi-theme") === "dark" ? "dark" : "light";

  return (
    <PublicMarketingShell>
      <SneakPeekStage referralCode={params.ref} theme={theme} />
    </PublicMarketingShell>
  );
}

import type { Metadata } from "next";
import { headers } from "next/headers";
import { DoudtClickStage } from "@/components/marketing/DoudtClickStage";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { DOUDT_CLICK_PATH } from "@/lib/nav/public-site-menu";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "Doud't Click · Esi",
  description: "You were warned.",
  path: DOUDT_CLICK_PATH,
});

export default async function DoudtClickPage() {
  const h = await headers();
  const theme = h.get("x-esi-theme") === "dark" ? "dark" : "light";

  return (
    <PublicMarketingShell>
      <DoudtClickStage theme={theme} />
    </PublicMarketingShell>
  );
}

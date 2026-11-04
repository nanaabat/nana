import type { Metadata } from "next";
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

export default function DoudtClickPage() {
  return (
    <PublicMarketingShell>
      <DoudtClickStage />
    </PublicMarketingShell>
  );
}

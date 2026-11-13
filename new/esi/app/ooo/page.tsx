import type { Metadata } from "next";
import { OooEnginePage } from "@/components/ooo/OooEnginePage";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "OOO",
  description: "Memory for physical creation. What you make should remember how it became.",
  path: "/ooo",
});

export default function OooPage() {
  return (
    <PublicMarketingShell>
      <OooEnginePage />
    </PublicMarketingShell>
  );
}

import type { Metadata } from "next";
import { SneakPeekFilms } from "@/components/landing-aba/SneakPeekFilms";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/landing-fashion-collab.css";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "sneak peek",
  description: "A Blender clip, then Doud in pearl and matte.",
  path: "/sneak-peek",
});

export default function SneakPeekPage() {
  return (
    <PublicMarketingShell>
      <SneakPeekFilms />
    </PublicMarketingShell>
  );
}

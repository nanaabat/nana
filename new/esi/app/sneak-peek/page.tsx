import type { Metadata } from "next";
import { SneakPeekFilms } from "@/components/landing-aba/SneakPeekFilms";
import { PublicMarketingShell } from "@/components/marketing/PublicMarketingShell";
import { buildPageMetadata } from "@/lib/seo/site-metadata";
import "@/app/landing-fashion-collab.css";
import "@/app/public-marketing.css";

export const metadata: Metadata = buildPageMetadata({
  title: "sneak peek",
  description:
    "Doud looks at a model and suggests a change, draws a line on a chair, and takes a rough idea through review to a sized model.",
  path: "/sneak-peek",
});

export default function SneakPeekPage() {
  return (
    <PublicMarketingShell>
      <SneakPeekFilms />
    </PublicMarketingShell>
  );
}

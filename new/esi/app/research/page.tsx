import type { Metadata } from "next";
import { ResearchPage } from "@/components/nana-aba-turkson/ResearchPage";
import { assertNanaArchiveHost, nanaArchiveMetadata } from "@/lib/nana-aba-turkson/guard";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return nanaArchiveMetadata({
    title: "Research · Nana Aba Aprewa Turkson",
    description: "Investigations, research questions, and presentations.",
    path: "/research",
  });
}

export default async function Page() {
  await assertNanaArchiveHost();
  return <ResearchPage />;
}

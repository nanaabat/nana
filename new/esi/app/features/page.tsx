import type { Metadata } from "next";
import { FeaturesPage } from "@/components/nana-aba-turkson/FeaturesPage";
import { assertNanaArchiveHost, nanaArchiveMetadata } from "@/lib/nana-aba-turkson/guard";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return nanaArchiveMetadata({
    title: "Features · Nana Aba Aprewa Turkson",
    description: "Recognition and published features.",
    path: "/features",
  });
}

export default async function Page() {
  await assertNanaArchiveHost();
  return <FeaturesPage />;
}

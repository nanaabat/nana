import type { Metadata } from "next";
import { WorkPage } from "@/components/nana-aba-turkson/WorkPage";
import { assertNanaArchiveHost, nanaArchiveMetadata } from "@/lib/nana-aba-turkson/guard";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return nanaArchiveMetadata({
    title: "Work · Nana Aba Aprewa Turkson",
    description: "Things I have built, researched, designed, tested, and learned from.",
    path: "/work",
  });
}

export default async function Page() {
  await assertNanaArchiveHost();
  return <WorkPage />;
}

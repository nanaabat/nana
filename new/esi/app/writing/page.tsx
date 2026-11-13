import type { Metadata } from "next";
import { WritingPage } from "@/components/nana-aba-turkson/WritingPage";
import { assertNanaArchiveHost, nanaArchiveMetadata } from "@/lib/nana-aba-turkson/guard";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return nanaArchiveMetadata({
    title: "Writing · Nana Aba Aprewa Turkson",
    description: "Technical writing.",
    path: "/writing",
  });
}

export default async function Page() {
  await assertNanaArchiveHost();
  return <WritingPage />;
}

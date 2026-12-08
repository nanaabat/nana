import { headers } from "next/headers";
import { TestHoursEditor } from "@/components/issues/TestHoursEditor";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import "@/app/issue-care.css";

export async function generateMetadata() {
  const host = (await headers()).get("host");
  return { title: titleForServingHost(host, "Test hours · Esi") };
}

export default function TestHoursPage() {
  return (
    <main className="esi-report-page">
      <TestHoursEditor />
    </main>
  );
}

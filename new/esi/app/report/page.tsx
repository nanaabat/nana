import { Suspense } from "react";
import { headers } from "next/headers";
import { IssueReportForm } from "@/components/issues/IssueReportForm";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import "@/app/issue-care.css";

export async function generateMetadata() {
  const host = (await headers()).get("host");
  return {
    title: titleForServingHost(host, "Report · Esi"),
    description: "Report beta issues to Esi Issue Care",
  };
}

export default function ReportPage() {
  return (
    <main className="esi-report-page">
      <Suspense fallback={<p className="esi-report">Loading…</p>}>
        <IssueReportForm />
      </Suspense>
    </main>
  );
}

import { Suspense } from "react";
import { IssueReportForm } from "@/components/issues/IssueReportForm";
import "@/app/issue-care.css";

export const metadata = {
  title: "Report · Esi",
  description: "Report beta issues to Esi Issue Care",
};

export default function ReportPage() {
  return (
    <main className="esi-report-page">
      <Suspense fallback={<p className="esi-report">Loading…</p>}>
        <IssueReportForm />
      </Suspense>
    </main>
  );
}

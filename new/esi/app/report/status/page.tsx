import { headers } from "next/headers";
import { TesterStatusPortal } from "@/components/issues/TesterStatusPortal";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import "@/app/issue-care.css";

export async function generateMetadata() {
  const host = (await headers()).get("host");
  return { title: titleForServingHost(host, "My reports · Esi Issue Care") };
}

export default function ReportStatusPage() {
  return (
    <main className="esi-report-page">
      <div className="esi-report">
        <h1 className="esi-report-title">Your Issue Care status</h1>
        <TesterStatusPortal />
      </div>
    </main>
  );
}

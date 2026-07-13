import { TesterStatusPortal } from "@/components/issues/TesterStatusPortal";
import "@/app/issue-care.css";

export const metadata = {
  title: "My reports · Esi Issue Care",
};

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

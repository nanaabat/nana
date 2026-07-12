import { Suspense } from "react";
import { WeeklyCheckinForm } from "@/components/issues/WeeklyCheckinForm";
import "@/app/issue-care.css";

export const metadata = {
  title: "Weekly check-in · Esi",
};

export default function CheckinPage() {
  return (
    <main className="esi-report-page">
      <Suspense fallback={<p className="esi-report">Loading…</p>}>
        <WeeklyCheckinForm />
      </Suspense>
    </main>
  );
}

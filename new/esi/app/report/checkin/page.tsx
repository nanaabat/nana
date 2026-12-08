import { Suspense } from "react";
import { headers } from "next/headers";
import { WeeklyCheckinForm } from "@/components/issues/WeeklyCheckinForm";
import { titleForServingHost } from "@/lib/seo/doud-document-title";
import "@/app/issue-care.css";

export async function generateMetadata() {
  const host = (await headers()).get("host");
  return { title: titleForServingHost(host, "Weekly check-in · Esi") };
}

export default function CheckinPage() {
  return (
    <main className="esi-report-page">
      <Suspense fallback={<p className="esi-report">Loading…</p>}>
        <WeeklyCheckinForm />
      </Suspense>
    </main>
  );
}

import { TestHoursEditor } from "@/components/issues/TestHoursEditor";
import "@/app/issue-care.css";

export const metadata = {
  title: "Test hours · Esi",
};

export default function TestHoursPage() {
  return (
    <main className="esi-report-page">
      <TestHoursEditor />
    </main>
  );
}

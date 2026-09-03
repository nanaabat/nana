import { DashboardComingSoon } from "@/components/dashboard/DashboardComingSoon";
import "@/app/signup-chronicle.css";

export default function AccountApiPage() {
  return (
    <DashboardComingSoon
      title="API"
      body="Keys and scoped access for partners. Not open yet."
      href="/activity"
      hrefLabel="Overview"
    />
  );
}

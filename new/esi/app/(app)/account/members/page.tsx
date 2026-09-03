import { DashboardComingSoon } from "@/components/dashboard/DashboardComingSoon";
import "@/app/signup-chronicle.css";

export default function AccountMembersPage() {
  return (
    <DashboardComingSoon
      title="Members"
      body="Invite teammates on Teams plans. Not open yet."
      href="/account/plan"
      hrefLabel="Billing"
    />
  );
}

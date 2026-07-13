import { redirect } from "next/navigation";
import { BetaHubClient } from "@/components/beta/BetaHubClient";
import { canAccessBetaHub } from "@/lib/beta/hub-access";

export default async function BetaHubPage() {
  const access = await canAccessBetaHub();
  if (!access.ok) {
    redirect("/workspace");
  }
  return <BetaHubClient isLead={access.isLead} isStaff={access.isStaff} />;
}

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { PortfolioDashboard } from "@/components/dashboard/PortfolioDashboard";
import "../../dashboard.css";
import "@/app/signup-chronicle.css";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  return <PortfolioDashboard signedIn />;
}

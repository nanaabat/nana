import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { PortfolioDashboard } from "@/components/dashboard/PortfolioDashboard";
import "../../../dashboard.css";
import "@/app/signup-chronicle.css";

/** Post composer lives on the portfolio feed for now. */
export default async function PortfolioPostPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/portfolio/post");

  return (
    <div className="esi-portfolio-post">
      <p className="esi-account-panel__lede">
        Publish a moment to your public feed.{" "}
        <Link href="/dashboard" className="esi-inline-link">
          Open full feed
        </Link>
      </p>
      <PortfolioDashboard signedIn />
    </div>
  );
}

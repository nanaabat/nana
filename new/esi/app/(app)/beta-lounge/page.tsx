import { redirect } from "next/navigation";
import { BetaLoungeClient } from "@/components/beta/BetaLoungeClient";
import { getBetaMembershipForUser } from "@/lib/beta/membership";
import { isSchedulerHost } from "@/lib/beta/host-calendar";
import { getCurrentUser } from "@/lib/auth/session";
import Link from "next/link";

export default async function BetaLoungePage() {
  const user = await getCurrentUser();
  if (!user?.email) {
    redirect("/login?next=/beta-lounge");
  }

  const membership = await getBetaMembershipForUser(user.id, user.email);
  if (!membership.is_beta_engineer) {
    return (
      <div className="esi-beta-lounge">
        <div className="esi-beta-lounge__gate">
          <h1>Beta Lounge</h1>
          <p>
            Active beta membership required. Redeem your invite code on{" "}
            <Link href="/billing">Plan</Link> or apply on <Link href="/beta">Join the beta</Link>.
          </p>
          <p className="esi-beta-lounge__hint">
            Signed in as <strong>{user.email}</strong> — once your Pro · Beta subscription is active, this
            lounge unlocks automatically.
          </p>
        </div>
      </div>
    );
  }

  return (
    <BetaLoungeClient
      userEmail={user.email}
      isStaff={membership.is_staff}
      isHost={isSchedulerHost(user.email)}
    />
  );
}

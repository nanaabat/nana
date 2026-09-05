import { redirect } from "next/navigation";
import { BetaLoungeClient } from "@/components/beta/BetaLoungeClient";
import { getBetaMembershipForUser } from "@/lib/beta/membership";
import { getCurrentUser } from "@/lib/auth/session";
import { loungeChainInboxHref } from "@/lib/projects/line";
import Link from "next/link";

type PageProps = {
  searchParams: Promise<{ view?: string }>;
};

export default async function BetaLoungePage({ searchParams }: PageProps) {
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
            <Link href="/account/plan">Plan</Link> or apply on <Link href="/beta">Join the beta</Link>.
          </p>
          <p className="esi-beta-lounge__hint">
            Signed in as <strong>{user.email}</strong> once your Pro · Beta subscription is active, this
            lounge unlocks automatically.
          </p>
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const view = params.view === "book" || params.view === "kit" ? params.view : null;
  if (!view) {
    redirect(loungeChainInboxHref());
  }

  return (
    <BetaLoungeClient
      userId={user.id}
      userEmail={user.email}
      isStaff={membership.is_staff}
      initialView={view}
    />
  );
}

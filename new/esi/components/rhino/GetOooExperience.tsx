import Link from "next/link";
import { Card } from "@/components/ui/Card";
import type { OooSessionPayload } from "@/lib/ooo/session";

type Props = {
  signedIn: boolean;
  session: OooSessionPayload | null;
};

function BetaPaywall({ session }: { session: OooSessionPayload | null }) {
  if (!session) {
    return (
      <Card className="border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30">
        <h2 className="font-semibold">Sign in to continue</h2>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          Echo is included with the paid Esi beta. Sign in with the account you used at checkout.
        </p>
        <Link
          href="/login?next=/dashboard%3Fecho%3Dsetup"
          className="mt-4 inline-flex rounded-lg border border-[var(--esi-border)] bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)]"
        >
          Sign in
        </Link>
      </Card>
    );
  }

  const reason = session.block_reason;
  const title =
    reason === "subscription_missing"
      ? "Beta subscription required"
      : reason === "subscription_inactive"
        ? "Subscription not active"
        : reason === "hosted_core_missing"
          ? "Echo cloud starting up"
          : "Beta access required";

  const body =
    reason === "subscription_missing" || reason === "subscription_inactive"
      ? "Echo and Time Machine travel are part of the $20/mo Esi beta. Subscribe to unlock setup on your dashboard."
      : reason === "hosted_core_missing"
        ? "Hosted OOO Core is not wired on this site yet. Your subscription is OK — try again after the next deploy."
        : "Your account does not have Echo beta access yet.";

  return (
    <Card className="border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-[var(--esi-text-muted)]">{body}</p>
      {(reason === "subscription_missing" || reason === "subscription_inactive") && (
        <Link
          href="/billing"
          className="mt-4 inline-flex rounded-lg border border-[var(--esi-border)] bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)]"
        >
          Billing &amp; plan
        </Link>
      )}
    </Card>
  );
}

/** Shown only when signed in but not subscribed — ready users redirect to dashboard. */
export function GetOooExperience({ signedIn, session }: Props) {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold">Echo</h1>
        <p className="mt-2 text-[var(--esi-text-muted)]">
          Travel through your model&apos;s timeline — land on any moment exactly as it was. Echo works
          inside Rhino 7 and 8 on Windows; setup lives on your dashboard after you subscribe.
        </p>
      </div>

      {!signedIn || !session?.ready ? (
        <BetaPaywall session={signedIn ? session : null} />
      ) : (
        <Card className="p-6">
          <p className="text-sm text-[var(--esi-text-muted)]">
            Your account is ready. Continue on the dashboard to set up this PC.
          </p>
          <Link
            href="/dashboard?echo=setup"
            className="mt-4 inline-flex rounded-lg border border-[var(--esi-border)] bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)]"
          >
            Open Echo setup
          </Link>
        </Card>
      )}
    </div>
  );
}

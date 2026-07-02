import Link from "next/link";
import { RhinoConnectWizard } from "@/components/rhino/RhinoConnectWizard";
import { Card } from "@/components/ui/Card";
import type { OooSessionPayload } from "@/lib/ooo/session";

const STEPS = [
  { n: 1, title: "Subscribe", body: "Active Esi beta ($20/mo) — Echo is included." },
  { n: 2, title: "Set up this PC", body: "One click adds Echo to Rhino (7 or 8) and links your account." },
  { n: 3, title: "Connect", body: "Open a saved .3dm in Rhino and run OooConnect." },
  { n: 4, title: "Travel", body: "Time Machine → Live · OOO — your timeline, online and in Rhino." },
] as const;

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
          href="/login?next=/get-ooo"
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
          ? "OOO cloud starting up"
          : "Beta access required";

  const body =
    reason === "subscription_missing" || reason === "subscription_inactive"
      ? "Echo and the online Time Machine are part of the $20/mo Esi beta. Subscribe to unlock setup."
      : reason === "hosted_core_missing"
        ? "Hosted OOO Core is not wired on this site yet. Your subscription is OK — try again after the next deploy."
        : "Your account does not have OOO beta access yet.";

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

export function GetOooExperience({ signedIn, session }: Props) {
  const betaReady = Boolean(session?.ready);
  const coreOnline =
    session?.ooo_endpoint &&
    !session.ooo_endpoint.includes("127.0.0.1") &&
    !session.ooo_endpoint.includes("localhost");

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-8">
      <div>
        <h1 className="text-2xl font-semibold">Echo</h1>
        <p className="mt-2 text-[var(--esi-text-muted)]">
          Your model&apos;s memory. Echo keeps every moment of your model so you can travel back to any
          of them — set up once per PC, and your timeline follows you everywhere.
        </p>
        {coreOnline && (
          <p className="mt-2 text-xs text-green-700">
            Echo cloud online: <code>{session!.ooo_endpoint}</code>
          </p>
        )}
      </div>

      {!betaReady && <BetaPaywall session={signedIn ? session : null} />}

      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Esi Desktop</h2>
          <p className="text-sm text-[var(--esi-text-muted)]">
            Browse vaults and Studio on your machine. Same beta account — auto-configures to this site.
          </p>
          <Link
            href="/download/desktop"
            className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] hover:bg-[var(--esi-surface-elevated)]"
          >
            Download desktop
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Echo in Rhino</h2>
          <p className="text-sm text-[var(--esi-text-muted)]">
            Works inside Rhino 7 and 8 on Windows. One setup script adds Echo and links your Esi
            account — Rhino 6 is not supported in beta.
          </p>
        </div>
      </Card>

      <ol className="grid gap-3 sm:grid-cols-2">
        {STEPS.map((s) => (
          <li
            key={s.n}
            className="rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] p-4"
          >
            <span className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
              Step {s.n}
            </span>
            <p className="mt-1 font-medium">{s.title}</p>
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">{s.body}</p>
          </li>
        ))}
      </ol>

      {betaReady && <RhinoConnectWizard session={session} />}

      <p className="text-center text-sm text-[var(--esi-text-muted)]">
        Already connected?{" "}
        <Link href="/studio" className="underline hover:text-[var(--esi-text)]">
          Open Studio
        </Link>
      </p>
    </div>
  );
}

import Link from "next/link";
import { RhinoConnectWizard } from "@/components/rhino/RhinoConnectWizard";
import { Card } from "@/components/ui/Card";

const STEPS = [
  { n: 1, title: "Install", body: "Esi Desktop and/or OOO for Rhino (.rhp)." },
  { n: 2, title: "Authorize", body: "Sign in here, then authorize this PC (config.json)." },
  { n: 3, title: "Connect", body: "In Rhino: OooConnect on your .3dm file." },
  { n: 4, title: "Studio", body: "Open Time Machine — Live · OOO shows your timeline." },
] as const;

export function GetOooExperience() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-8">
      <div>
        <h1 className="text-2xl font-semibold">Get OOO</h1>
        <p className="mt-2 text-[var(--esi-text-muted)]">
          Download, authorize once, connect in Rhino — your versions and branches build on Esi without
          starting a local server.
        </p>
      </div>

      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Esi Desktop</h2>
          <p className="text-sm text-[var(--esi-text-muted)]">
            Sign-in and vault browsing. Test builds point at esi-test automatically.
          </p>
          <Link
            href="/download/desktop"
            className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] hover:bg-[var(--esi-surface-elevated)]"
          >
            Download desktop
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">OOO for Rhino</h2>
          <p className="text-sm text-[var(--esi-text-muted)]">
            Record moments from Rhino. Install the .rhp, then authorize below.
          </p>
          <p className="text-xs text-[var(--esi-text-muted)]">
            Plugin build: see{" "}
            <code className="text-[var(--esi-text)]">ooo/connectors/ooo-for-rhino</code> in the repo.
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

      <RhinoConnectWizard />

      <p className="text-center text-sm text-[var(--esi-text-muted)]">
        Already connected?{" "}
        <Link href="/studio" className="underline hover:text-[var(--esi-text)]">
          Open Studio
        </Link>
      </p>
    </div>
  );
}

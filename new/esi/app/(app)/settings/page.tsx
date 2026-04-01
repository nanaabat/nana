import Link from "next/link";
import { DesktopDownloadCard } from "@/components/desktop/DesktopDownloadCard";

export default function SettingsPage() {
  return (
    <div className="esi-settings-page mx-auto max-w-2xl space-y-10">
      <div>
        <h2 className="text-lg font-semibold text-[var(--esi-text)]">Settings</h2>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          Account, desktop, and how Esi splits <strong className="text-[var(--esi-text)]">vault engines (OOO)</strong> from{" "}
          <strong className="text-[var(--esi-text)]">AI assistants</strong>.
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--esi-text)]">Esi Desktop</h3>
        <p className="text-sm text-[var(--esi-text-muted)]">
          Install the Windows app for local vault workspaces and OOO-aware checkpoints.
        </p>
        <DesktopDownloadCard />
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--esi-text)]">Vault timeline (OOO models)</h3>
        <p className="text-sm text-[var(--esi-text-muted)]">
          OOO model version names describe which <strong className="text-[var(--esi-text)]">engine bundle</strong> applies to
          your vault timeline — commits, lanes, pointers, merge — not which LLM writes chat replies.
        </p>
        <p className="text-sm text-[var(--esi-text-muted)]">
          Lens names you may see in the product include{" "}
          <strong className="text-[var(--esi-text)]">Moment</strong>, <strong className="text-[var(--esi-text)]">Echo</strong>,{" "}
          <strong className="text-[var(--esi-text)]">Trace</strong>, <strong className="text-[var(--esi-text)]">Snapshot</strong>, and{" "}
          <strong className="text-[var(--esi-text)]">Chronicle</strong>. What is enabled depends on vault configuration and
          deploy flags.
        </p>
        <p className="text-sm text-[var(--esi-text-muted)]">
          The <strong className="text-[var(--esi-text)]">Echo</strong> stack in this release is{" "}
          <code className="rounded bg-[var(--esi-bg)] px-1.5 py-0.5 font-mono text-xs text-[var(--esi-text)]">OOO-ECHO-r1</code>{" "}
          (FS + COMMIT + MAP + PTR; MERGE optional). Module IDs include{" "}
          <code className="font-mono text-xs text-[var(--esi-text-muted)]">OOO-COMMIT-1</code>,{" "}
          <code className="font-mono text-xs text-[var(--esi-text-muted)]">OOO-MAP-1</code>,{" "}
          <code className="font-mono text-xs text-[var(--esi-text-muted)]">OOO-FILE-1</code>,{" "}
          <code className="font-mono text-xs text-[var(--esi-text-muted)]">OOO-PTR-1</code>, and related pillars.
        </p>
        <p className="text-sm text-[var(--esi-text-muted)]">
          Integrators:{" "}
          <a
            href="/api/ooo/engine-manifest"
            className="font-mono text-xs text-[var(--esi-accent)] underline-offset-2 hover:underline"
          >
            GET /api/ooo/engine-manifest
          </a>
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--esi-text)]">AI assistants &amp; composer</h3>
        <p className="text-sm text-[var(--esi-text-muted)]">
          Claude, Gemini, Grok, Composer 2, and other inference models are separate from OOO. Plans, pools, and list rates
          are summarized in documentation — we have not duplicated full pricing tables here.
        </p>
        <p className="text-sm">
          <Link href="/docs/get-started/models-pricing" className="text-[var(--esi-accent)] underline-offset-2 hover:underline">
            Open Models &amp; Pricing in docs
          </Link>
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--esi-text)]">Billing &amp; account</h3>
        <p className="text-sm text-[var(--esi-text-muted)]">
          Plan changes and usage summaries live on the billing page. Per-feature toggles for enterprise identity (SSO) are not
          exposed in Settings yet.
        </p>
        <p className="text-sm">
          <Link href="/billing" className="text-[var(--esi-accent)] underline-offset-2 hover:underline">
            Go to Billing &amp; Plan
          </Link>
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--esi-border)] border-dashed bg-[var(--esi-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--esi-text)]">Not in Settings yet</h3>
        <ul className="list-inside list-disc space-y-2 text-sm text-[var(--esi-text-muted)]">
          <li>One screen to set default OOO lens and default AI model for every vault (web vs desktop may still differ).</li>
          <li>Self-serve SSO / SCIM — contact support if you need it.</li>
          <li>In-app notification and locale preferences — not implemented here.</li>
        </ul>
        <p className="text-sm text-[var(--esi-text-muted)]">
          For a fuller &quot;what exists vs what we have not built&quot; list, see{" "}
          <Link href="/docs/help" className="text-[var(--esi-accent)] underline-offset-2 hover:underline">
            Help &amp; support
          </Link>{" "}
          in the docs.
        </p>
      </section>
    </div>
  );
}

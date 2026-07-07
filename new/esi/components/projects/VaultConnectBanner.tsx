"use client";

import Link from "next/link";
import { OOO_CONNECT_COPY } from "@/lib/ooo/chronicle-identity";

type VaultConnectBannerProps = {
  vaultTitle: string;
  vaultId: string;
  variant?: "compact" | "full";
};

/** Empty vault — OooConnect binds the folder; no CLI wall on every vault click. */
export function VaultConnectBanner({ vaultTitle, vaultId, variant = "compact" }: VaultConnectBannerProps) {
  const isFull = variant === "full";

  return (
    <section
      id="connect"
      className="scroll-mt-24 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5"
      aria-labelledby="vault-connect-heading"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-text-muted)]">
        OOO Connect
      </p>
      <h2 id="vault-connect-heading" className="mt-1 text-lg font-semibold text-[var(--esi-text)]">
        Waiting for first History sync
      </h2>
      <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
        <strong className="text-[var(--esi-text)]">{vaultTitle}</strong> is linked on web. In Rhino,
        open your saved file and run <code className="rounded bg-[var(--esi-bg)] px-1 text-xs">OooConnect</code>{" "}
        — it writes <code className="rounded bg-[var(--esi-bg)] px-1 text-xs">.ooo/config.json</code> and
        History appears here. {OOO_CONNECT_COPY.bind}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/get-ooo"
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-accent)] px-4 py-2 text-sm font-medium text-[var(--esi-on-accent)] hover:bg-[var(--esi-accent-hover)]"
        >
          Connect in Rhino
        </Link>
        <Link
          href="/studio"
          className="inline-flex items-center justify-center rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface)] px-4 py-2 text-sm font-medium text-[var(--esi-text)] hover:bg-[var(--esi-bg)]"
        >
          Open Time machine
        </Link>
        <Link
          href={`/projects/${vaultId}#legacy-upload`}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-[var(--esi-text-muted)] hover:text-[var(--esi-text)]"
        >
          Legacy web upload
        </Link>
      </div>

      {isFull ? (
        <p className="mt-4 text-xs text-[var(--esi-text-muted)]">{OOO_CONNECT_COPY.legacyUpload}</p>
      ) : (
        <p className="mt-4 text-xs text-[var(--esi-text-muted)]">
          Vault id <code className="rounded bg-[var(--esi-bg)] px-1">{vaultId}</code> — copied into
          Connect automatically.{" "}
          <Link href={`/projects/${vaultId}?setup=1#connect`} className="text-[var(--esi-accent)] hover:underline">
            Advanced setup
          </Link>
        </p>
      )}
    </section>
  );
}

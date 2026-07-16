"use client";

import Link from "next/link";
import {
  GOS_CLI_DOWNLOAD_API,
  GOS_CLI_ZIP_FILENAME,
  GOS_CORE_MONTHLY_USD,
} from "@/lib/constants/gos";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import { buildCheckoutPath } from "@/lib/pricing/tiers";

type GosCliDownloadExperienceProps = {
  isLoggedIn?: boolean;
  hasPaidAccess?: boolean;
};

export function GosCliDownloadExperience({
  isLoggedIn = false,
  hasPaidAccess = false,
}: GosCliDownloadExperienceProps) {
  const checkoutHref = buildCheckoutPath({ product: "gos", cycle: "monthly" });

  return (
    <div className="esi-gos-cli-download space-y-8">
      <header className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-[0.08em] text-[var(--esi-text-muted)]">
          Optional · Git-style
        </p>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--esi-text)]">
          Download GOS CLI
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-[var(--esi-text-muted)]">
          Terminal client for Seal, Pull, Zip, and status (like git for CAD sheets). Most people
          use Desk or Desktop instead. CLI needs Node 18+ and a paid GOS account (
          ${GOS_CORE_MONTHLY_USD}/mo list price).
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <a
          href={GOS_CLI_DOWNLOAD_API}
          className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] bg-[var(--esi-accent)] px-6 py-3 text-sm font-semibold text-[var(--esi-on-accent)]"
          download={GOS_CLI_ZIP_FILENAME}
        >
          Download {GOS_CLI_ZIP_FILENAME}
        </a>
        {!hasPaidAccess ? (
          <Link
            href={isLoggedIn ? checkoutHref : `${BEGIN_PATH}?next=${encodeURIComponent(checkoutHref)}`}
            className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-6 py-3 text-sm font-semibold text-[var(--esi-text)]"
          >
            {isLoggedIn ? "Subscribe to GOS" : "Get started"}
          </Link>
        ) : (
          <Link
            href="/workspace"
            className="inline-flex items-center justify-center rounded-[var(--esi-workspace-radius-sm)] border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-6 py-3 text-sm font-semibold text-[var(--esi-text)]"
          >
            Open workspace
          </Link>
        )}
      </div>

      <section className="space-y-3 rounded-[var(--esi-workspace-radius)] bg-[var(--esi-surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--esi-text)]">Install</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text-muted)]">
          <li>Unzip {GOS_CLI_ZIP_FILENAME}.</li>
          <li>
            From that folder:{" "}
            <code className="text-[var(--esi-text)]">npm link</code> (or run{" "}
            <code className="text-[var(--esi-text)]">node bin/gos.js</code>).
          </li>
          <li>
            Set{" "}
            <code className="text-[var(--esi-text)]">ESI_WEB_ORIGIN=https://tryesi.com</code> and{" "}
            <code className="text-[var(--esi-text)]">ESI_ACCESS_TOKEN</code> (Bearer JWT from your
            signed-in Esi session).
          </li>
          <li>
            <code className="text-[var(--esi-text)]">gos clone --vault &lt;id&gt;</code> then{" "}
            <code className="text-[var(--esi-text)]">gos seal ./model.3dm</code>.
          </li>
        </ol>
      </section>

      <p className="text-sm text-[var(--esi-text-muted)]">
        Prefer the app?{" "}
        <Link href="/download/desktop" className="underline underline-offset-2">
          Download Esi Desktop
        </Link>
        .
      </p>
    </div>
  );
}

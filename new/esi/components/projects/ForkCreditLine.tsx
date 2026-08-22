"use client";

import Link from "next/link";
import type { ForkPackageCredit } from "@/lib/ooo/fork-package";

type Props = {
  credit?: ForkPackageCredit | null;
  forkParentId?: string | null;
  parentTitle?: string | null;
  licenseKey?: string | null;
};

/**
 * Based on / Continued by credit line for forked vaults (ADR-016).
 */
export function ForkCreditLine({ credit, forkParentId, parentTitle, licenseKey }: Props) {
  if (!forkParentId && !credit) return null;

  const basedTitle = credit?.based_on.title || parentTitle || "parent vault";
  const basedHref =
    credit?.based_on.url ||
    (credit?.based_on.project_id
      ? `/projects/${credit.based_on.project_id}?tab=chronicle`
      : forkParentId
        ? `/projects/${forkParentId}?tab=chronicle`
        : null);
  const continued = credit?.continued_by.display_name || "you";
  const license = (licenseKey || "").trim();
  const showLicense = license && license.toLowerCase() !== "none";

  return (
    <p className="text-sm text-[var(--esi-text-muted)]">
      Based on{" "}
      {basedHref ? (
        <Link href={basedHref} className="text-[var(--esi-accent)] hover:underline">
          {basedTitle}
        </Link>
      ) : (
        <span className="text-[var(--esi-text)]">{basedTitle}</span>
      )}
      {" · "}
      Continued by <span className="text-[var(--esi-text)]">{continued}</span>
      {showLicense ? (
        <>
          {" · "}
          License: <span className="text-[var(--esi-text)]">{license}</span>
        </>
      ) : null}
    </p>
  );
}

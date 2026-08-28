"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { threadLineHref, vaultLineHref } from "@/lib/projects/line";
import { isOpenPinupStatus } from "@/lib/projects/vault-process";
import { filterByVaultSearch } from "@/lib/projects/vault-search";

type OpenSession = {
  id: string;
  title: string;
  status: string;
};

type Props = {
  projectId: string;
  searchQuery?: string;
  onOpenChronicle: () => void;
  onOpenOfficeHours: () => void;
  onOpenChecks: () => void;
  initialPinupId?: string | null;
};

export function CritPanel({
  projectId,
  searchQuery = "",
  onOpenChronicle,
  onOpenOfficeHours,
  onOpenChecks,
  initialPinupId,
}: Props) {
  const [openSessions, setOpenSessions] = useState<OpenSession[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/pull-requests`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as {
      pull_requests?: OpenSession[];
      error?: string;
    };
    if (!res.ok) {
      setError(json.error || "Could not load open Office Hours for Crit.");
      return;
    }
    const rows = Array.isArray(json.pull_requests) ? json.pull_requests : [];
    setOpenSessions(rows.filter((p) => isOpenPinupStatus(p.status)));
    setError(null);
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (initialPinupId) onOpenOfficeHours();
  }, [initialPinupId, onOpenOfficeHours]);

  const filtered = useMemo(
    () => filterByVaultSearch(openSessions, searchQuery),
    [openSessions, searchQuery],
  );

  return (
    <section className="esi-vault-desk__section" aria-label="Crit">
      <div className="esi-vault-desk__card-head">
        <div>
          <p className="esi-vault-desk__kicker">Crit</p>
          <p className="esi-vault-desk__hint">Studio looking on open Office Hours or Seals.</p>
        </div>
      </div>

      <div className="esi-vault-desk__empty-actions">
        <button type="button" className="esi-vault-desk__btn esi-vault-desk__btn--primary" onClick={onOpenChronicle}>
          Crit on sheet
        </button>
        <button type="button" className="esi-vault-desk__btn" onClick={onOpenOfficeHours}>
          Office Hours
        </button>
        <button type="button" className="esi-vault-desk__btn" onClick={onOpenChecks}>
          Checks
        </button>
        <Link href={vaultLineHref(projectId)} className="esi-vault-desk__btn">
          Vault Line
        </Link>
      </div>

      {error ? <p className="esi-vault-hub__warn">{error}</p> : null}

      <div className="esi-vault-look">
        <p className="esi-vault-desk__kicker">Open for Crit</p>
        {filtered.length === 0 ? (
          <p className="esi-vault-desk__lede">
            {searchQuery.trim()
              ? "No Office Hours match your search."
              : "No open Office Hours. Start one or Crit a sheet."}
          </p>
        ) : (
          <ul className="esi-vault-pinups">
            {filtered.map((p) => (
              <li key={p.id} className="esi-vault-pinups__row">
                <Link href={threadLineHref(projectId, p.id)} className="esi-vault-pinups__pick">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

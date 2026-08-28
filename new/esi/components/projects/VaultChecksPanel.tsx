"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CHECKS_TAB_COPY,
  VAULT_PROCESS_STEPS,
  checkNameLabel,
  isOpenPinupStatus,
  summarizePinupChecks,
  vaultProcessStepLabel,
  type ProcessCheckRow,
} from "@/lib/projects/vault-process";
import { threadLineHref } from "@/lib/projects/line";
import { filterByVaultSearch } from "@/lib/projects/vault-search";

type SessionRow = {
  id: string;
  title: string;
  status: string;
  source_branch?: string;
  target_branch?: string;
};

type SessionWithChecks = SessionRow & {
  checks: ProcessCheckRow[];
  summary: ReturnType<typeof summarizePinupChecks>;
};

type Props = {
  projectId: string;
  searchQuery?: string;
  onOpenCrit: () => void;
  onOpenOfficeHours: () => void;
  onOpenPinup: () => void;
};

export function VaultChecksPanel({
  projectId,
  searchQuery = "",
  onOpenCrit,
  onOpenOfficeHours,
  onOpenPinup,
}: Props) {
  const [openRows, setOpenRows] = useState<SessionWithChecks[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const boardRes = await fetch(`/api/projects/${projectId}/office-hours`, { cache: "no-store" });
    if (boardRes.ok) {
      const board = (await boardRes.json().catch(() => ({}))) as {
        office_hours?: SessionRow[];
        error?: string;
      };
      const open = Array.isArray(board.office_hours) ? board.office_hours : [];
      const withChecks: SessionWithChecks[] = [];
      for (const p of open) {
        const cRes = await fetch(`/api/projects/${projectId}/pull-requests/${p.id}/checks`, {
          cache: "no-store",
        });
        const cJson = (await cRes.json().catch(() => ({}))) as { checks?: ProcessCheckRow[] };
        const checks = Array.isArray(cJson.checks) ? cJson.checks : [];
        withChecks.push({ ...p, checks, summary: summarizePinupChecks(checks) });
      }
      setOpenRows(withChecks);
      setError(null);
      setLoading(false);
      return;
    }

    const res = await fetch(`/api/projects/${projectId}/pull-requests`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as {
      pull_requests?: SessionRow[];
      error?: string;
    };
    if (!res.ok) {
      setError(json.error || "Could not load Checks.");
      setLoading(false);
      return;
    }
    const all = Array.isArray(json.pull_requests) ? json.pull_requests : [];
    const open = all.filter((p) => isOpenPinupStatus(p.status));
    const withChecks: SessionWithChecks[] = [];
    for (const p of open) {
      const cRes = await fetch(`/api/projects/${projectId}/pull-requests/${p.id}/checks`, {
        cache: "no-store",
      });
      const cJson = (await cRes.json().catch(() => ({}))) as { checks?: ProcessCheckRow[] };
      const checks = Array.isArray(cJson.checks) ? cJson.checks : [];
      withChecks.push({ ...p, checks, summary: summarizePinupChecks(checks) });
    }
    setOpenRows(withChecks);
    setError(null);
    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredRows = useMemo(
    () => filterByVaultSearch(openRows, searchQuery),
    [openRows, searchQuery],
  );

  return (
    <section className="esi-vault-desk__section esi-vault-hub__panel" aria-label="Checks">
      <div className="esi-vault-desk__card-head">
        <div>
          <p className="esi-vault-desk__kicker">Checks</p>
          <p className="esi-vault-desk__hint">{CHECKS_TAB_COPY}</p>
        </div>
        <div className="esi-vault-desk__head-actions">
          <button type="button" className="esi-vault-desk__chip" onClick={onOpenOfficeHours}>
            Office Hours
          </button>
          <button type="button" className="esi-vault-desk__chip" onClick={onOpenCrit}>
            Crit
          </button>
          <button type="button" className="esi-vault-desk__chip" onClick={onOpenPinup}>
            Pinup
          </button>
        </div>
      </div>

      <ol className="esi-vault-process" aria-label="Vault process">
        {VAULT_PROCESS_STEPS.map((step) => (
          <li key={step} className="esi-vault-process__step">
            {vaultProcessStepLabel(step)}
          </li>
        ))}
      </ol>

      {error ? <p className="esi-vault-hub__warn">{error}</p> : null}
      {loading ? <p className="esi-vault-desk__lede">Loading Checks…</p> : null}

      <div className="esi-vault-look">
        <p className="esi-vault-desk__kicker">Workflow</p>
        {!loading && filteredRows.length === 0 ? (
          <p className="esi-vault-desk__lede">
            {searchQuery.trim() ? "No Office Hours match your search." : "No open Office Hours."}
          </p>
        ) : null}
        <ul className="esi-vault-pinups">
          {filteredRows.map((p) => (
            <li key={p.id} className="esi-vault-pinups__row">
              <Link href={threadLineHref(projectId, p.id)} className="esi-vault-pinups__pick">
                {p.title} · {p.summary.line}
                {p.summary.blocked ? " · blocked" : ""}
              </Link>
              {p.checks.length ? (
                <ul className="esi-vault-checks">
                  {p.checks.map((c) => (
                    <li key={c.check_name} className={`esi-vault-checks__row is-${c.status}`}>
                      <span className="esi-vault-checks__name">{checkNameLabel(c.check_name)}</span>
                      <span className="esi-vault-checks__status">{c.status}</span>
                      <span className="esi-vault-checks__summary">{c.summary}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

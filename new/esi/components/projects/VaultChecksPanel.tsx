"use client";

import { useCallback, useEffect, useState } from "react";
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
import {
  LOOKING_DIFF_COPY,
  SHEET_CLAIM_COPY,
  craftCheckNames,
} from "@/lib/projects/studio-field-practices";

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
  onOpenCrit: () => void;
  onOpenOfficeHours: () => void;
  onOpenPinup: () => void;
};

export function VaultChecksPanel({ projectId, onOpenCrit, onOpenOfficeHours, onOpenPinup }: Props) {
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

  return (
    <section className="esi-vault-desk__card" aria-label="Checks">
      <div className="esi-vault-desk__card-head">
        <div>
          <p className="esi-vault-desk__kicker">Checks</p>
          <p className="esi-vault-desk__lede">{CHECKS_TAB_COPY}</p>
          <p className="esi-vault-desk__hint">{LOOKING_DIFF_COPY}</p>
          <p className="esi-vault-desk__hint">{SHEET_CLAIM_COPY}</p>
          <div className="esi-studio-craft-wall" aria-label="Craft Checks">
            {(
              [
                ["architect", "Architect"],
                ["fashion", "Fashion"],
                ["engineer_cad", "Engineer CAD"],
                ["engineer_docs", "Engineer docs"],
              ] as const
            ).map(([craft, label]) => (
              <div key={craft} className={`esi-studio-craft-tile esi-studio-craft-tile--${craft}`}>
                <span className="esi-studio-craft-tile__label">{label}</span>
                <span className="esi-studio-craft-tile__hint">
                  {craftCheckNames(craft).join(" · ")}
                </span>
              </div>
            ))}
          </div>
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
        {!loading && openRows.length === 0 ? (
          <p className="esi-vault-desk__lede">No open Office Hours.</p>
        ) : null}
        <ul className="esi-vault-pinups">
          {openRows.map((p) => (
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

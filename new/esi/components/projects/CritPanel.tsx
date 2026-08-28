"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CRIT_COPY, critNextAction } from "@/lib/projects/crit";
import { isOpenPinupStatus } from "@/lib/projects/vault-process";
import { threadLineHref, vaultLineHref } from "@/lib/projects/line";
import {
  CRIT_CRAFT_WALL,
  craftLabel,
  craftTraceHint,
} from "@/lib/projects/studio-craft";

type OpenSession = {
  id: string;
  title: string;
  status: string;
};

type Props = {
  projectId: string;
  role: string;
  onOpenChronicle: () => void;
  onOpenOfficeHours: () => void;
  onOpenChecks: () => void;
  initialPinupId?: string | null;
};

export function CritPanel({
  projectId,
  role,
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

  return (
    <section className="esi-vault-desk__card" aria-label="Crit">
      <div className="esi-vault-desk__card-head">
        <div>
          <p className="esi-vault-desk__kicker">Crit</p>
          <p className="esi-vault-desk__lede">{CRIT_COPY}</p>
        </div>
      </div>
      <p className="esi-vault-desk__hint">{critNextAction(role)}</p>

      <div className="esi-studio-craft-wall" aria-label="Craft desks">
        {CRIT_CRAFT_WALL.map((desk) => (
          <button
            key={desk.sheet}
            type="button"
            className={`esi-studio-craft-tile esi-studio-craft-tile--${desk.craft}`}
            onClick={onOpenChronicle}
            title={craftTraceHint(desk.craft)}
          >
            <span className="esi-studio-craft-tile__label">{craftLabel(desk.craft)}</span>
            <span className="esi-studio-craft-tile__title">{desk.title}</span>
            <span className="esi-studio-craft-tile__sheet">{desk.sheet}</span>
            <span className="esi-studio-craft-tile__hint">{craftTraceHint(desk.craft)}</span>
          </button>
        ))}
      </div>

      <div className="esi-vault-desk__empty-actions">
        <button type="button" className="esi-vault-desk__btn esi-vault-desk__btn--primary" onClick={onOpenChronicle}>
          Crit on Chronicle
        </button>
        <button type="button" className="esi-vault-desk__btn" onClick={onOpenOfficeHours}>
          Crit on Office Hours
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
        {openSessions.length === 0 ? (
          <p className="esi-vault-desk__lede">No open Office Hours. Crit Chronicle, or start Office Hours.</p>
        ) : (
          <ul className="esi-vault-pinups">
            {openSessions.map((p) => (
              <li key={p.id} className="esi-vault-pinups__row">
                <Link href={threadLineHref(projectId, p.id)} className="esi-vault-pinups__pick">
                  {p.title} · Thread Line
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

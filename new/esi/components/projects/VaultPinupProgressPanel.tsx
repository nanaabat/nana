"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  isFoldedPinupStatus,
  isOpenPinupStatus,
} from "@/lib/projects/vault-process";
import { threadLineHref } from "@/lib/projects/line";
import { craftFromSheetKey, craftLabel } from "@/lib/projects/studio-craft";
import { pullFirstBanner } from "@/lib/projects/pull-first";
import { filterByVaultSearch } from "@/lib/projects/vault-search";
import { VaultPinupWall } from "@/components/projects/VaultPinupWall";

type SessionRow = {
  id: string;
  title: string;
  status: string;
  source_branch?: string;
  target_branch?: string;
  updated_at?: string;
  created_at?: string;
};

type Props = {
  projectId: string;
  searchQuery?: string;
  role?: string | null;
  onOpenOfficeHours: () => void;
  onOpenChecks: () => void;
};

function folderKey(row: SessionRow): string {
  const src = String(row.source_branch || "").trim();
  if (src.startsWith("sheet:")) {
    const rest = src.slice("sheet:".length);
    const i = rest.lastIndexOf(":");
    if (i > 0) return rest.slice(0, i) || "main";
  }
  return src || "main";
}

export function VaultPinupProgressPanel({
  projectId,
  searchQuery = "",
  role = null,
  onOpenOfficeHours,
  onOpenChecks,
}: Props) {
  const [rows, setRows] = useState<SessionRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pullNotes, setPullNotes] = useState<Record<string, string>>({});

  async function ackPull(sheetKey: string, tipId: string | null | undefined, tipLabel: string | null) {
    if (!tipId) return;
    const res = await fetch(`/api/projects/${projectId}/pull-ack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ sheet_key: sheetKey, tip_id: tipId }),
    });
    if (!res.ok) {
      setPullNotes((m) => ({ ...m, [sheetKey]: "Could not ack Pull." }));
      return;
    }
    setPullNotes((m) => ({
      ...m,
      [sheetKey]: `Pulled · ${pullFirstBanner(sheetKey, tipLabel)} cleared for your next Seal.`,
    }));
  }

  const load = useCallback(async () => {
    setLoading(true);
    const boardRes = await fetch(`/api/projects/${projectId}/office-hours`, { cache: "no-store" });
    if (boardRes.ok) {
      const board = (await boardRes.json().catch(() => ({}))) as {
        pinup?: SessionRow[];
        office_hours?: SessionRow[];
        error?: string;
      };
      setRows([...(board.office_hours || []), ...(board.pinup || [])]);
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
      setError(json.error || "Could not load Pinup.");
      setLoading(false);
      return;
    }
    setRows(Array.isArray(json.pull_requests) ? json.pull_requests : []);
    setError(null);
    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const folded = useMemo(
    () =>
      filterByVaultSearch(
        rows
          .filter((p) => isFoldedPinupStatus(p.status))
          .sort((a, b) =>
            String(b.updated_at || b.created_at || "").localeCompare(String(a.updated_at || a.created_at || ""))
          ),
        searchQuery,
      ),
    [rows, searchQuery],
  );

  const openSessions = useMemo(() => rows.filter((p) => isOpenPinupStatus(p.status)), [rows]);

  const folders = useMemo(() => {
    const map = new Map<string, SessionRow[]>();
    for (const row of folded) {
      const key = folderKey(row);
      const list = map.get(key) || [];
      list.push(row);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [folded]);

  return (
    <section className="esi-vault-desk__section" aria-label="Pinup">
      <div className="esi-vault-desk__card-head">
        <div>
          <p className="esi-vault-desk__kicker">Pinup</p>
        </div>
        <div className="esi-vault-desk__head-actions">
          <button type="button" className="esi-vault-desk__chip" onClick={onOpenOfficeHours}>
            Office Hours
          </button>
          <button type="button" className="esi-vault-desk__chip" onClick={onOpenChecks}>
            Checks
          </button>
        </div>
      </div>

      {error ? <p className="esi-vault-hub__warn">{error}</p> : null}

      <VaultPinupWall
        projectId={projectId}
        role={role}
        boards={
          folders.length > 0
            ? folders.map(([folder, items]) => ({
                sheetKey: folder,
                pinupId: items[0]?.id ?? null,
                craft: craftFromSheetKey(folder),
              }))
            : searchQuery.trim()
              ? []
              : [{ sheetKey: "wall", pinupId: null, craft: "mixed" }]
        }
      />

      <div className="esi-vault-look">
        <p className="esi-vault-desk__kicker">Folders</p>
        {!loading && folders.length === 0 ? (
          <p className="esi-vault-desk__lede">
            {searchQuery.trim() ? "No Pinup items match your search." : "Nothing Folded yet."}
          </p>
        ) : null}
        <div className="esi-pinup-wall">
          {folders.map(([folder, items]) => {
            const craft = craftFromSheetKey(folder);
            return (
              <div key={folder} className={`esi-pinup-board esi-pinup-board--${craft}`}>
                <div className="esi-pinup-board__head">
                  <p className="esi-vault-desk__kicker">{folder}</p>
                  <span className="esi-studio-craft-chip">{craftLabel(craft)}</span>
                </div>
                <ul className="esi-vault-pinups">
                  {items.map((p) => (
                    <li key={p.id} className="esi-vault-pinups__row esi-pinup-board__card">
                      <Link href={threadLineHref(projectId, p.id)} className="esi-vault-pinups__pick">
                        {p.title} · Folded
                        {p.updated_at || p.created_at
                          ? ` · ${new Date(String(p.updated_at || p.created_at)).toLocaleString()}`
                          : ""}
                      </Link>
                      <button
                        type="button"
                        className="esi-vault-desk__chip"
                        onClick={() =>
                          void ackPull(folder, p.id, p.title)
                        }
                      >
                        Pull first · ack
                      </button>
                      {pullNotes[folder] ? (
                        <p className="esi-vault-desk__hint">{pullNotes[folder]}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div className="esi-vault-look">
        <p className="esi-vault-desk__kicker">On main</p>
        {folded.length === 0 ? (
          <p className="esi-vault-desk__lede">Nothing on main yet.</p>
        ) : (
          <ul className="esi-vault-pinups">
            {folded.map((p) => (
              <li key={`main-${p.id}`} className="esi-vault-pinups__row">
                <span className="esi-vault-pinups__pick">
                  {p.title} · on main
                  {p.updated_at || p.created_at
                    ? ` · ${new Date(String(p.updated_at || p.created_at)).toLocaleString()}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {openSessions.length > 0 ? (
        <div className="esi-vault-look">
          <p className="esi-vault-desk__kicker">Still open</p>
          <p className="esi-vault-desk__hint">{openSessions.length} open. Fold from Office Hours.</p>
          <button type="button" className="esi-vault-desk__btn esi-vault-desk__btn--primary" onClick={onOpenOfficeHours}>
            Office Hours
          </button>
        </div>
      ) : null}
    </section>
  );
}

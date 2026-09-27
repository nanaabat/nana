"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isSealMoment } from "@/lib/ooo/echo-seals";

type VaultRow = {
  vault_id: string;
  esi_project_id: string;
  esi_project_url: string;
  title: string;
  seal_count: number;
  last_sealed_at: string | null;
  last_seal_name: string | null;
  sheets?: string[];
};

type SealRow = {
  id: string;
  tip_record_id: string;
  record_id?: string;
  timeline_id: string;
  name: string;
  kind: string;
  promise: string;
  promise_copy?: string;
  sheet_id: string | null;
  sheet_path: string | null;
  sheet_label?: string;
  sealed_at: string;
  auto?: boolean;
  note: string | null;
  pin_status: string;
  dismissed_at: string | null;
};

type MomentRow = {
  record_id: string;
  label: string | null;
  command: string | null;
  recorded_at: string;
  branch_label: string | null;
};

type HistoryMode = "moments" | "seals";

type Actions = {
  seal_url: string;
  project_url: string;
  chronicle_hint: string;
  compare_hint: string;
  knife_hint: string;
  fork_hint: string;
  land_hint: string;
  mist_boundary: string;
};

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function shortId(id: string): string {
  if (id.length <= 10) return id;
  return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

export function EchoSealsPageClient() {
  const searchParams = useSearchParams();
  const vaultFromUrl = searchParams.get("vault_id")?.trim() || "";
  const sealFromUrl = searchParams.get("seal_id")?.trim() || "";
  const tipFromUrl = searchParams.get("record_id")?.trim() || "";

  const [vaults, setVaults] = useState<VaultRow[]>([]);
  const [vaultId, setVaultId] = useState(vaultFromUrl);
  const [sheetFilter, setSheetFilter] = useState("");
  const [historyMode, setHistoryMode] = useState<HistoryMode>(
    sealFromUrl || tipFromUrl ? "seals" : "moments",
  );
  const [seals, setSeals] = useState<SealRow[]>([]);
  const [selectedSealId, setSelectedSealId] = useState(sealFromUrl);
  const [moments, setMoments] = useState<MomentRow[]>([]);
  const [allMoments, setAllMoments] = useState<MomentRow[]>([]);
  const [selectedSeal, setSelectedSeal] = useState<SealRow | null>(null);
  const [actions, setActions] = useState<Actions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [noteValue, setNoteValue] = useState("");
  const [busy, setBusy] = useState(false);

  const loadVaults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ooo/seals", { credentials: "include", cache: "no-store" });
      if (!res.ok) {
        setError("Could not load seals.");
        return;
      }
      const json = (await res.json()) as { vaults?: VaultRow[] };
      const list = json.vaults ?? [];
      setVaults(list);
      if (!vaultId && list.length > 0) {
        const withSeals = list.find((v) => v.seal_count > 0) ?? list[0];
        if (withSeals) setVaultId(withSeals.vault_id);
      }
    } catch {
      setError("Could not load seals.");
    } finally {
      setLoading(false);
    }
  }, [vaultId]);

  useEffect(() => {
    void loadVaults();
  }, [loadVaults]);

  useEffect(() => {
    if (!vaultId) {
      setSeals([]);
      setAllMoments([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const qs = new URLSearchParams({ vault_id: vaultId });
        const [sealsRes, momentsRes] = await Promise.all([
          fetch(`/api/ooo/seals?${qs}`, { credentials: "include", cache: "no-store" }),
          fetch(`/api/ooo/chronicle/moments?${qs}`, {
            credentials: "include",
            cache: "no-store",
          }),
        ]);
        if (!cancelled && sealsRes.ok) {
          const json = (await sealsRes.json()) as { seals?: SealRow[] };
          const list = json.seals ?? [];
          setSeals(list);
          if (!selectedSealId && tipFromUrl) {
            const match = list.find(
              (s) => s.tip_record_id === tipFromUrl || s.record_id === tipFromUrl,
            );
            if (match) setSelectedSealId(match.id);
          }
        }
        if (!cancelled && momentsRes.ok) {
          const json = (await momentsRes.json()) as { moments?: MomentRow[] };
          setAllMoments(json.moments ?? []);
        }
      } catch {
        if (!cancelled) {
          setSeals([]);
          setAllMoments([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vaultId, selectedSealId, tipFromUrl]);

  const visibleSeals = useMemo(() => {
    if (!sheetFilter) return seals;
    return seals.filter(
      (s) => (s.sheet_label || s.sheet_id || "") === sheetFilter
    );
  }, [seals, sheetFilter]);

  useEffect(() => {
    if (historyMode !== "seals" || !vaultId || !selectedSealId) {
      setMoments([]);
      setSelectedSeal(null);
      setActions(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const qs = new URLSearchParams({
          vault_id: vaultId,
          seal_id: selectedSealId,
        });
        const res = await fetch(`/api/ooo/seals?${qs}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          seal?: SealRow;
          moments?: MomentRow[];
          actions?: Actions;
        };
        if (cancelled) return;
        setSelectedSeal(json.seal ?? null);
        setMoments(json.moments ?? []);
        setActions(json.actions ?? null);
        setRenameValue(json.seal?.name ?? "");
        setNoteValue(json.seal?.note ?? "");
      } catch {
        if (!cancelled) {
          setMoments([]);
          setSelectedSeal(null);
          setActions(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vaultId, selectedSealId, historyMode]);

  const activeVault = vaults.find((v) => v.vault_id === vaultId);
  const sheetOptions = useMemo(() => {
    const fromVault = activeVault?.sheets ?? [];
    const fromSeals = seals.map((s) => s.sheet_label || s.sheet_id).filter(Boolean) as string[];
    return [...new Set([...fromVault, ...fromSeals])];
  }, [activeVault, seals]);

  async function patchSeal(body: Record<string, unknown>) {
    if (!selectedSealId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/ooo/seals/${selectedSealId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { seal?: SealRow };
      if (body.dismiss) {
        setSelectedSealId("");
        setSeals((prev) => prev.filter((s) => s.id !== selectedSealId));
        setSelectedSeal(null);
      } else if (json.seal) {
        setSelectedSeal(json.seal);
        setSeals((prev) =>
          prev.map((s) => (s.id === json.seal!.id ? { ...s, ...json.seal! } : s))
        );
        setRenameValue(json.seal.name);
        setNoteValue(json.seal.note ?? "");
      }
      void loadVaults();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <section className="esi-echo-card" aria-label="Echo Seals">
        <div className="esi-echo-card__head">
          <p className="esi-echo-card__eyebrow">Echo · History</p>
          <h2 className="esi-echo-card__title">Moments and Seals</h2>
        </div>
        <p className="esi-echo-card__body">
          Moments are every capture. A Seal tip is also a moment; opening a Seal shows only the
          moments that led to it. Vaults without Seals stay Moments-only.
        </p>
        <div className="esi-echo-card__actions">
          <Link href="/echo" className="esi-echo-card__link">
            Echo Connect
          </Link>
          {activeVault ? (
            <Link href={activeVault.esi_project_url} className="esi-echo-card__link">
              Open project
            </Link>
          ) : null}
        </div>

        {loading ? (
          <p className="esi-echo-card__body">Loading history…</p>
        ) : error ? (
          <p className="esi-echo-card__body">{error}</p>
        ) : vaults.length === 0 ? (
          <p className="esi-echo-card__body">
            No linked vaults yet. Install Doud from{" "}
            <Link href="/dood" className="esi-echo-card__link">
              /dood
            </Link>
            , connect in Rhino or Illustrator, then capture moments (Seal when you want a named tip).
          </p>
        ) : (
          <>
            <div className="esi-echo-card__vaults">
              <p className="esi-echo-card__vaults-label">Vault</p>
              <ul className="esi-echo-card__vault-list">
                {vaults.map((v) => (
                  <li key={v.vault_id} className="esi-echo-card__vault-row">
                    <button
                      type="button"
                      className={
                        v.vault_id === vaultId
                          ? "esi-echo-seal__vault-btn esi-echo-seal__vault-btn--active"
                          : "esi-echo-seal__vault-btn"
                      }
                      onClick={() => {
                        setVaultId(v.vault_id);
                        setSelectedSealId("");
                        setSheetFilter("");
                        setHistoryMode(v.seal_count > 0 ? historyMode : "moments");
                      }}
                    >
                      <span className="esi-echo-card__vault-title">{v.title}</span>
                      <span className="esi-echo-card__hint">
                        {v.seal_count > 0
                          ? `${v.seal_count} seal${v.seal_count === 1 ? "" : "s"}`
                          : "Moments only"}
                        {v.last_seal_name ? ` · ${v.last_seal_name}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="esi-echo-card__actions" role="tablist" aria-label="Moments or Seals">
              <button
                type="button"
                role="tab"
                aria-selected={historyMode === "moments"}
                className={
                  historyMode === "moments"
                    ? "esi-echo-seal__chip esi-echo-seal__chip--active"
                    : "esi-echo-seal__chip"
                }
                onClick={() => {
                  setHistoryMode("moments");
                  setSelectedSealId("");
                }}
              >
                Moments
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={historyMode === "seals"}
                className={
                  historyMode === "seals"
                    ? "esi-echo-seal__chip esi-echo-seal__chip--active"
                    : "esi-echo-seal__chip"
                }
                onClick={() => setHistoryMode("seals")}
                title={
                  seals.length === 0
                    ? "No Seals yet. Every capture is still a Moment."
                    : "Named tips. Click a Seal to see moments that led to it."
                }
              >
                Seals{seals.length > 0 ? ` · ${seals.length}` : ""}
              </button>
            </div>

            {sheetOptions.length > 0 && historyMode === "seals" ? (
              <div className="esi-echo-seal__sheets">
                <p className="esi-echo-card__vaults-label">Sheet</p>
                <div className="esi-echo-card__actions">
                  <button
                    type="button"
                    className={
                      !sheetFilter
                        ? "esi-echo-seal__chip esi-echo-seal__chip--active"
                        : "esi-echo-seal__chip"
                    }
                    onClick={() => setSheetFilter("")}
                  >
                    All sheets
                  </button>
                  {sheetOptions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={
                        sheetFilter === s
                          ? "esi-echo-seal__chip esi-echo-seal__chip--active"
                          : "esi-echo-seal__chip"
                      }
                      onClick={() => setSheetFilter(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {historyMode === "moments" ? (
              <div className="esi-echo-seal__col">
                <p className="esi-echo-card__vaults-label">
                  All moments{allMoments.length ? ` · ${allMoments.length}` : ""}
                </p>
                {allMoments.length === 0 ? (
                  <p className="esi-echo-card__body">
                    No moments synced yet. Draw or model with Doud connected in your host app.
                  </p>
                ) : (
                  <ul className="esi-echo-seal__moments">
                    {allMoments.map((m) => {
                      const sealed = isSealMoment(m);
                      return (
                        <li key={m.record_id} className="esi-echo-seal__moment">
                          <span className="esi-echo-seal__moment-label">
                            {sealed ? "◆ " : ""}
                            {m.label?.trim() || m.command || shortId(m.record_id)}
                          </span>
                          <span className="esi-echo-seal__moment-meta">
                            {timeAgo(m.recorded_at)}
                            {m.branch_label ? ` · ${m.branch_label}` : ""}
                            {sealed ? " · Seal tip" : ""}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : (
            <div className="esi-echo-seal__grid">
              <div className="esi-echo-seal__col">
                <p className="esi-echo-card__vaults-label">Seals</p>
                {visibleSeals.length === 0 ? (
                  <p className="esi-echo-card__body">
                    No Seals on this vault yet. Every capture is still a Moment. Press Seal in the
                    Doud panel (Rhino History or the Illustrator Doud panel) to name a tip.
                  </p>
                ) : (
                  <ul className="esi-echo-seal__list">
                    {visibleSeals.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          className={
                            s.id === selectedSealId
                              ? "esi-echo-seal__item esi-echo-seal__item--active"
                              : "esi-echo-seal__item"
                          }
                          onClick={() => setSelectedSealId(s.id)}
                        >
                          <span className="esi-echo-seal__item-name">
                            {s.name}
                            <span className="esi-echo-seal__badge">{s.kind}</span>
                          </span>
                          <span className="esi-echo-seal__item-meta">
                            {s.sheet_label || "Sheet"} · {timeAgo(s.sealed_at)} ·{" "}
                            {shortId(s.tip_record_id)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="esi-echo-seal__col">
                <p className="esi-echo-card__vaults-label">
                  {selectedSeal
                    ? `Moments under “${selectedSeal.name}”`
                    : "Moments that led to a Seal"}
                </p>
                {!selectedSealId ? (
                  <p className="esi-echo-card__body">
                    Pick a Seal to see its span, promise, and actions.
                  </p>
                ) : (
                  <>
                    {selectedSeal?.promise_copy ? (
                      <p className="esi-echo-card__body">{selectedSeal.promise_copy}</p>
                    ) : null}
                    <p className="esi-echo-seal__item-meta">
                      Pin: {selectedSeal?.pin_status ?? "unknown"} · kind {selectedSeal?.kind}
                    </p>

                    <div className="esi-echo-seal__lifecycle">
                      <label className="esi-echo-seal__field">
                        <span>Rename</span>
                        <input
                          className="esi-echo-seal__input"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                            e.preventDefault();
                            if (!busy) void patchSeal({ name: renameValue, note: noteValue || null });
                          }}
                          disabled={busy}
                          aria-label="Rename Seal. Enter to save."
                        />
                      </label>
                      <label className="esi-echo-seal__field">
                        <span>Why (optional)</span>
                        <input
                          className="esi-echo-seal__input"
                          value={noteValue}
                          onChange={(e) => setNoteValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                            e.preventDefault();
                            if (!busy) void patchSeal({ name: renameValue, note: noteValue || null });
                          }}
                          placeholder="Decision note · Enter to save"
                          disabled={busy}
                          aria-label="Seal why note. Enter to save."
                        />
                      </label>
                      <div className="esi-echo-card__actions">
                        <button
                          type="button"
                          className="esi-echo-card__link-btn"
                          disabled={busy}
                          onClick={() =>
                            void patchSeal({ name: renameValue, note: noteValue || null })
                          }
                        >
                          Save
                        </button>
                        {selectedSeal && selectedSeal.kind !== "manual" ? (
                          <button
                            type="button"
                            className="esi-echo-card__link-btn"
                            disabled={busy}
                            onClick={() => void patchSeal({ promote: true, name: renameValue })}
                          >
                            Promote to manual
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="esi-echo-card__link-btn"
                          disabled={busy}
                          onClick={() => void patchSeal({ dismiss: true })}
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>

                    {actions ? (
                      <ul className="esi-echo-seal__actions-list">
                        <li>{actions.compare_hint}</li>
                        <li>{actions.knife_hint}</li>
                        <li>{actions.fork_hint}</li>
                        <li>{actions.land_hint}</li>
                        <li>{actions.mist_boundary}</li>
                        <li>
                          <Link href={actions.project_url} className="esi-echo-card__link">
                            Open project
                          </Link>
                          {" · "}
                          <Link href="/studio" className="esi-echo-card__link">
                            Chronicle
                          </Link>
                        </li>
                      </ul>
                    ) : null}

                    {moments.length === 0 ? (
                      <p className="esi-echo-card__body">No moments under this Seal yet.</p>
                    ) : (
                      <ul className="esi-echo-seal__moments">
                        {moments.map((m) => (
                          <li key={m.record_id} className="esi-echo-seal__moment">
                            <span className="esi-echo-seal__moment-label">
                              {m.label?.trim() || m.command || shortId(m.record_id)}
                            </span>
                            <span className="esi-echo-seal__moment-meta">
                              {timeAgo(m.recorded_at)}
                              {m.branch_label ? ` · ${m.branch_label}` : ""}
                              {" · "}
                              {activeVault ? (
                                <Link
                                  href={activeVault.esi_project_url}
                                  className="esi-echo-card__link"
                                  title="Open project; in the Doud panel of your host app select this tip to preview exact geometry"
                                >
                                  Open in project
                                </Link>
                              ) : null}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

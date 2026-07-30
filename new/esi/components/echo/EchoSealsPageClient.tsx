"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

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
  const [seals, setSeals] = useState<SealRow[]>([]);
  const [selectedSealId, setSelectedSealId] = useState(sealFromUrl);
  const [moments, setMoments] = useState<MomentRow[]>([]);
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
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const qs = new URLSearchParams({ vault_id: vaultId });
        const res = await fetch(`/api/ooo/seals?${qs}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { seals?: SealRow[] };
        if (!cancelled) {
          const list = json.seals ?? [];
          setSeals(list);
          if (!selectedSealId && tipFromUrl) {
            const match = list.find(
              (s) => s.tip_record_id === tipFromUrl || s.record_id === tipFromUrl
            );
            if (match) setSelectedSealId(match.id);
          }
        }
      } catch {
        if (!cancelled) setSeals([]);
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
    if (!vaultId || !selectedSealId) {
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
  }, [vaultId, selectedSealId]);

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
          <p className="esi-echo-card__eyebrow">Echo · Seals</p>
          <h2 className="esi-echo-card__title">Named tips you can return to</h2>
        </div>
        <p className="esi-echo-card__body">
          A vault holds many sheets. A Seal is a durable tip on one sheet. Open a Seal to see the
          moments that led to it. In Rhino, pick that Seal: History filters to those moments and
          each row Lands exact geometry. Crash soft-seals are last synced tips. Mist Checkpoint
          stays separate.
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
          <p className="esi-echo-card__body">Loading seals…</p>
        ) : error ? (
          <p className="esi-echo-card__body">{error}</p>
        ) : vaults.length === 0 ? (
          <p className="esi-echo-card__body">
            No linked vaults yet. Connect in Rhino from{" "}
            <Link href="/echo" className="esi-echo-card__link">
              Echo Connect
            </Link>
            , then Seal a tip.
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
                      }}
                    >
                      <span className="esi-echo-card__vault-title">{v.title}</span>
                      <span className="esi-echo-card__hint">
                        {v.seal_count} seal{v.seal_count === 1 ? "" : "s"}
                        {v.last_seal_name ? ` · ${v.last_seal_name}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {sheetOptions.length > 0 ? (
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

            <div className="esi-echo-seal__grid">
              <div className="esi-echo-seal__col">
                <p className="esi-echo-card__vaults-label">Seals</p>
                {visibleSeals.length === 0 ? (
                  <p className="esi-echo-card__body">
                    No seals on this vault yet. In Rhino History, name a tip and Seal it.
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
                    : "Moments"}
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
                                  title="Open project; in Rhino History select this tip to preview exact geometry"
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
          </>
        )}
      </section>
    </div>
  );
}

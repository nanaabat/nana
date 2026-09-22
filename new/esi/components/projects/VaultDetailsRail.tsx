"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export type VaultRailVault = {
  id: string;
  title: string;
  href: string;
  owner: string;
  updatedAt: string | null;
};

type MeInfo = {
  displayName?: string | null;
  handle?: string | null;
  avatarUrl?: string | null;
  plan?: string | null;
};

type Props = {
  currentVaultId: string;
  currentVaultTitle: string;
  currentOwnerSlug?: string | null;
  vaultHomeHref: string;
  planLabel?: string | null;
};

function relTime(iso: string | null): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days}d`;
  const weeks = Math.round(days / 7);
  if (weeks < 8) return `${weeks}w`;
  return `${Math.round(days / 30)}mo`;
}

/**
 * Cursor left column: action rows, then an owner → vault tree
 * with soft selection and a trailing time. Profile sits at the foot.
 */
export function VaultDetailsRail({
  currentVaultId,
  currentVaultTitle,
  currentOwnerSlug,
  vaultHomeHref,
  planLabel,
}: Props) {
  const [vaults, setVaults] = useState<VaultRailVault[]>([]);
  const [query, setQuery] = useState("");
  const [openOwners, setOpenOwners] = useState<Record<string, boolean>>({});
  const [me, setMe] = useState<MeInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/projects", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as
          | Array<{
              id?: string;
              title?: string;
              owner_slug?: string;
              updated_at?: string;
            }>
          | { error?: string }
          | null;
        if (!Array.isArray(json) || cancelled) return;
        setVaults(
          json
            .filter((p) => p && typeof p.id === "string")
            .slice(0, 80)
            .map((p) => ({
              id: String(p.id),
              title: String(p.title || "Vault").trim() || "Vault",
              href: `/projects/${encodeURIComponent(String(p.id))}`,
              owner: String(p.owner_slug || "vaults").trim() || "vaults",
              updatedAt: p.updated_at ? String(p.updated_at) : null,
            })),
        );
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentVaultId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as MeInfo | null;
        if (!cancelled && json) setMe(json);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ownerFallback = (currentOwnerSlug || "vaults").trim() || "vaults";
  const list = vaults.length
    ? vaults
    : [
        {
          id: currentVaultId,
          title: currentVaultTitle,
          href: `/projects/${currentVaultId}`,
          owner: ownerFallback,
          updatedAt: null,
        },
      ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? list.filter(
        (v) => v.title.toLowerCase().includes(q) || v.owner.toLowerCase().includes(q),
      )
    : list;

  const groups = useMemo(() => {
    const map = new Map<string, VaultRailVault[]>();
    for (const v of filtered) {
      const key = v.owner || "vaults";
      const bucket = map.get(key);
      if (bucket) bucket.push(v);
      else map.set(key, [v]);
    }
    const entries = [...map.entries()];
    entries.sort((a, b) => {
      if (a[0] === ownerFallback) return -1;
      if (b[0] === ownerFallback) return 1;
      return a[0].localeCompare(b[0]);
    });
    return entries;
  }, [filtered, ownerFallback]);

  function ownerOpen(owner: string) {
    if (q) return true;
    if (owner in openOwners) return openOwners[owner];
    return owner === ownerFallback;
  }

  const name = me?.displayName || me?.handle || "You";
  const initial = name.trim().charAt(0).toUpperCase() || "Y";
  const plan = planLabel || me?.plan || "plan";

  return (
    <aside className="esi-vault-rail esi-vault-rail--left" aria-label="Vaults">
      <div className="esi-vault-rail__top">
        <Link href="/projects/new" className="esi-vault-rail__action">
          <span className="esi-vault-rail__action-ico" aria-hidden>
            <svg viewBox="0 0 16 16" width="15" height="15">
              <path
                d="M8 2.25v11.5M2.25 8h11.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </span>
          New vault
        </Link>
        <label className="esi-vault-rail__search">
          <span className="esi-vault-rail__action-ico" aria-hidden>
            <svg viewBox="0 0 16 16" width="15" height="15">
              <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M10.2 10.2 13.25 13.25" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search vaults"
            aria-label="Search vaults"
          />
        </label>
        <Link href={vaultHomeHref} className="esi-vault-rail__action">
          <span className="esi-vault-rail__action-ico" aria-hidden>
            <svg viewBox="0 0 16 16" width="15" height="15">
              <path
                d="M3 6.5 8 3l5 3.5V13a.75.75 0 0 1-.75.75H3.75A.75.75 0 0 1 3 13V6.5Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          Vault home
        </Link>
      </div>

      <div className="esi-vault-rail__mid">
        {groups.length === 0 ? (
          <p className="esi-vault-rail__empty">No vaults</p>
        ) : (
          groups.map(([owner, items]) => {
            const open = ownerOpen(owner);
            return (
              <div key={owner} className="esi-vault-rail__folder">
                <button
                  type="button"
                  className="esi-vault-rail__folder-btn"
                  aria-expanded={open}
                  onClick={() =>
                    setOpenOwners((prev) => ({
                      ...prev,
                      [owner]: !ownerOpen(owner),
                    }))
                  }
                >
                  <span className="esi-vault-rail__chev" aria-hidden>
                    {open ? "▾" : "▸"}
                  </span>
                  <span className="esi-vault-rail__folder-name">{owner}</span>
                </button>
                {open ? (
                  <ul className="esi-vault-rail__list">
                    {items.map((v) => {
                      const active = v.id === currentVaultId;
                      const when = relTime(v.updatedAt);
                      return (
                        <li key={v.id}>
                          <Link
                            href={v.href}
                            className={`esi-vault-rail__item${active ? " is-active" : ""}`}
                            title={v.title}
                            aria-current={active ? "page" : undefined}
                          >
                            <span className="esi-vault-rail__item-label">{v.title}</span>
                            {when ? <span className="esi-vault-rail__item-time">{when}</span> : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      <div className="esi-vault-rail__foot">
        <Link href="/settings" className="esi-vault-rail__user" title="Settings">
          {me?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote avatar
            <img className="esi-vault-rail__avatar" src={me.avatarUrl} alt="" />
          ) : (
            <span className="esi-vault-rail__avatar esi-vault-rail__avatar--letter">{initial}</span>
          )}
          <span className="esi-vault-rail__user-text">
            <span className="esi-vault-rail__user-name">{name}</span>
            <span className="esi-vault-rail__user-plan">{plan}</span>
          </span>
        </Link>
      </div>
    </aside>
  );
}

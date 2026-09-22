"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RailBackLink } from "@/components/layout/RailBackLink";
import { RailProfileDock } from "@/components/layout/RailProfileDock";
import { onHardNavClick } from "@/lib/nav/hard-navigate";

export type VaultRailVault = {
  id: string;
  title: string;
  href: string;
  ownerId: string;
  updatedAt: string | null;
};

type MeInfo = {
  id?: string | null;
  displayName?: string | null;
  handle?: string | null;
  avatarUrl?: string | null;
  plan?: string | null;
  email?: string | null;
  isAdmin?: boolean;
};

type Props = {
  currentVaultId: string;
  currentVaultTitle: string;
  currentUserId?: string | null;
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
 * Extension of the vault ProductFolderRail: Back → All vaults, New vault,
 * then the full list of vaults you own (so one vault still shows all vaults),
 * with the same RailProfileDock as every other folder rail.
 */
export function VaultDetailsRail({
  currentVaultId,
  currentVaultTitle,
  currentUserId,
  vaultHomeHref,
  planLabel,
}: Props) {
  const [vaults, setVaults] = useState<VaultRailVault[]>([]);
  const [query, setQuery] = useState("");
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
              owner_id?: string;
              updated_at?: string;
            }>
          | { error?: string }
          | null;
        if (!Array.isArray(json) || cancelled) return;
        setVaults(
          json
            .filter((p) => p && typeof p.id === "string")
            .slice(0, 120)
            .map((p) => ({
              id: String(p.id),
              title: String(p.title || "Vault").trim() || "Vault",
              href: `/projects/${encodeURIComponent(String(p.id))}`,
              ownerId: String(p.owner_id || ""),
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

  const myId = (currentUserId || me?.id || "").trim();
  const owned = useMemo(() => {
    if (!myId) return vaults.filter((v) => v.id === currentVaultId);
    return vaults.filter((v) => v.ownerId === myId);
  }, [vaults, myId, currentVaultId]);

  const list =
    owned.length > 0
      ? owned
      : [
          {
            id: currentVaultId,
            title: currentVaultTitle,
            href: `/projects/${currentVaultId}`,
            ownerId: myId,
            updatedAt: null,
          },
        ];

  const q = query.trim().toLowerCase();
  const filtered = q ? list.filter((v) => v.title.toLowerCase().includes(q)) : list;

  const userName = me?.displayName || me?.handle || "You";
  const userEmail = me?.email || me?.handle || "";
  const plan = planLabel || me?.plan || "plan";

  return (
    <aside className="esi-vault-rail esi-vault-rail--left esi-vault-rail--folder" aria-label="Vaults">
      <div className="esi-vault-rail__brand">
        <RailBackLink href={vaultHomeHref} label="Back" />
      </div>

      <nav className="esi-vault-rail__nav" aria-label="Vault folder">
        <Link
          href={vaultHomeHref}
          className="esi-vault-rail__link"
          title="Browse your vaults"
          onClick={(e) => onHardNavClick(vaultHomeHref, e)}
        >
          <span>All vaults</span>
          <span className="esi-vault-rail__hint">Browse your vaults</span>
        </Link>
        <Link
          href="/projects/new"
          className="esi-vault-rail__link"
          title="Create a public or private vault"
          onClick={(e) => onHardNavClick("/projects/new", e)}
        >
          <span>New vault</span>
          <span className="esi-vault-rail__hint">Create a public or private vault</span>
        </Link>

        <div className="esi-vault-rail__divider" aria-hidden />

        <p className="esi-vault-rail__group-label">Vaults</p>
        <label className="esi-vault-rail__filter">
          <span className="sr-only">Filter vaults</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter vaults"
            aria-label="Filter vaults"
          />
        </label>

        {filtered.length === 0 ? (
          <p className="esi-vault-rail__empty">No vaults you own</p>
        ) : (
          <ul className="esi-vault-rail__list">
            {filtered.map((v) => {
              const active = v.id === currentVaultId;
              const when = relTime(v.updatedAt);
              return (
                <li key={v.id}>
                  <Link
                    href={v.href}
                    className={`esi-vault-rail__item${active ? " is-active" : ""}`}
                    title={v.title}
                    aria-current={active ? "page" : undefined}
                    onClick={(e) => onHardNavClick(v.href, e)}
                  >
                    <span className="esi-vault-rail__item-label">{v.title}</span>
                    {when ? <span className="esi-vault-rail__item-time">{when}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      <div className="esi-vault-rail__foot">
        <RailProfileDock
          userName={userName}
          userEmail={userEmail}
          planLabel={plan}
          isAdmin={Boolean(me?.isAdmin)}
          avatarUrl={me?.avatarUrl}
        />
      </div>
    </aside>
  );
}

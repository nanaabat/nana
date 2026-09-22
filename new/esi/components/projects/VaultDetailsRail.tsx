"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type VaultRailVault = {
  id: string;
  title: string;
  href: string;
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
  vaultHomeHref: string;
  planLabel?: string | null;
};

/**
 * Cursor left column: All vaults chrome + vault list (Image 1 on Image 2).
 */
export function VaultDetailsRail({
  currentVaultId,
  currentVaultTitle,
  vaultHomeHref,
  planLabel,
}: Props) {
  const [vaults, setVaults] = useState<VaultRailVault[]>([]);
  const [vaultsOpen, setVaultsOpen] = useState(true);
  const [me, setMe] = useState<MeInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/projects", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as
          | Array<{ id?: string; title?: string }>
          | { error?: string }
          | null;
        if (!Array.isArray(json) || cancelled) return;
        setVaults(
          json
            .filter((p) => p && typeof p.id === "string")
            .slice(0, 60)
            .map((p) => ({
              id: String(p.id),
              title: String(p.title || "Vault").trim() || "Vault",
              href: `/projects/${encodeURIComponent(String(p.id))}`,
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

  const list = vaults.length
    ? vaults
    : [{ id: currentVaultId, title: currentVaultTitle, href: `/projects/${currentVaultId}` }];

  const name = me?.displayName || me?.handle || "You";
  const initial = name.trim().charAt(0).toUpperCase() || "Y";
  const plan = planLabel || me?.plan || "plan";

  return (
    <aside className="esi-vault-rail esi-vault-rail--left" aria-label="All vaults">
      <div className="esi-vault-rail__top">
        <Link href={vaultHomeHref} className="esi-vault-rail__back">
          ← Back
        </Link>

        <Link
          href={vaultHomeHref}
          className="esi-vault-rail__hero is-active"
          title="Browse your vaults"
        >
          <span className="esi-vault-rail__hero-title">All vaults</span>
          <span className="esi-vault-rail__hero-sub">Browse your vaults</span>
        </Link>

        <Link href="/projects/new" className="esi-vault-rail__new">
          New vault
        </Link>
      </div>

      <div className="esi-vault-rail__mid">
        <button
          type="button"
          className="esi-vault-rail__vaults-head"
          aria-expanded={vaultsOpen}
          onClick={() => setVaultsOpen((v) => !v)}
        >
          <span>VAULTS</span>
          <span aria-hidden>{vaultsOpen ? "▾" : "▸"}</span>
        </button>

        {vaultsOpen ? (
          <ul className="esi-vault-rail__list">
            {list.map((v) => {
              const active = v.id === currentVaultId;
              return (
                <li key={v.id}>
                  <Link
                    href={v.href}
                    className={`esi-vault-rail__item${active ? " is-active" : ""}`}
                    title={v.title}
                  >
                    <span className="esi-vault-rail__item-label">{v.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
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
          <span className="esi-vault-rail__gear" aria-hidden>
            ⚙
          </span>
        </Link>
      </div>
    </aside>
  );
}

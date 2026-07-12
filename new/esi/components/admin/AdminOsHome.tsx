"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ADMIN_CONSOLES,
  ADMIN_CONSOLE_CATEGORY_LABELS,
  consoleVisible,
  type AdminConsoleCategory,
  type AdminConsoleDef,
} from "@/lib/admin/consoles";
import type { AdminCapability } from "@/lib/admin/team-access";
import type {
  AdminLauncherPrefs,
  CustomAdminConsole,
} from "@/lib/db/admin-studio";
import { customConsolePath } from "@/lib/db/admin-studio";
import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";
import "@/app/admin-analytics.css";

type Props = {
  adminEmail: string;
  capabilities: AdminCapability[];
};

type CardModel = {
  key: string;
  path: string;
  label: string;
  blurb: string;
  status: "live" | "shell";
  category: AdminConsoleCategory;
  accent?: string | null;
};

function ConsoleCard({ card, dense }: { card: CardModel; dense?: boolean }) {
  const shell = card.status === "shell";
  return (
    <Link
      href={card.path}
      className="esi-admin__panel esi-admin-os-card"
      style={{
        display: "block",
        padding: dense ? "0.75rem 0.9rem" : "1.1rem 1.2rem",
        textDecoration: "none",
        color: "inherit",
        opacity: shell ? 0.88 : 1,
        border: "1px solid rgba(128,128,128,0.28)",
        borderLeft: `3px solid ${card.accent || "rgba(128,128,128,0.45)"}`,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <p className="esi-admin__panel-title" style={{ margin: 0, fontSize: dense ? 15 : undefined }}>
          {card.label}
        </p>
        <span style={{ fontSize: 11, opacity: 0.65, whiteSpace: "nowrap" }}>
          {shell ? "Shell" : "Live"}
        </span>
      </div>
      {!dense ? (
        <p className="esi-admin__lede" style={{ margin: "0.45rem 0 0", fontSize: 14 }}>
          {card.blurb}
        </p>
      ) : null}
      <p style={{ margin: dense ? "0.35rem 0 0" : "0.65rem 0 0", fontSize: 12, opacity: 0.55 }}>
        {card.path}
      </p>
    </Link>
  );
}

export function AdminOsHome({ adminEmail, capabilities }: Props) {
  const [prefs, setPrefs] = useState<AdminLauncherPrefs | null>(null);
  const [custom, setCustom] = useState<CustomAdminConsole[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/admin/consoles-studio", { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setPrefs((data.prefs as AdminLauncherPrefs) ?? null);
        setCustom((data.custom as CustomAdminConsole[]) ?? []);
      } catch {
        /* prefs optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const cards = useMemo(() => {
    const built: CardModel[] = ADMIN_CONSOLES.filter((c) =>
      consoleVisible(c, capabilities),
    ).map((c: AdminConsoleDef) => ({
      key: c.id,
      path: c.path,
      label: c.label,
      blurb: c.blurb,
      status: c.status,
      category: c.category,
      accent: prefs?.accents?.[c.id] ?? c.accent,
    }));
    const customs: CardModel[] = custom.map((c) => ({
      key: `custom:${c.slug}`,
      path: customConsolePath(c.slug),
      label: c.label,
      blurb: c.blurb || "Custom console",
      status: "shell" as const,
      category: "design" as const,
      accent: prefs?.accents?.[`custom:${c.slug}`] ?? c.accent,
    }));
    const hidden = new Set(prefs?.hidden_ids ?? []);
    let list = [...built, ...customs].filter((c) => !hidden.has(c.key));
    const order = prefs?.card_order ?? [];
    if (order.length) {
      const rank = new Map(order.map((id, i) => [id, i]));
      list = [...list].sort((a, b) => {
        const ra = rank.has(a.key) ? rank.get(a.key)! : 900;
        const rb = rank.has(b.key) ? rank.get(b.key)! : 900;
        if (ra !== rb) return ra - rb;
        return a.label.localeCompare(b.label);
      });
    }
    return list;
  }, [capabilities, custom, prefs]);

  const grouped = useMemo(() => {
    if (prefs?.group_by_category === false) {
      return [{ category: null as AdminConsoleCategory | null, cards }];
    }
    const map = new Map<AdminConsoleCategory, CardModel[]>();
    for (const c of cards) {
      const list = map.get(c.category) ?? [];
      list.push(c);
      map.set(c.category, list);
    }
    return [...map.entries()].map(([category, groupCards]) => ({
      category,
      cards: groupCards,
    }));
  }, [cards, prefs?.group_by_category]);

  const layout = prefs?.layout ?? "grid";
  const dense = layout === "dense";
  const list = layout === "list";
  const gridTemplate = list
    ? "1fr"
    : dense
      ? "repeat(auto-fill, minmax(180px, 1fr))"
      : "repeat(auto-fill, minmax(240px, 1fr))";

  return (
    <div className="esi-admin">
      <header className="esi-admin__hero">
        <div className="esi-admin__hero-row">
          <div>
            <p className="esi-admin__eyebrow">Company · Admin OS</p>
            <h1 className="esi-admin__title">{prefs?.hero_title?.trim() || "Consoles"}</h1>
            <p className="esi-admin__lede">
              {prefs?.hero_lede?.trim() ||
                "Separate bodies for each company system — not one mega-tab strip. Open a console to work; employment, testing, finance, legal, and R&D stay distinct."}
            </p>
          </div>
          <div className="esi-admin__hero-actions">
            <Link href="/admin/studio" className="esi-admin__refresh">
              Design / add consoles →
            </Link>
            <Link href="/admin/application" className="esi-admin__refresh">
              Applications inbox →
            </Link>
            {capabilities.includes("company_finance") ? (
              <Link href={OPS_LEDGER_PATH} className="esi-admin__refresh">
                Open ledger →
              </Link>
            ) : null}
            <span className="esi-admin__whoami" title={adminEmail}>
              <span className="esi-admin__whoami-dot" aria-hidden />
              {adminEmail}
            </span>
          </div>
        </div>
      </header>

      {grouped.map((group) => (
        <section key={group.category ?? "all"} style={{ padding: "0 1.25rem 1.5rem" }}>
          {group.category ? (
            <h2
              className="esi-admin__panel-note"
              style={{ margin: "0 0 0.65rem", fontSize: 12, letterSpacing: "0.04em" }}
            >
              {ADMIN_CONSOLE_CATEGORY_LABELS[group.category]}
            </h2>
          ) : null}
          <div
            style={{
              display: "grid",
              gap: dense ? "0.55rem" : "0.85rem",
              gridTemplateColumns: gridTemplate,
            }}
          >
            {group.cards.map((c) => (
              <ConsoleCard key={c.key} card={c} dense={dense} />
            ))}
          </div>
        </section>
      ))}

      {!cards.length ? (
        <p className="esi-admin__lede" style={{ padding: "0 1.25rem 2rem" }}>
          No consoles available for your capabilities.
        </p>
      ) : null}
    </div>
  );
}

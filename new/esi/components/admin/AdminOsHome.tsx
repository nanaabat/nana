"use client";

import Link from "next/link";
import {
  ADMIN_CONSOLES,
  consoleVisible,
  type AdminConsoleDef,
} from "@/lib/admin/consoles";
import type { AdminCapability } from "@/lib/admin/team-access";
import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";
import "@/app/admin-analytics.css";

type Props = {
  adminEmail: string;
  capabilities: AdminCapability[];
};

function ConsoleCard({ console }: { console: AdminConsoleDef }) {
  const shell = console.status === "shell";
  return (
    <Link
      href={console.path}
      className="esi-admin__panel"
      style={{
        display: "block",
        padding: "1.1rem 1.2rem",
        textDecoration: "none",
        color: "inherit",
        opacity: shell ? 0.88 : 1,
        border: "1px solid rgba(128,128,128,0.28)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <p className="esi-admin__panel-title" style={{ margin: 0 }}>
          {console.label}
        </p>
        <span style={{ fontSize: 11, opacity: 0.65, whiteSpace: "nowrap" }}>
          {shell ? "Shell" : "Live"}
        </span>
      </div>
      <p className="esi-admin__lede" style={{ margin: "0.45rem 0 0", fontSize: 14 }}>
        {console.blurb}
      </p>
      <p style={{ margin: "0.65rem 0 0", fontSize: 12, opacity: 0.55 }}>{console.path}</p>
    </Link>
  );
}

export function AdminOsHome({ adminEmail, capabilities }: Props) {
  const visible = ADMIN_CONSOLES.filter((c) => consoleVisible(c, capabilities));

  return (
    <div className="esi-admin">
      <header className="esi-admin__hero">
        <div className="esi-admin__hero-row">
          <div>
            <p className="esi-admin__eyebrow">Company · Admin OS</p>
            <h1 className="esi-admin__title">Consoles</h1>
            <p className="esi-admin__lede">
              Separate bodies for each company system — not one mega-tab strip. Open a console to
              work; employment, testing, finance, and access stay distinct.
            </p>
          </div>
          <div className="esi-admin__hero-actions">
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

      <div
        style={{
          display: "grid",
          gap: "0.85rem",
          gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
          padding: "0 1.25rem 2rem",
        }}
      >
        {visible.map((c) => (
          <ConsoleCard key={c.id} console={c} />
        ))}
      </div>

      {!visible.length ? (
        <p className="esi-admin__lede" style={{ padding: "0 1.25rem 2rem" }}>
          No consoles available for your capabilities.
        </p>
      ) : null}
    </div>
  );
}

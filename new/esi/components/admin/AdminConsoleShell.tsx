"use client";

import Link from "next/link";
import type { AdminConsoleDef } from "@/lib/admin/consoles";
import "@/app/admin-analytics.css";

type Props = {
  console: AdminConsoleDef;
  adminEmail: string;
  children: React.ReactNode;
  /** Extra actions in the hero (e.g. section switches). */
  actions?: React.ReactNode;
};

export function AdminConsoleShell({ console, adminEmail, children, actions }: Props) {
  return (
    <div className="esi-admin">
      <header className="esi-admin__hero">
        <div className="esi-admin__hero-row">
          <div>
            <p className="esi-admin__eyebrow">
              <Link href="/admin" className="esi-admin__refresh" style={{ marginRight: 8 }}>
                Admin OS
              </Link>
              · {console.label}
              {console.status === "shell" ? " · shell" : ""}
            </p>
            <h1 className="esi-admin__title">{console.label}</h1>
            <p className="esi-admin__lede">{console.blurb}</p>
          </div>
          <div className="esi-admin__hero-actions">
            {actions}
            <Link href="/admin/application" className="esi-admin__refresh">
              Applications inbox →
            </Link>
            <Link href="/admin" className="esi-admin__refresh">
              All consoles →
            </Link>
            <span className="esi-admin__whoami" title={adminEmail}>
              <span className="esi-admin__whoami-dot" aria-hidden />
              {adminEmail}
            </span>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

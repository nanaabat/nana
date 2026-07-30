"use client";

import Link from "next/link";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { getConsole } from "@/lib/admin/consoles";

export function AdminRdConsole({ adminEmail }: { adminEmail: string }) {
  const console = getConsole("rd");
  return (
    <AdminConsoleShell console={console} adminEmail={adminEmail}>
      <div className="esi-admin__panel" style={{ margin: "0 1.25rem 1rem", padding: "1.25rem" }}>
        <p className="esi-admin__panel-title">Research &amp; experiments</p>
        <p className="esi-admin__lede">
          Track early product tracks, prototypes, and notes that are not ready for Growth or
          Products yet. Add your own R&amp;D boards from{" "}
          <Link href="/admin/studio">Studio</Link> if you want a dedicated shell.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gap: "0.85rem",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          padding: "0 1.25rem 2rem",
        }}
      >
        {[
          {
            href: "/admin/products",
            label: "Products shell",
            blurb: "Surfaces and miniapp grants",
          },
          {
            href: "/admin/issues",
            label: "Issues",
            blurb: "Bug / UX loop from testing",
          },
          {
            href: "/admin/growth?panel=miniapps",
            label: "Program miniapps",
            blurb: "Restricted tools registry",
          },
          {
            href: "/admin/studio",
            label: "Add an R&D board",
            blurb: "Create a custom console in Studio",
          },
        ].map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="esi-admin__panel"
            style={{
              display: "block",
              padding: "1rem 1.1rem",
              textDecoration: "none",
              color: "inherit",
              border: "1px solid rgba(128,128,128,0.28)",
            }}
          >
            <p className="esi-admin__panel-title" style={{ margin: 0 }}>
              {card.label}
            </p>
            <p className="esi-admin__lede" style={{ margin: "0.4rem 0 0", fontSize: 14 }}>
              {card.blurb}
            </p>
          </Link>
        ))}
      </div>
    </AdminConsoleShell>
  );
}

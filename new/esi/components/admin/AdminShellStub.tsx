"use client";

import Link from "next/link";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { getConsole, type AdminConsoleId } from "@/lib/admin/consoles";

export function AdminShellStub({
  consoleId,
  adminEmail,
  title,
  body,
  links,
}: {
  consoleId: AdminConsoleId;
  adminEmail: string;
  title: string;
  body: string;
  links: { href: string; label: string }[];
}) {
  const console = getConsole(consoleId);
  return (
    <AdminConsoleShell console={console} adminEmail={adminEmail}>
      <div className="esi-admin__panel" style={{ margin: "0 1.25rem 2rem", padding: "1.25rem" }}>
        <p className="esi-admin__panel-title">{title}</p>
        <p className="esi-admin__lede">{body}</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="esi-admin__refresh">
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </AdminConsoleShell>
  );
}

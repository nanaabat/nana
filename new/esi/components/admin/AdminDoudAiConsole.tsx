"use client";

import { useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { getConsole } from "@/lib/admin/consoles";
import type { DoudAiField } from "@/lib/doud/ai-fields";
import type { DoudAiUserRow } from "@/lib/db/doud-ai-users";

type Payload = {
  fields: DoudAiField[];
  never: string[];
  users: DoudAiUserRow[];
};

export function AdminDoudAiConsole({ adminEmail }: { adminEmail: string }) {
  const consoleDef = getConsole("ai");
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void fetch("/api/admin/doud-ai", { credentials: "include" })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as Payload & { message?: string };
        if (!res.ok) throw new Error(body.message || "Could not load AI data");
        if (alive) setData({ fields: body.fields, never: body.never, users: body.users });
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : "Could not load AI data");
      });
    return () => {
      alive = false;
    };
  }, []);

  const opted = data?.users.filter((u) => u.ux_opted_in).length ?? 0;

  return (
    <AdminConsoleShell console={consoleDef} adminEmail={adminEmail}>
      <div className="esi-admin__panel" style={{ margin: "0 1.25rem 1rem", padding: "1.25rem" }}>
        <p className="esi-admin__panel-title">What Doud may use</p>
        <p className="esi-admin__lede">
          Run and teach fields already sit on the account (vaults, Seals, plan). Extra Doud and
          Esi activity is stored only when they said yes at install.
        </p>
        <p className="esi-admin__lede" style={{ marginTop: 8 }}>
          {data
            ? `${data.users.length} people · ${opted} said yes`
            : error
              ? error
              : "Loading…"}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gap: "0.75rem",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          padding: "0 1.25rem 1rem",
        }}
      >
        {(data?.fields ?? []).map((field) => (
          <div
            key={field.id}
            className="esi-admin__panel"
            style={{ padding: "0.85rem 1rem", border: "1px solid var(--admin-border)" }}
          >
            <p className="esi-admin__panel-title" style={{ margin: 0 }}>
              {field.label}
            </p>
            <p className="esi-admin__lede" style={{ margin: "0.35rem 0 0", fontSize: 13 }}>
              {field.need === "consent" ? "Only if they said yes" : field.need === "teach" ? "Needed to teach" : "Needed to run"}
              {" · "}
              {field.source}
            </p>
          </div>
        ))}
      </div>

      {data?.never?.length ? (
        <div className="esi-admin__panel" style={{ margin: "0 1.25rem 1rem", padding: "1rem 1.25rem" }}>
          <p className="esi-admin__panel-title">Never stored</p>
          <ul className="esi-admin__lede" style={{ margin: "0.4rem 0 0", paddingLeft: "1.1rem" }}>
            {data.never.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="esi-admin__panel" style={{ margin: "0 1.25rem 2rem", padding: "1rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: "left", color: "var(--admin-muted)" }}>
              <th style={{ padding: "6px 8px" }}>Person</th>
              <th style={{ padding: "6px 8px" }}>Plan</th>
              <th style={{ padding: "6px 8px" }}>Consent</th>
              <th style={{ padding: "6px 8px" }}>Hosts</th>
              <th style={{ padding: "6px 8px" }}>Vaults</th>
              <th style={{ padding: "6px 8px" }}>Seals</th>
              <th style={{ padding: "6px 8px" }}>Doud</th>
              <th style={{ padding: "6px 8px" }}>Esi pages</th>
              <th style={{ padding: "6px 8px" }}>Last</th>
            </tr>
          </thead>
          <tbody>
            {(data?.users ?? []).map((user) => (
              <tr key={user.user_id} style={{ borderTop: "1px solid var(--admin-border)" }}>
                <td style={{ padding: "8px" }}>
                  <div>{user.name || user.handle || user.email || user.user_id.slice(0, 8)}</div>
                  <div style={{ color: "var(--admin-muted)" }}>{user.email || user.handle || ""}</div>
                </td>
                <td style={{ padding: "8px" }}>{user.plan || "-"}</td>
                <td style={{ padding: "8px" }}>{user.ux_opted_in ? "Yes" : "No"}</td>
                <td style={{ padding: "8px" }}>{user.hosts.join(", ") || "-"}</td>
                <td style={{ padding: "8px" }}>{user.vault_count}</td>
                <td style={{ padding: "8px" }}>
                  {user.seal_count}
                  {user.last_seal ? ` · ${user.last_seal}` : ""}
                </td>
                <td style={{ padding: "8px" }}>
                  {user.ux_opted_in
                    ? `${user.doud_wakes} wake / ${user.doud_actions} do / ${user.doud_lessons} lesson`
                    : "-"}
                </td>
                <td style={{ padding: "8px" }}>{user.ux_opted_in ? user.esi_pages : "-"}</td>
                <td style={{ padding: "8px", color: "var(--admin-muted)" }}>
                  {(user.last_active || user.created_at || "").slice(0, 10) || "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminConsoleShell>
  );
}

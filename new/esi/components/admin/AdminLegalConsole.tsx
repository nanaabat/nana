"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminBetaLegal } from "@/components/admin/AdminBetaLegal";
import { AdminTempEngineers } from "@/components/admin/AdminTempEngineers";
import { getConsole } from "@/lib/admin/consoles";

type LegalTab = "beta" | "temp_engineers";

function tabFromSearch(): LegalTab {
  if (typeof window === "undefined") return "temp_engineers";
  return new URLSearchParams(window.location.search).get("tab") === "beta"
    ? "beta"
    : "temp_engineers";
}

export function AdminLegalConsole({ adminEmail }: { adminEmail: string }) {
  const console = getConsole("legal");
  const [tab, setTab] = useState<LegalTab>("temp_engineers");

  useEffect(() => {
    setTab(tabFromSearch());
  }, []);

  function selectTab(next: LegalTab) {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState({}, "", url.toString());
  }

  return (
    <AdminConsoleShell
      console={console}
      adminEmail={adminEmail}
      actions={
        <>
          <Link href="/legal" className="esi-admin__refresh" target="_blank" rel="noreferrer">
            Public legal hub →
          </Link>
          <Link href="/engineer" className="esi-admin__refresh" target="_blank" rel="noreferrer">
            Engineer portal →
          </Link>
          <Link href="/admin/growth?panel=legal" className="esi-admin__refresh">
            Growth legal panel →
          </Link>
        </>
      }
    >
      <div style={{ padding: "0 1.25rem 2rem" }}>
        <div
          role="tablist"
          aria-label="Legal sections"
          style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "temp_engineers"}
            className="esi-admin__btn"
            onClick={() => selectTab("temp_engineers")}
          >
            Temp engineers
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "beta"}
            className="esi-admin__btn"
            onClick={() => selectTab("beta")}
          >
            Beta &amp; Head Lead
          </button>
        </div>
        {tab === "temp_engineers" ? (
          <AdminTempEngineers adminEmail={adminEmail} />
        ) : (
          <AdminBetaLegal adminEmail={adminEmail} />
        )}
      </div>
    </AdminConsoleShell>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminInHouseCalendar } from "@/components/admin/AdminInHouseCalendar";
import { AdminTeamChat } from "@/components/admin/AdminTeamChat";
import { getConsole } from "@/lib/admin/consoles";

type Section = "calendar" | "chat";

export function AdminOpsConsole({
  adminEmail,
  initialSection = "calendar",
}: {
  adminEmail: string;
  initialSection?: Section;
}) {
  const [section, setSection] = useState<Section>(initialSection);
  const console = getConsole("ops");

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("section", section);
    window.history.replaceState({}, "", url.toString());
  }, [section]);

  return (
    <AdminConsoleShell
      console={console}
      adminEmail={adminEmail}
      actions={
        <div className="esi-admin__range" role="tablist" aria-label="Operations sections">
          <button
            type="button"
            className={`esi-admin__refresh${section === "calendar" ? " is-active" : ""}`}
            onClick={() => setSection("calendar")}
          >
            Calendar
          </button>
          <button
            type="button"
            className={`esi-admin__refresh${section === "chat" ? " is-active" : ""}`}
            onClick={() => setSection("chat")}
          >
            Team chat
          </button>
          <Link href="/admin/application" className="esi-admin__refresh">
            Inbox
          </Link>
        </div>
      }
    >
      {section === "calendar" ? (
        <AdminInHouseCalendar adminEmail={adminEmail} />
      ) : (
        <AdminTeamChat adminEmail={adminEmail} />
      )}
    </AdminConsoleShell>
  );
}

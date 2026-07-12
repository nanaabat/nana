"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminInHouseCalendar } from "@/components/admin/AdminInHouseCalendar";
import { AdminTeamChat } from "@/components/admin/AdminTeamChat";
import { AdminTodoStation } from "@/components/admin/AdminTodoStation";
import { getConsole } from "@/lib/admin/consoles";

type Section = "meetings" | "testing" | "todos" | "chat";

function normalizeSection(raw: string | undefined): Section {
  if (raw === "testing" || raw === "testing_station") return "testing";
  if (raw === "todos" || raw === "todo") return "todos";
  if (raw === "chat") return "chat";
  // Legacy ?section=calendar → meetings
  if (raw === "calendar") return "meetings";
  return "meetings";
}

export function AdminOpsConsole({
  adminEmail,
  initialSection = "meetings",
}: {
  adminEmail: string;
  initialSection?: Section | "calendar";
}) {
  const [section, setSection] = useState<Section>(
    normalizeSection(initialSection),
  );
  const console = getConsole("ops");

  useEffect(() => {
    setSection(normalizeSection(initialSection));
  }, [initialSection]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("section", section);
    window.history.replaceState({}, "", url.toString());
  }, [section]);

  const tabs: { id: Section; label: string }[] = [
    { id: "meetings", label: "Meetings" },
    { id: "testing", label: "Testing station" },
    { id: "todos", label: "To-do station" },
    { id: "chat", label: "Team chat" },
  ];

  return (
    <AdminConsoleShell
      console={console}
      adminEmail={adminEmail}
      actions={
        <div className="esi-admin__range" role="tablist" aria-label="Operations sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`esi-admin__refresh${section === t.id ? " is-active" : ""}`}
              onClick={() => setSection(t.id)}
            >
              {t.label}
            </button>
          ))}
          <Link href="/admin/application" className="esi-admin__refresh">
            Inbox
          </Link>
        </div>
      }
    >
      {section === "meetings" ? (
        <AdminInHouseCalendar adminEmail={adminEmail} mode="meetings" />
      ) : null}
      {section === "testing" ? (
        <AdminInHouseCalendar adminEmail={adminEmail} mode="testing" />
      ) : null}
      {section === "todos" ? <AdminTodoStation adminEmail={adminEmail} /> : null}
      {section === "chat" ? <AdminTeamChat adminEmail={adminEmail} /> : null}
    </AdminConsoleShell>
  );
}

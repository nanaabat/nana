"use client";

import { useEffect, useState } from "react";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminBetaProgramHub } from "@/components/admin/AdminBetaProgramHub";
import { getConsole } from "@/lib/admin/consoles";
import type { ProgramHubPanelId } from "@/lib/beta/program-miniapps";
import "@/app/beta-lounge.css";

export function AdminGrowthConsole({
  adminEmail,
  isHost,
  initialPanel = "overview",
}: {
  adminEmail: string;
  isHost: boolean;
  initialPanel?: ProgramHubPanelId;
}) {
  const [panel, setPanel] = useState<ProgramHubPanelId>(initialPanel);
  const console = getConsole("growth");

  useEffect(() => {
    setPanel(initialPanel);
  }, [initialPanel]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("panel", panel);
    window.history.replaceState({}, "", url.toString());
  }, [panel]);

  return (
    <AdminConsoleShell console={console} adminEmail={adminEmail}>
      <AdminBetaProgramHub
        adminEmail={adminEmail}
        isHost={isHost}
        initialPanel={panel}
        onPanelChange={setPanel}
      />
    </AdminConsoleShell>
  );
}

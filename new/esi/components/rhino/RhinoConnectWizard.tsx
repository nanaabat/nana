"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type OooSessionHint = {
  ooo_endpoint: string;
  ready: boolean;
};

async function downloadFrom(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message ?? data.error ?? "Setup failed");
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

export function RhinoConnectWizard() {
  const [loading, setLoading] = useState<"config" | "script" | null>(null);
  const [done, setDone] = useState<"config" | "script" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sessionHint, setSessionHint] = useState<OooSessionHint | null>(null);

  useEffect(() => {
    fetch("/api/ooo/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ooo_endpoint) {
          setSessionHint({ ooo_endpoint: data.ooo_endpoint, ready: Boolean(data.ready) });
        }
      })
      .catch(() => {});
  }, []);

  async function authorizeConfig() {
    setError(null);
    setLoading("config");
    try {
      await downloadFrom("/api/rhino/setup?download=config", "config.json");
      setDone("config");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(null);
    }
  }

  async function downloadScript() {
    setError(null);
    setLoading("script");
    try {
      await downloadFrom("/api/rhino/setup?download=script", "esi-rhino-setup.ps1");
      setDone("script");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(null);
    }
  }

  const coreIsLocal =
    sessionHint?.ooo_endpoint.includes("127.0.0.1") ||
    sessionHint?.ooo_endpoint.includes("localhost");

  return (
    <Card className="flex max-w-xl flex-col gap-4 p-6">
      <h2 className="text-lg font-semibold">Authorize OOO for Rhino</h2>
      <p className="text-sm text-[var(--esi-text-muted)]">
        Same memory in Rhino and on Esi. When you connect a file, every record appears on your Time
        Machine. Collaborators and forks use the same vault id — OOO keeps history exact.
      </p>

      {sessionHint && (
        <p className="rounded-md bg-[var(--esi-surface-elevated)] px-3 py-2 text-xs text-[var(--esi-text-muted)]">
          OOO Core: <code className="text-[var(--esi-text)]">{sessionHint.ooo_endpoint}</code>
          {coreIsLocal && (
            <>
              {" "}
              — local only. Host Core on Fly and set{" "}
              <code className="text-[var(--esi-text)]">ESI_OOO_CORE_URL</code> on esi-test for always-on.
            </>
          )}
        </p>
      )}

      <ol className="list-decimal space-y-2 pl-5 text-sm text-[var(--esi-text)]">
        <li>Install <strong>OOO for Rhino</strong> (.rhp) on your machine</li>
        <li>
          Click <strong>Authorize this PC</strong> — save{" "}
          <code className="text-xs">config.json</code> to{" "}
          <code className="text-xs">%USERPROFILE%\.esi\config.json</code>
        </li>
        <li>In Rhino: <code className="text-xs">OooConnect</code> — binds file ↔ Esi project</li>
        <li>Model — moments sync to Studio Time Machine; pulse increases on Activity</li>
        <li>
          <code className="text-xs">OooDisconnect</code> — stop live capture; history stays saved
        </li>
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={authorizeConfig} disabled={loading !== null}>
          {loading === "config" ? "Preparing…" : "Authorize this PC"}
        </Button>
        <Button variant="secondary" onClick={downloadScript} disabled={loading !== null}>
          {loading === "script" ? "Preparing…" : "Auto-setup (PowerShell)"}
        </Button>
      </div>

      {done === "config" && (
        <p className="text-sm text-green-700">
          Downloaded <code className="text-xs">config.json</code>. Move it to{" "}
          <code className="text-xs">%USERPROFILE%\.esi\config.json</code>, then run{" "}
          <code className="text-xs">OooConnect</code> in Rhino.
        </p>
      )}
      {done === "script" && (
        <p className="text-sm text-green-700">
          Script downloaded. Run it in PowerShell, then <code className="text-xs">OooConnect</code> in
          Rhino.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-[var(--esi-text-muted)]">
        Need beta access? <Link href="/billing">Billing</Link>
      </p>
    </Card>
  );
}

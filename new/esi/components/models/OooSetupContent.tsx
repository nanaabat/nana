"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CadHostSetupTabs } from "@/components/cad/CadHostSetupTabs";
import { OOO_SETUP_VERSION } from "@/lib/ooo/ooo-setup-model";
import type { OooSessionPayload } from "@/lib/ooo/session";

type OooSetupVersionInfo = {
  version: string;
  enable_products?: string[];
  filenames?: { all: string; rhino: string };
};

async function downloadFrom(url: string, filename: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const msg = data.error ?? data.message;
    throw new Error(typeof msg === "string" ? msg : `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

function OooConnectWizard() {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rhinoVersion, setRhinoVersion] = useState<"8" | "7">("8");
  const [liveSetup, setLiveSetup] = useState<OooSetupVersionInfo | null>(null);

  useEffect(() => {
    fetch("/api/ooo/setup/version", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.version === "string") {
          setLiveSetup(data as OooSetupVersionInfo);
        }
      })
      .catch(() => {});
  }, []);

  const products = liveSetup?.enable_products ?? [];
  const setupFilename =
    liveSetup?.filenames?.rhino ?? `OOOSetup-v${OOO_SETUP_VERSION}-rhino.cmd`;

  async function downloadOooSetup() {
    setError(null);
    setLoading(true);
    try {
      await downloadFrom(
        `/api/ooo/setup?download=auto&hosts=rhino&version=${rhinoVersion}`,
        setupFilename,
      );
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="flex max-w-xl flex-col gap-4 border-2 border-[var(--esi-accent)]/30 p-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--esi-accent)]">
          Install for all models
        </p>
        <h2 className="text-lg font-semibold text-[var(--esi-text)]">OOO Setup</h2>
        <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
          One download: CAD auth, Esi for Rhino, and every model your account is entitled to.
          Then switch Echo / Mist / Orwrd / combos inside CAD.
        </p>
        {products.length > 0 ? (
          <p className="mt-2 text-sm text-[var(--esi-text)]">
            Will enable: {products.join(", ")}
          </p>
        ) : (
          <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
            Sign in to see which models this install enables.
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {(["8", "7"] as const).map((v) => (
          <button
            key={v}
            type="button"
            className={
              rhinoVersion === v
                ? "rounded-md bg-[var(--esi-accent)] px-3 py-1.5 text-sm text-[var(--esi-on-accent)]"
                : "rounded-md border border-[var(--esi-border-subtle)] px-3 py-1.5 text-sm text-[var(--esi-text)]"
            }
            onClick={() => setRhinoVersion(v)}
          >
            Rhino {v}
          </button>
        ))}
      </div>

      {error ? (
        <p className="text-sm text-[var(--esi-text)]" role="alert">
          {error}
        </p>
      ) : null}
      {done ? (
        <p className="text-sm text-[var(--esi-text)]">
          Download started. Run the installer, then OooConnect and pick a model.
        </p>
      ) : null}

      <Button onClick={downloadOooSetup} disabled={loading}>
        {loading
          ? "Preparing…"
          : `Download OOO Setup v${liveSetup?.version ?? OOO_SETUP_VERSION}`}
      </Button>
    </Card>
  );
}

/** OOO models tab: all entitled products + universal / per-CAD CAD setup. */
export function OooSetupContent({ session }: { session: OooSessionPayload | null }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-xl">
        <h1 className="text-2xl font-semibold text-[var(--esi-text)]">OOO</h1>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          All models for this account. Prefer solo installs? Use{" "}
          <Link href="/echo" className="text-[var(--esi-accent)] underline">
            Echo
          </Link>
          ,{" "}
          <Link href="/models/mist" className="text-[var(--esi-accent)] underline">
            Mist
          </Link>
          , or{" "}
          <Link href="/models/orwrd" className="text-[var(--esi-accent)] underline">
            Orwrd
          </Link>{" "}
          instead.
        </p>
      </div>

      <CadHostSetupTabs
        product="ooo"
        session={session}
        universalSlot={<OooConnectWizard />}
      />
    </div>
  );
}

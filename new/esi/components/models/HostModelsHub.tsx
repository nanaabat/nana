"use client";

import { useCallback, useEffect, useState } from "react";
import {
  HostModelSwitcher,
  readStoredHostModelId,
  writeStoredHostModelId,
  type HostModelSwitcherItem,
} from "@/components/models/HostModelSwitcher";

type SessionShape = {
  default_host_model_id?: string;
  host_models?: HostModelSwitcherItem[];
  versions?: {
    ooo_protocol?: string;
    product_models?: Record<string, { name: string; version: string }>;
  };
  entitled_products?: string[];
};

export function HostModelsHub() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [models, setModels] = useState<HostModelSwitcherItem[]>([]);
  const [activeId, setActiveId] = useState("echo");
  const [protocolHint, setProtocolHint] = useState<string | null>(null);
  const [activeCaps, setActiveCaps] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/ooo/session", { credentials: "include" });
        if (!res.ok) {
          throw new Error(res.status === 401 ? "Sign in to pick models." : `Session ${res.status}`);
        }
        const data = (await res.json()) as SessionShape;
        if (cancelled) return;
        const list = data.host_models ?? [];
        setModels(list);
        const stored = readStoredHostModelId();
        const pick =
          (stored && list.find((m) => m.id === stored && m.entitled)?.id) ||
          data.default_host_model_id ||
          list.find((m) => m.entitled)?.id ||
          "echo";
        setActiveId(pick);
        writeStoredHostModelId(pick);
        const echoV = data.versions?.product_models?.echo;
        const proto = data.versions?.ooo_protocol;
        setProtocolHint(
          [
            proto ? `OOO ${proto}` : null,
            echoV ? `Echo model ${echoV.version}` : null,
            "Bump product minor when a better model ships",
          ]
            .filter(Boolean)
            .join(" · "),
        );
        const active = list.find((m) => m.id === pick);
        setActiveCaps(summarizeCaps(active));
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load models");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const onSelect = useCallback(
    (id: string) => {
      setActiveId(id);
      writeStoredHostModelId(id);
      const active = models.find((m) => m.id === id);
      setActiveCaps(summarizeCaps(active));
    },
    [models],
  );

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <section className="esi-echo-card" aria-label="OOO models">
        <div className="esi-echo-card__head">
          <p className="esi-echo-card__eyebrow">OOO models</p>
          <h2 className="esi-echo-card__title">Switch product models</h2>
        </div>
        <p className="esi-echo-card__body">
          Pick Echo, ORWD, Mist, Inum, or any pair / trio / all. Same switcher pattern as Cursor:
          search, select, and the host plugin follows your choice. Product versions (Echo 1.5) are
          separate from the OOO engine protocol version.
        </p>

        {loading ? (
          <p className="esi-echo-card__body">Loading models…</p>
        ) : error ? (
          <p className="esi-echo-card__body">{error}</p>
        ) : (
          <>
            <div className="esi-host-model-hub__switcher">
              <HostModelSwitcher
                models={models}
                activeId={activeId}
                onSelect={onSelect}
                protocolHint={protocolHint}
              />
            </div>
            {activeCaps ? (
              <p className="esi-echo-card__hint" style={{ marginTop: "1rem" }}>
                Active gates: {activeCaps}
              </p>
            ) : null}
            <p className="esi-echo-card__hint" style={{ marginTop: "0.75rem" }}>
              In Rhino: run <code>OooSelectHostModel</code> after Connect, or reopen Connect so the
              session refreshes.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

function summarizeCaps(m: HostModelSwitcherItem | undefined): string {
  if (!m || !m.entitled) return "";
  const caps = m.capabilities;
  if (!caps) return m.label;
  const on = Object.entries(caps)
    .filter(([, v]) => v)
    .map(([k]) => k.replace(/_/g, " "));
  return on.length ? on.join(", ") : m.label;
}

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
};

type HostModelsHubProps = {
  /** compact = embed next to Time Machine (no full page chrome). */
  variant?: "page" | "compact";
};

export function HostModelsHub({ variant = "page" }: HostModelsHubProps) {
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
          (data as { active_host_model_id?: string }).active_host_model_id ||
          data.default_host_model_id ||
          list.find((m) => m.entitled)?.id ||
          "echo";
        setActiveId(pick);
        writeStoredHostModelId(pick);
        const echoV = data.versions?.product_models?.echo;
        const proto = data.versions?.ooo_protocol;
        setProtocolHint(
          [proto ? `OOO ${proto}` : null, echoV ? `Echo ${echoV.version}` : null]
            .filter(Boolean)
            .join(" · "),
        );
        setActiveCaps(summarizeCaps(list.find((m) => m.id === pick)));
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
      setActiveCaps(summarizeCaps(models.find((m) => m.id === id)));
      void fetch("/api/ooo/host-model", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model_id: id }),
      }).catch(() => {
        /* local pick still applies */
      });
    },
    [models],
  );

  const body = (
    <>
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
            <p className="esi-echo-card__hint" style={{ marginTop: "0.75rem" }}>
              Active: {activeCaps}
            </p>
          ) : null}
        </>
      )}
    </>
  );

  if (variant === "compact") {
    return (
      <section className="esi-ooo-models-compact" aria-label="OOO models">
        <p className="esi-echo-card__body" style={{ marginBottom: "0.75rem" }}>
          Echo, ORWD, Mist, Inum, or any combination. CAD plugins follow this choice after Connect.
        </p>
        {body}
      </section>
    );
  }

  return (
    <div className="esi-echo-page mx-auto max-w-3xl py-6">
      <section className="esi-echo-card" aria-label="OOO models">
        <div className="esi-echo-card__head">
          <h2 className="esi-echo-card__title">OOO models</h2>
        </div>
        <p className="esi-echo-card__body">
          Pick Echo, ORWD, Mist, Inum, or any pair / trio / all. Product versions (Echo 1.5) are
          separate from the OOO engine protocol. Host plugins use the same selection after Connect.
        </p>
        {body}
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

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  HostModelSwitcher,
  subscribeHostModelIdChanges,
  writeStoredHostModelId,
  type HostModelSwitcherItem,
} from "@/components/models/HostModelSwitcher";

type SessionShape = {
  default_host_model_id?: string;
  active_host_model_id?: string;
  host_models?: HostModelSwitcherItem[];
  capabilities?: Record<string, boolean>;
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
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const applyActive = useCallback((list: HostModelSwitcherItem[], id: string, broadcast = true) => {
    setActiveId(id);
    if (broadcast) writeStoredHostModelId(id);
    else {
      try {
        localStorage.setItem("esi_ooo_host_model_id", id);
      } catch {
        /* ignore */
      }
    }
    setActiveCaps(summarizeCaps(list.find((m) => m.id === id)));
  }, []);

  const syncFromSession = useCallback(async (opts?: { quiet?: boolean }) => {
    try {
      // No x-ooo-host-model: resolve from account server pref → cookie → default.
      const res = await fetch("/api/ooo/session", { credentials: "include" });
      if (!res.ok) {
        if (!opts?.quiet) {
          throw new Error(res.status === 401 ? "Sign in to pick models." : `Session ${res.status}`);
        }
        return;
      }
      const data = (await res.json()) as SessionShape;
      const list = data.host_models ?? [];
      setModels(list);
      const pick =
        (data.active_host_model_id &&
          list.find((m) => m.id === data.active_host_model_id && m.entitled)?.id) ||
        data.default_host_model_id ||
        list.find((m) => m.entitled)?.id ||
        "echo";
      applyActive(list, pick, true);
      const echoV = data.versions?.product_models?.echo;
      const proto = data.versions?.ooo_protocol;
      setProtocolHint(
        [proto ? `OOO ${proto}` : null, echoV ? `Echo ${echoV.version}` : null]
          .filter(Boolean)
          .join(" · "),
      );
      setError(null);
    } catch (e) {
      if (!opts?.quiet) setError(e instanceof Error ? e.message : "Failed to load models");
    }
  }, [applyActive]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await syncFromSession();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [syncFromSession]);

  // Event-driven + light poll while page is visible (no 1s hammer).
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") void syncFromSession({ quiet: true });
    };
    const onFocus = () => {
      void syncFromSession({ quiet: true });
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    const unsub = subscribeHostModelIdChanges((id) => {
      if (id === activeIdRef.current) return;
      void syncFromSession({ quiet: true });
    });
    const poll = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void syncFromSession({ quiet: true });
    }, 30_000);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
      unsub();
      window.clearInterval(poll);
    };
  }, [syncFromSession]);

  const onSelect = useCallback(
    async (id: string) => {
      const m = models.find((x) => x.id === id && x.entitled);
      if (!m) return;
      applyActive(models, id, true);
      try {
        const res = await fetch("/api/ooo/host-model", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model_id: id }),
        });
        if (!res.ok) {
          await syncFromSession({ quiet: true });
          return;
        }
        const body = (await res.json()) as {
          capabilities?: Record<string, boolean>;
          active_host_model_id?: string;
        };
        if (body.capabilities) {
          setActiveCaps(
            summarizeCaps({
              ...m,
              capabilities: body.capabilities,
            }),
          );
        }
      } catch {
        /* local pick still applies until next session load */
      }
    },
    [models, applyActive, syncFromSession],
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
              onSelect={(id) => {
                void onSelect(id);
              }}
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

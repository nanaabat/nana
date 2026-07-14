"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type HostModelSwitcherItem = {
  id: string;
  label: string;
  tag: string;
  size?: string;
  description?: string;
  entitled: boolean;
  capabilities?: Record<string, boolean>;
  usage_limit?: { monthly_suggest_calls?: number | null; note?: string } | null;
  search_text?: string;
};

type HostModelSwitcherProps = {
  models: HostModelSwitcherItem[];
  activeId: string;
  onSelect: (id: string) => void;
  /** Optional line under the trigger (OOO protocol / bump hint). */
  protocolHint?: string | null;
  disabled?: boolean;
};

const STORAGE_KEY = "esi_ooo_host_model_id";
const BROADCAST_CHANNEL = "esi-ooo-host-model";

export function readStoredHostModelId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeStoredHostModelId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
  try {
    const ch = new BroadcastChannel(BROADCAST_CHANNEL);
    ch.postMessage({ modelId: id, ts: Date.now() });
    ch.close();
  } catch {
    /* BroadcastChannel unsupported */
  }
}

/** Subscribe to cross-tab / same-origin host model picks (BroadcastChannel + storage). */
export function subscribeHostModelIdChanges(onChange: (modelId: string) => void): () => void {
  if (typeof window === "undefined") return () => {};
  let ch: BroadcastChannel | null = null;
  try {
    ch = new BroadcastChannel(BROADCAST_CHANNEL);
    ch.onmessage = (ev) => {
      const id = (ev.data as { modelId?: string } | null)?.modelId;
      if (typeof id === "string" && id.trim()) onChange(id.trim());
    };
  } catch {
    ch = null;
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY || typeof e.newValue !== "string" || !e.newValue.trim()) return;
    onChange(e.newValue.trim());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    try {
      ch?.close();
    } catch {
      /* ignore */
    }
  };
}

/**
 * OOO model picker: search, scrollable list, versioned labels + tag column.
 */
export function HostModelSwitcher({
  models,
  activeId,
  onSelect,
  protocolHint,
  disabled,
}: HostModelSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const active = models.find((m) => m.id === activeId) ?? models.find((m) => m.entitled);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return models;
    return models.filter((m) => {
      const hay = (m.search_text ?? `${m.id} ${m.label} ${m.tag} ${m.description ?? ""}`).toLowerCase();
      return hay.includes(q);
    });
  }, [models, query]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const pick = useCallback(
    (id: string, entitled: boolean) => {
      if (!entitled) return;
      writeStoredHostModelId(id);
      onSelect(id);
      setOpen(false);
    },
    [onSelect],
  );

  return (
    <div className="esi-host-model-switcher" ref={rootRef}>
      <button
        type="button"
        className="esi-host-model-switcher__trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="esi-host-model-switcher__trigger-label">
          {active?.label ?? "Select model"}
          {active?.tag ? (
            <span className="esi-host-model-switcher__trigger-tag"> {active.tag}</span>
          ) : null}
        </span>
        <span className="esi-host-model-switcher__chevron" aria-hidden>
          ▾
        </span>
      </button>

      {open ? (
        <div className="esi-host-model-switcher__pop" role="listbox">
          <div className="esi-host-model-switcher__search">
            <input
              ref={inputRef}
              type="search"
              placeholder="Search models"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search models"
            />
          </div>
          <ul className="esi-host-model-switcher__list">
            {filtered.map((m) => {
              const selected = m.id === activeId;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    disabled={!m.entitled}
                    className={
                      "esi-host-model-switcher__row" +
                      (selected ? " is-selected" : "") +
                      (!m.entitled ? " is-locked" : "")
                    }
                    onClick={() => pick(m.id, m.entitled)}
                    title={m.description}
                  >
                    <span className="esi-host-model-switcher__row-main">
                      {selected ? (
                        <span className="esi-host-model-switcher__check" aria-hidden>
                          ✓
                        </span>
                      ) : (
                        <span className="esi-host-model-switcher__check-spacer" aria-hidden />
                      )}
                      <span className="esi-host-model-switcher__name">{m.label}</span>
                    </span>
                    <span className="esi-host-model-switcher__row-tag">
                      {!m.entitled ? "Locked" : m.tag}
                      {m.usage_limit?.monthly_suggest_calls != null
                        ? ` · ${m.usage_limit.monthly_suggest_calls}/mo`
                        : ""}
                    </span>
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 ? (
              <li className="esi-host-model-switcher__empty">No models match.</li>
            ) : null}
          </ul>
          {protocolHint ? (
            <div className="esi-host-model-switcher__footer">{protocolHint}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

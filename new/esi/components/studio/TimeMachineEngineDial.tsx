"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  engineProfileBundleChip,
  engineProfileMenuDescription,
  engineProfileTriggerLabel,
} from "@/lib/ooo/engine-profile-labels";
import { OOO_MVP1_SHIP } from "@/lib/ooo/mvp1-ship";
import type { OooEngineProfile } from "@/lib/ooo/engine-profiles";
import { ESI_GLOBAL_VAULT_ID } from "@/lib/ooo/client-storage";
import { useEngineProfileSelection } from "@/hooks/useEngineProfileSelection";

type TimeMachineEngineDialProps = {
  projectId?: string;
  variant?: "bezel" | "opening" | "inline";
  onChange?: (profile: OooEngineProfile) => void;
};

/**
 * Memory engine picker on the Time machine — Esi dropdown, scales as OOO profiles grow.
 */
export function TimeMachineEngineDial({
  projectId = ESI_GLOBAL_VAULT_ID,
  variant = "bezel",
  onChange,
}: TimeMachineEngineDialProps) {
  const { loading, ready, profiles, profileId, activeProfile, selectProfile, session } =
    useEngineProfileSelection(projectId, onChange);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function onDocPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) close();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("pointerdown", onDocPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDocPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const rootClass = `esi-tm-engine-menu esi-tm-engine-menu--${variant}${
    loading || !ready ? " esi-tm-engine-menu--muted" : ""
  }`;

  if (loading) {
    return (
      <div className={rootClass} role="group" aria-label="Memory engine">
        <span className="esi-tm-engine-menu__tag">ENG</span>
        <span className="esi-tm-engine-menu__pulse" aria-hidden />
      </div>
    );
  }

  if (!ready || profiles.length === 0) {
    return (
      <div className={rootClass} role="group" aria-label="Memory engine">
        <span className="esi-tm-engine-menu__tag">ENG</span>
        <span className="esi-tm-engine-menu__off">OFF</span>
      </div>
    );
  }

  const active = activeProfile ?? profiles[0]!;
  const isDevPreview = session?.dev_preview === true;
  const canOpen = profiles.length > 1;

  function pick(nextId: string) {
    selectProfile(nextId);
    close();
  }

  return (
    <div className={rootClass} role="group" aria-label="Memory engine" ref={rootRef}>
      <span className="esi-tm-engine-menu__tag">ENG</span>

      <div className="esi-tm-engine-menu__control">
        <button
          type="button"
          className="esi-tm-engine-menu__trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          disabled={!canOpen}
          onClick={() => (canOpen ? setOpen((v) => !v) : undefined)}
          title={canOpen ? "Switch memory engine" : active.label}
        >
          <span className="esi-tm-engine-menu__value">{engineProfileTriggerLabel(active)}</span>
          {canOpen ? (
            <span className="esi-tm-engine-menu__chevron" aria-hidden>
              ▾
            </span>
          ) : null}
        </button>

        {open && canOpen ? (
          <div className="esi-tm-engine-menu__panel">
            <div className="esi-tm-engine-menu__header">
              <div>
                <p className="esi-tm-engine-menu__header-label">Memory engine</p>
                <p className="esi-tm-engine-menu__header-ship">{OOO_MVP1_SHIP.label} on Esi</p>
              </div>
              <span className="esi-tm-engine-menu__count">{profiles.length}</span>
            </div>

            <ul id={listId} className="esi-tm-engine-menu__list" role="listbox" aria-label="OOO engine profiles">
              {profiles.map((profile) => {
                const selected = profile.id === profileId;
                return (
                  <li key={profile.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`esi-tm-engine-menu__option${selected ? " is-active" : ""}`}
                      onClick={() => pick(profile.id)}
                    >
                      <span className="esi-tm-engine-menu__option-main">
                        <span className="esi-tm-engine-menu__option-label">{profile.label}</span>
                        {selected ? (
                          <span className="esi-tm-engine-menu__check" aria-hidden>
                            ✓
                          </span>
                        ) : null}
                      </span>
                      <span className="esi-tm-engine-menu__option-desc">
                        {engineProfileMenuDescription(profile)}
                      </span>
                      <span className="esi-tm-engine-menu__chip">{engineProfileBundleChip(profile)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {isDevPreview ? (
              <p className="esi-tm-engine-menu__footer">Sign in to bind engine to your Esi account</p>
            ) : (
              <p className="esi-tm-engine-menu__footer">
                Jump, Merge, and capture run on the selected profile
              </p>
            )}
          </div>
        ) : null}
      </div>

      {variant === "opening" && isDevPreview ? (
        <span className="esi-tm-engine-menu__bind">Sign in to bind</span>
      ) : null}
    </div>
  );
}

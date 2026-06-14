"use client";



import { TimeMachineEngineDial } from "@/components/studio/TimeMachineEngineDial";

import { useEngineProfileSelection } from "@/hooks/useEngineProfileSelection";

import type { OooEngineProfile } from "@/lib/ooo/engine-profiles";



type ChronicleEngineSwitcherProps = {

  projectId: string;

  onChange?: (profile: OooEngineProfile) => void;

  compact?: boolean;

  variant?: "default" | "time-machine";

};



/**

 * Switch OOO engine profile on the Chronicle (ADR-011).

 * Time machine surfaces use dial slots; Chronicle uses a standard panel control.

 */

export function ChronicleEngineSwitcher({

  projectId,

  onChange,

  compact = false,

  variant = "default",

}: ChronicleEngineSwitcherProps) {

  const { loading, ready, profiles, profileId, activeProfile, selectProfile } =

    useEngineProfileSelection(projectId, onChange);



  if (variant === "time-machine") {

    return <TimeMachineEngineDial projectId={projectId} variant="bezel" onChange={onChange} />;

  }



  if (loading) {

    return (

      <span className="text-xs text-[var(--esi-text-muted)]">Loading engines…</span>

    );

  }



  if (!ready || profiles.length === 0) {

    return (

      <span className="text-xs text-[var(--esi-text-muted)]">OOO not enabled</span>

    );

  }



  const active = activeProfile ?? profiles[0];



  if (profiles.length === 1) {

    return (

      <div

        className={

          compact

            ? "text-xs text-[var(--esi-text-muted)]"

            : "rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2"

        }

      >

        <span className="font-medium text-[var(--esi-text)]">Engine:</span>{" "}

        <span>{active.label}</span>

      </div>

    );

  }



  return (

    <div

      className={

        compact

          ? "inline-flex items-center gap-2"

          : "rounded-lg border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] px-3 py-2"

      }

    >

      {!compact && (

        <div className="mb-1">

          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--esi-text-muted)]">

            OOO engine

          </p>

          <p className="text-[11px] text-[var(--esi-text-muted)]">

            Jump, Merge, and capture use the selected profile.

          </p>

        </div>

      )}

      <label className="inline-flex flex-wrap items-center gap-2">

        {compact && (

          <span className="text-xs font-medium text-[var(--esi-text-muted)]">Engine</span>

        )}

        <select

          className="max-w-[220px] cursor-pointer rounded-md border border-white/[0.08] bg-[var(--esi-bg)] px-2 py-1 text-xs font-medium text-[var(--esi-text)] focus:outline-none focus:ring-1 focus:ring-[var(--esi-accent)]"

          aria-label="Memory engine profile"

          value={profileId}

          onChange={(e) => selectProfile(e.target.value)}

        >

          {profiles.map((p) => (

            <option key={p.id} value={p.id}>

              {p.label}

              {p.is_default ? " (default)" : ""}

            </option>

          ))}

        </select>

      </label>

      {!compact && active && (

        <p className="mt-1 text-[11px] text-[var(--esi-text-muted)]">{active.description}</p>

      )}

    </div>

  );

}


"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TimeMachineIgnition } from "@/components/studio/TimeMachineIgnition";
import { TimeMachineScrubber } from "@/components/studio/TimeMachineScrubber";
import { formatRelativeTime } from "@/lib/utils/format";
import { getInlinePreviewFile, getStateTitle } from "@/lib/utils/state-display";
import type { StudioVaultChronicle } from "@/lib/db/states";
import type { ProjectWithMeta } from "@/types/project";

type TimeMachineCockpitProps = {
  projects: ProjectWithMeta[];
};

export function TimeMachineCockpit({ projects }: TimeMachineCockpitProps) {
  const [vaults, setVaults] = useState<StudioVaultChronicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVaultId, setSelectedVaultId] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/studio/chronicle", { credentials: "include", cache: "no-store" });
        if (res.ok) {
          const json = (await res.json()) as { vaults: StudioVaultChronicle[] };
          setVaults(json.vaults);
          if (json.vaults[0]) {
            setSelectedVaultId(json.vaults[0].project.id);
          } else if (projects[0]) {
            setSelectedVaultId(projects[0].id);
          }
        } else if (projects[0]) {
          setSelectedVaultId(projects[0].id);
        }
      } catch {
        if (projects[0]) setSelectedVaultId(projects[0].id);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [projects]);

  const activeVault = useMemo(
    () => vaults.find((v) => v.project.id === selectedVaultId) ?? null,
    [vaults, selectedVaultId]
  );

  const states = activeVault?.states ?? [];

  useEffect(() => {
    if (!activeVault || activeVault.states.length === 0) return;
    const sts = activeVault.states;
    const currentIdx = sts.findIndex((s) => s.current);
    setSelectedIndex(currentIdx >= 0 ? currentIdx : sts.length - 1);
  }, [selectedVaultId, activeVault]);

  const selectedState = states[selectedIndex] ?? null;
  const preview = selectedState ? getInlinePreviewFile(selectedState) : null;
  const versionLabel = selectedState ? `v${String(selectedIndex + 1).padStart(2, "0")}` : "v00";
  const dialRotation = states.length > 1 ? (selectedIndex / (states.length - 1)) * 270 - 135 : -135;

  if (loading) {
    return (
      <div className="esi-tm-cockpit esi-tm-cockpit--loading" aria-busy="true">
        <p className="esi-tm-cockpit__loading">Winding the Chronicle…</p>
      </div>
    );
  }

  if (projects.length === 0) {
    return <TimeMachineIgnition variant="no-vault" />;
  }

  if (vaults.length === 0) {
    const first = projects[0];
    return <TimeMachineIgnition variant="awaiting-save" project={first} />;
  }

  return (
    <section className="esi-tm-cockpit" aria-labelledby="tm-cockpit-heading">
      <div className="esi-tm-cockpit__mast">
        <div className="esi-tm-cockpit__dial-wrap" aria-hidden>
          <svg viewBox="0 0 200 200" className="esi-tm-cockpit__dial">
            <circle cx="100" cy="100" r="90" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
            <circle
              cx="100"
              cy="100"
              r="74"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="1"
              strokeDasharray="3 7"
              className="esi-tm-cockpit__ring--slow"
            />
            <circle cx="100" cy="100" r="58" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
            <g style={{ transform: `rotate(${dialRotation}deg)`, transformOrigin: "100px 100px" }}>
              <line x1="100" y1="100" x2="100" y2="34" stroke="rgba(255,255,255,0.75)" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            <circle cx="100" cy="100" r="4.5" fill="#ffffff" />
            <circle cx="100" cy="100" r="10" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" />
          </svg>
          <p className="esi-tm-cockpit__dial-ver">{versionLabel}</p>
        </div>

        <div className="esi-tm-cockpit__intro">
          <p className="esi-studio__eyebrow">Design time machine</p>
          <h2 id="tm-cockpit-heading" className="esi-tm-cockpit__title">
            Travel back. Instantly.
          </h2>
          <p className="esi-tm-cockpit__lede">
            Every save is a moment on your Chronicle. Scrub the rail, restore any version, compare two states —
            the machine remembers so you can move forward.
          </p>
        </div>
      </div>

      {vaults.length > 1 ? (
        <div className="esi-tm-cockpit__vault-tabs" role="tablist" aria-label="Vault timelines">
          {vaults.map((vault) => (
            <button
              key={vault.project.id}
              type="button"
              role="tab"
              aria-selected={vault.project.id === selectedVaultId}
              className={`esi-tm-cockpit__vault-tab${vault.project.id === selectedVaultId ? " is-active" : ""}`}
              onClick={() => setSelectedVaultId(vault.project.id)}
            >
              {vault.project.title}
              <span>{vault.project.state_count}</span>
            </button>
          ))}
        </div>
      ) : activeVault ? (
        <p className="esi-tm-cockpit__vault-single">
          Chronicle · <strong>{activeVault.project.title}</strong>
        </p>
      ) : null}

      <TimeMachineScrubber states={states} index={selectedIndex} onIndexChange={setSelectedIndex} />

      {selectedState && activeVault ? (
        <article className="esi-tm-cockpit__moment">
          <div className="esi-tm-cockpit__moment-visual">
            {preview?.signed_url && preview.mime_type.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview.signed_url} alt="" className="esi-tm-cockpit__moment-img" />
            ) : preview?.signed_url && preview.mime_type === "application/pdf" ? (
              <iframe
                src={preview.signed_url}
                title={getStateTitle(selectedState)}
                className="esi-tm-cockpit__moment-pdf"
              />
            ) : (
              <div className="esi-tm-cockpit__moment-placeholder">
                <span>{versionLabel}</span>
                <p>{selectedState.original_filename ?? "State captured"}</p>
              </div>
            )}
          </div>

          <div className="esi-tm-cockpit__moment-copy">
            <div className="esi-tm-cockpit__moment-badges">
              <span className="esi-tm-cockpit__ver-badge">{versionLabel}</span>
              {selectedState.current ? <span className="esi-tm-cockpit__now-badge">Current</span> : null}
              {selectedState.lane_key ? (
                <span className="esi-tm-cockpit__lane-badge">{selectedState.lane_key}</span>
              ) : null}
            </div>
            <h3 className="esi-tm-cockpit__moment-title">{getStateTitle(selectedState)}</h3>
            <p className="esi-tm-cockpit__moment-meta">
              {formatRelativeTime(selectedState.created_at)}
              {selectedState.original_filename ? ` · ${selectedState.original_filename}` : ""}
            </p>
            <p className="esi-tm-cockpit__moment-beat">
              {selectedState.current
                ? "You are here — the live moment on your timeline."
                : "Scrub forward to return to now, or restore this moment in the vault."}
            </p>
            <div className="esi-tm-cockpit__moment-actions">
              <Link
                href={`/projects/${activeVault.project.id}#state-${selectedState.id}`}
                className="esi-workspace__cta esi-workspace__cta--primary"
              >
                Open in Chronicle
              </Link>
              {!selectedState.current ? (
                <Link
                  href={`/projects/${activeVault.project.id}#state-${selectedState.id}`}
                  className="esi-workspace__cta"
                >
                  Restore this moment
                </Link>
              ) : null}
              <Link href={`/projects/${activeVault.project.id}#chronicle`} className="esi-workspace__cta">
                Compare states
              </Link>
            </div>
          </div>
        </article>
      ) : null}

      <div className="esi-tm-cockpit__footer">
        <p>
          <span className="esi-tm-cockpit__footer-n">{states.length}</span> moments on this vault
        </p>
        <Link href={`/projects/${activeVault?.project.id ?? ""}#chronicle`} className="esi-tm-cockpit__footer-link">
          Full timeline →
        </Link>
      </div>
    </section>
  );
}

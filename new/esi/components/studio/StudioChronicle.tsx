"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { VaultTimelineRail } from "@/components/studio/VaultTimelineRail";
import { formatRelativeTime } from "@/lib/utils/format";
import { getInlinePreviewFile, getStateTitle } from "@/lib/utils/state-display";
import type { StudioVaultChronicle } from "@/lib/db/states";
import type { ProjectWithMeta } from "@/types/project";

const RECENT_COMMITS = 5;

type StudioChronicleProps = {
  projects: ProjectWithMeta[];
};

export function StudioChronicle({ projects }: StudioChronicleProps) {
  const [vaults, setVaults] = useState<StudioVaultChronicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/studio/chronicle", { credentials: "include", cache: "no-store" });
        if (!res.ok) {
          const json = (await res.json().catch(() => ({}))) as { error?: string };
          setError(json.error ?? "Could not load Chronicle");
          return;
        }
        const json = (await res.json()) as { vaults: StudioVaultChronicle[] };
        setVaults(json.vaults);
      } catch {
        setError("Could not load Chronicle");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  const emptyVaults = projects.filter((p) => p.state_count === 0);
  const committedCount = vaults.length || projects.filter((p) => p.state_count > 0).length;

  function timelineSteps(vault: StudioVaultChronicle) {
    if (vault.frames.length > 0) return vault.frames;
    return vault.states.map((s, i) => ({
      stateId: s.id,
      label: getStateTitle(s),
      previewUrl: getInlinePreviewFile(s)?.signed_url ?? null,
      previewKind: "image" as const,
      createdAt: s.created_at,
      index: i + 1,
      isLatest: s.current || i === vault.states.length - 1,
    }));
  }

  return (
    <section className="esi-studio-chronicle" aria-labelledby="studio-chronicle-heading">
      <div className="esi-studio-chronicle__head">
        <div>
          <p className="esi-studio__eyebrow">Time machine</p>
          <h3 id="studio-chronicle-heading" className="esi-studio__section-title">
            Chronicle
          </h3>
          <p className="esi-studio__section-sub">
            Every vault holds many sheets. Scrub the rail, open a state, compare, or restore in the full
            timeline.
          </p>
        </div>
        <Link href="/projects" className="esi-studio__cap-link">
          All vaults →
        </Link>
      </div>

      {loading ? (
        <p className="esi-studio-chronicle__status">Loading Chronicle…</p>
      ) : error ? (
        <p className="esi-studio-chronicle__status">{error}</p>
      ) : vaults.length === 0 ? (
        <div className="esi-studio-chronicle__empty">
          <p className="esi-studio-chronicle__empty-title">No commits yet</p>
          <p className="esi-studio-chronicle__empty-copy">
            Create a vault, Connect (dc) in Rhino, and bind a sheet. History appears here automatically.
            Use web upload only if the work never had OOO History.
          </p>
          {projects.length > 0 ? (
            <Link href={`/projects/${projects[0].id}?tab=chronicle`} className="esi-studio__cta">
              Open {projects[0].title}
            </Link>
          ) : (
            <Link href="/projects/new" className="esi-studio__cta">
              Link first vault
            </Link>
          )}
        </div>
      ) : (
        <div className="esi-studio-chronicle__vaults">
          {vaults.map((vault) => {
            const steps = timelineSteps(vault);
            const recent = [...steps].reverse().slice(0, RECENT_COMMITS);
            const current = steps[steps.length - 1];
            const stepCount = vault.frames.length || vault.project.event_count || vault.project.state_count;

            return (
              <article key={vault.project.id} className="esi-studio-chronicle__vault">
                <header className="esi-studio-chronicle__vault-head">
                  <div>
                    <h4 className="esi-studio-chronicle__vault-title">
                      <Link href={`/projects/${vault.project.id}?tab=chronicle`}>{vault.project.title}</Link>
                    </h4>
                    <p className="esi-studio-chronicle__vault-meta">
                      {stepCount} {stepCount === 1 ? "step" : "steps"}
                      {current ? (
                        <>
                          {" "}
                          · current: <span>{current.label}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <Link href={`/projects/${vault.project.id}?tab=chronicle`} className="esi-studio-chronicle__open">
                    Vault details →
                  </Link>
                </header>

                <VaultTimelineRail projectId={vault.project.id} states={vault.states} />

                <ol className="esi-studio-chronicle__commits">
                  {recent.map((step) => {
                    const previewUrl = step.previewUrl;
                    return (
                      <li key={step.stateId} id={`studio-state-${step.stateId}`}>
                        <Link
                          href={`/projects/${vault.project.id}#state-${step.stateId}`}
                          className="esi-studio-chronicle__commit"
                        >
                          <span className="esi-studio-chronicle__commit-spine" aria-hidden />
                          <div className="esi-studio-chronicle__commit-body">
                            <div className="esi-studio-chronicle__commit-top">
                              {step.isLatest ? (
                                <span className="esi-studio-chronicle__current">Current</span>
                              ) : null}
                              <time dateTime={step.createdAt}>
                                {formatRelativeTime(step.createdAt)}
                              </time>
                            </div>
                            <p className="esi-studio-chronicle__commit-title">{step.label}</p>
                          </div>
                          {previewUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={previewUrl} alt="" className="esi-studio-chronicle__commit-thumb" />
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </article>
            );
          })}
        </div>
      )}

      {emptyVaults.length > 0 && committedCount > 0 ? (
        <div className="esi-studio-chronicle__waiting">
          <p className="esi-studio-chronicle__waiting-title">Waiting for first History sync</p>
          <ul>
            {emptyVaults.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}?tab=chronicle`}>{p.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

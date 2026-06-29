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

  return (
    <section className="esi-studio-chronicle" aria-labelledby="studio-chronicle-heading">
      <div className="esi-studio-chronicle__head">
        <div>
          <p className="esi-studio__eyebrow">Time machine</p>
          <h3 id="studio-chronicle-heading" className="esi-studio__section-title">
            Chronicle
          </h3>
          <p className="esi-studio__section-sub">
            Every commit across your vaults — scrub the rail, open a state, compare, or restore in the full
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
            Link a vault and record your first state — desktop pairing or web upload — and it appears here on
            the timeline.
          </p>
          {projects.length > 0 ? (
            <Link href={`/projects/${projects[0].id}`} className="esi-studio__cta">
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
            const recent = [...vault.states].reverse().slice(0, RECENT_COMMITS);
            const current = vault.states.find((s) => s.current) ?? vault.states[vault.states.length - 1];

            return (
              <article key={vault.project.id} className="esi-studio-chronicle__vault">
                <header className="esi-studio-chronicle__vault-head">
                  <div>
                    <h4 className="esi-studio-chronicle__vault-title">
                      <Link href={`/projects/${vault.project.id}`}>{vault.project.title}</Link>
                    </h4>
                    <p className="esi-studio-chronicle__vault-meta">
                      {vault.project.state_count}{" "}
                      {vault.project.state_count === 1 ? "state" : "states"}
                      {current ? (
                        <>
                          {" "}
                          · current: <span>{getStateTitle(current)}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <Link href={`/projects/${vault.project.id}#chronicle`} className="esi-studio-chronicle__open">
                    Open timeline →
                  </Link>
                </header>

                <VaultTimelineRail projectId={vault.project.id} states={vault.states} />

                <ol className="esi-studio-chronicle__commits">
                  {recent.map((state) => {
                    const preview = getInlinePreviewFile(state);
                    return (
                      <li key={state.id} id={`studio-state-${state.id}`}>
                        <Link
                          href={`/projects/${vault.project.id}#state-${state.id}`}
                          className="esi-studio-chronicle__commit"
                        >
                          <span className="esi-studio-chronicle__commit-spine" aria-hidden />
                          <div className="esi-studio-chronicle__commit-body">
                            <div className="esi-studio-chronicle__commit-top">
                              {state.current ? (
                                <span className="esi-studio-chronicle__current">Current</span>
                              ) : null}
                              <time dateTime={state.created_at}>
                                {formatRelativeTime(state.created_at)}
                              </time>
                            </div>
                            <p className="esi-studio-chronicle__commit-title">{getStateTitle(state)}</p>
                            {state.original_filename ? (
                              <p className="esi-studio-chronicle__commit-file">{state.original_filename}</p>
                            ) : null}
                          </div>
                          {preview?.signed_url && preview.mime_type.startsWith("image/") ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={preview.signed_url}
                              alt=""
                              className="esi-studio-chronicle__commit-thumb"
                            />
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
          <p className="esi-studio-chronicle__waiting-title">Vaults waiting for first commit</p>
          <ul>
            {emptyVaults.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`}>{p.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

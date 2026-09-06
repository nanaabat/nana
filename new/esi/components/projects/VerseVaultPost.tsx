"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { PaidPlanMark } from "./PaidPlanMark";
import { VaultEngagementRail } from "./VaultEngagementRail";
import { VaultFaceMedia } from "./VaultFaceMedia";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import type { PlanSlug } from "@/types/user";

export type VerseCollaborator = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
};

export type VerseVaultHit = {
  id: string;
  title: string;
  slug: string;
  cover_preview_url?: string | null;
  cover_media_kind?: "image" | "video" | null;
  owner_handle: string;
  owner_display_name?: string | null;
  owner_plan?: PlanSlug | string | null;
  star_count?: number;
  fork_count?: number;
  trace_count?: number;
  share_count?: number;
  starred_by_me?: boolean;
  collaborators?: VerseCollaborator[];
};

type Props = {
  vault: VerseVaultHit;
};

/**
 * Ladder-style Verse post: people row + still only (no words on the media) + engagement rail.
 */
export function VerseVaultPost({ vault }: Props) {
  const router = useRouter();
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceBody, setTraceBody] = useState("");
  const [traceBusy, setTraceBusy] = useState(false);
  const [traceMsg, setTraceMsg] = useState<string | null>(null);
  const [traceCount, setTraceCount] = useState(Number(vault.trace_count || 0));

  const handle = String(vault.owner_handle || "").replace(/^@/, "");
  const display = String(vault.owner_display_name || handle || "Vault").trim() || "Vault";
  const href = publicVaultDetailsHref({
    handle,
    vaultId: vault.id,
    slug: vault.slug,
    visibility: "public",
  });
  const collabs = vault.collaborators ?? [];

  const submitTrace = useCallback(async () => {
    const body = traceBody.trim();
    if (!body || traceBusy) return;
    setTraceBusy(true);
    setTraceMsg(null);
    try {
      const res = await fetch(`/api/projects/${vault.id}/trace`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (res.status === 401) {
        setTraceMsg("Sign in to leave a Trace.");
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setTraceMsg(data.error || "Could not post Trace");
        return;
      }
      setTraceBody("");
      setTraceOpen(false);
      setTraceCount((n) => n + 1);
      setTraceMsg(null);
    } catch {
      setTraceMsg("Could not post Trace");
    } finally {
      setTraceBusy(false);
    }
  }, [traceBody, traceBusy, vault.id]);

  return (
    <article className="esi-verse-post">
      <header className="esi-verse-post__people">
        <Link href={handle ? `/u/${encodeURIComponent(handle)}` : href} className="esi-verse-post__author">
          <span className="esi-verse-post__av" aria-hidden>
            {(display[0] || "?").toUpperCase()}
          </span>
          <span className="esi-verse-post__who">
            <span className="esi-verse-post__name">
              {display}
              <PaidPlanMark plan={vault.owner_plan} className="esi-verse-post__mark" />
            </span>
            {handle ? <span className="esi-verse-post__handle">@{handle}</span> : null}
          </span>
        </Link>
        {collabs.length > 0 ? (
          <ul className="esi-verse-post__collabs" aria-label="Vault collaborators">
            {collabs.map((c) => (
              <li key={c.userId}>
                <Link
                  href={`/u/${encodeURIComponent(c.handle)}`}
                  className="esi-verse-post__collab"
                  title={c.displayName || c.handle}
                >
                  <span aria-hidden>{(c.displayName || c.handle || "?").slice(0, 1).toUpperCase()}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </header>

      <Link href={href} className="esi-verse-post__face" aria-label={`Open vault ${vault.title}`}>
        {vault.cover_preview_url ? (
          <VaultFaceMedia
            src={vault.cover_preview_url}
            kind={vault.cover_media_kind}
            className="esi-verse-post__media"
            videoClassName="esi-verse-post__media esi-verse-post__video"
          />
        ) : (
          <span className="esi-verse-post__empty" />
        )}
      </Link>

      <VaultEngagementRail
        projectId={vault.id}
        loved={Boolean(vault.starred_by_me)}
        loves={Number(vault.star_count || 0)}
        traces={traceCount}
        forks={Number(vault.fork_count || 0)}
        shares={Number(vault.share_count || 0)}
        shareUrl={href}
        onTrace={() => setTraceOpen((o) => !o)}
        onFork={() => router.push(`/projects/${vault.id}?fork=1`)}
      />

      {traceOpen ? (
        <div className="esi-verse-post__trace">
          <label className="esi-verse-post__trace-label">
            <span className="sr-only">Trace on this vault</span>
            <textarea
              value={traceBody}
              onChange={(e) => setTraceBody(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Trace on this moment…"
              className="esi-verse-post__trace-input"
            />
          </label>
          <div className="esi-verse-post__trace-actions">
            <button
              type="button"
              className="esi-verse-post__trace-cancel"
              onClick={() => setTraceOpen(false)}
              disabled={traceBusy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="esi-verse-post__trace-send"
              onClick={() => void submitTrace()}
              disabled={traceBusy || !traceBody.trim()}
            >
              {traceBusy ? "…" : "Post Trace"}
            </button>
          </div>
          {traceMsg ? <p className="esi-verse-post__trace-msg">{traceMsg}</p> : null}
        </div>
      ) : null}
    </article>
  );
}

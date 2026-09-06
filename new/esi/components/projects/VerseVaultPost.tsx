"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PaidPlanMark } from "./PaidPlanMark";
import { VaultEngagementRail } from "./VaultEngagementRail";
import { VaultFaceMedia } from "./VaultFaceMedia";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import type { PlanSlug } from "@/types/user";
import type { VerseMediaKind } from "@/lib/vaultverse/verse-feed";

export type VerseCollaborator = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
};

export type VerseFeedCard = {
  id: string;
  projectId: string;
  title: string;
  slug: string;
  owner_handle: string;
  owner_display_name?: string | null;
  owner_avatar_url?: string | null;
  owner_plan?: PlanSlug | string | null;
  mediaKind: VerseMediaKind;
  mediaUrl: string;
  mediaMediaKind: "image" | "video";
  recordId: string | null;
  stateId: string | null;
  createdAt: string;
  label: string;
  star_count?: number;
  fork_count?: number;
  trace_count?: number;
  share_count?: number;
  starred_by_me?: boolean;
  collaborators?: VerseCollaborator[];
};

/** @deprecated Prefer VerseFeedCard; kept for Vaultverse pill typing. */
export type VerseVaultHit = {
  id: string;
  title: string;
  slug: string;
  cover_preview_url?: string | null;
  cover_media_kind?: "image" | "video" | null;
  owner_handle: string;
  owner_display_name?: string | null;
  owner_avatar_url?: string | null;
  owner_plan?: PlanSlug | string | null;
  star_count?: number;
  fork_count?: number;
  trace_count?: number;
  share_count?: number;
  starred_by_me?: boolean;
  collaborators?: VerseCollaborator[];
};

type Props = {
  post: VerseFeedCard;
};

type TraceRow = {
  id: string;
  body: string;
  createdAt: string;
  handle?: string | null;
  displayName?: string | null;
};

/**
 * Ladder-style Verse post: avatar + name + paid tick + trip media + engagement.
 * No caption words on the media.
 */
export function VerseVaultPost({ post }: Props) {
  const router = useRouter();
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceBody, setTraceBody] = useState("");
  const [traceBusy, setTraceBusy] = useState(false);
  const [traceMsg, setTraceMsg] = useState<string | null>(null);
  const [traceCount, setTraceCount] = useState(Number(post.trace_count || 0));
  const [traces, setTraces] = useState<TraceRow[]>([]);
  const [tracesLoaded, setTracesLoaded] = useState(false);

  const handle = String(post.owner_handle || "").replace(/^@/, "");
  const display = String(post.owner_display_name || handle || "Vault").trim() || "Vault";
  const vaultHref = publicVaultDetailsHref({
    handle,
    vaultId: post.projectId,
    slug: post.slug,
    visibility: "public",
  });
  const stateTip = post.stateId || post.recordId;
  const mediaHref = stateTip
    ? `${vaultHref}${vaultHref.includes("?") ? "&" : "?"}state=${encodeURIComponent(stateTip)}`
    : vaultHref;
  const collabs = post.collaborators ?? [];
  const avatar = String(post.owner_avatar_url || "").trim() || null;

  const loadTraces = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${post.projectId}/trace`, {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { traces?: TraceRow[] };
      setTraces(data.traces ?? []);
      setTracesLoaded(true);
    } catch {
      /* ignore */
    }
  }, [post.projectId]);

  useEffect(() => {
    if (!traceOpen || tracesLoaded) return;
    void loadTraces();
  }, [traceOpen, tracesLoaded, loadTraces]);

  const submitTrace = useCallback(async () => {
    const body = traceBody.trim();
    if (!body || traceBusy) return;
    setTraceBusy(true);
    setTraceMsg(null);
    try {
      const res = await fetch(`/api/projects/${post.projectId}/trace`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          body,
          overlay: {
            kind: post.mediaKind,
            record_id: post.recordId,
            state_id: post.stateId,
            label: post.label,
          },
        }),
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
      const data = (await res.json().catch(() => ({}))) as { trace?: TraceRow };
      setTraceBody("");
      setTraceCount((n) => n + 1);
      if (data.trace) {
        setTraces((prev) => [
          {
            id: data.trace!.id,
            body: data.trace!.body,
            createdAt: data.trace!.createdAt,
            handle: data.trace!.handle ?? null,
            displayName: data.trace!.displayName ?? null,
          },
          ...prev,
        ]);
      } else {
        void loadTraces();
      }
      setTraceMsg(null);
    } catch {
      setTraceMsg("Could not post Trace");
    } finally {
      setTraceBusy(false);
    }
  }, [traceBody, traceBusy, post, loadTraces]);

  return (
    <article className="esi-verse-post" data-media-kind={post.mediaKind}>
      <header className="esi-verse-post__people">
        <Link
          href={handle ? `/u/${encodeURIComponent(handle)}` : vaultHref}
          className="esi-verse-post__author"
        >
          <span className="esi-verse-post__av" aria-hidden>
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" />
            ) : (
              (display[0] || "?").toUpperCase()
            )}
          </span>
          <span className="esi-verse-post__who">
            <span className="esi-verse-post__name">
              {display}
              <PaidPlanMark plan={post.owner_plan} className="esi-verse-post__mark" />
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

      <Link
        href={mediaHref}
        className="esi-verse-post__face"
        aria-label={`Open ${post.mediaKind === "seal" ? "Seal" : post.mediaKind === "moment" ? "Moment" : "vault"} in ${post.title}`}
      >
        <VaultFaceMedia
          src={post.mediaUrl}
          kind={post.mediaMediaKind}
          className="esi-verse-post__media"
          videoClassName="esi-verse-post__media esi-verse-post__video"
        />
      </Link>

      <VaultEngagementRail
        projectId={post.projectId}
        loved={Boolean(post.starred_by_me)}
        loves={Number(post.star_count || 0)}
        traces={traceCount}
        forks={Number(post.fork_count || 0)}
        shares={Number(post.share_count || 0)}
        shareUrl={mediaHref}
        onTrace={() => setTraceOpen((o) => !o)}
        onFork={() => router.push(`/projects/${post.projectId}?fork=1`)}
      />

      {traceOpen ? (
        <div className="esi-verse-post__trace">
          <label className="esi-verse-post__trace-label">
            <span className="sr-only">Trace on this {post.mediaKind}</span>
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
          {traces.length > 0 ? (
            <ul className="esi-verse-post__trace-list" aria-label="Recent traces">
              {traces.slice(0, 6).map((t) => (
                <li key={t.id} className="esi-verse-post__trace-item">
                  <strong>{t.displayName || t.handle || "Someone"}</strong>
                  <span>{t.body}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

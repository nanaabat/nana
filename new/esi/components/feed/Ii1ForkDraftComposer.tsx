"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Ii1FrameMedia } from "@/components/feed/Ii1FrameMedia";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { parseIi1ForkParentHandle } from "@/lib/ii1/fork-copy";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";
import { II1_ASPECT_RATIO, normalizeIi1Aspect, type Ii1Aspect } from "@/lib/morpho/post-formats";
import type { ProfileMoment } from "@/types/profile";

type ForkParentPreview = {
  id: string;
  handle?: string;
  displayName?: string;
  caption?: string;
};

type DraftLoad = {
  moment: ProfileMoment;
  forkParent: ForkParentPreview | null;
};

export function Ii1ForkDraftComposer({
  draftId,
  viewerUserId,
}: {
  draftId: string;
  viewerUserId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<DraftLoad | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "post" | null>(null);
  const [posted, setPosted] = useState(false);

  const loadDraft = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(draftId)}`, {
        credentials: "include",
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        throw new Error(apiErrorMessage(data, "Could not load fork draft"));
      }
      const moment = data.moment as ProfileMoment | undefined;
      if (!moment?.id || moment.userId !== viewerUserId) {
        throw new Error("Fork draft not found");
      }
      if (!moment.forkParentMomentId) {
        throw new Error("This post is not a fork draft");
      }
      const forkParent = (data.forkParent as ForkParentPreview | null | undefined) ?? null;
      setDraft({ moment, forkParent });
      setCaption(moment.caption ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load fork draft");
      setDraft(null);
    } finally {
      setLoading(false);
    }
  }, [draftId, viewerUserId]);

  useEffect(() => {
    void loadDraft();
  }, [loadDraft]);

  async function saveDraft() {
    if (!draft || busy) return;
    setBusy("save");
    setError(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(draftId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption: caption.trim() }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        throw new Error(apiErrorMessage(data, "Could not save draft"));
      }
      const moment = data.moment as ProfileMoment;
      setDraft((prev) => (prev ? { ...prev, moment } : prev));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save draft");
    } finally {
      setBusy(null);
    }
  }

  async function publishDraft() {
    if (!draft || busy) return;
    setBusy("post");
    setError(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(draftId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caption: caption.trim(),
          visibility: "public",
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) {
        throw new Error(apiErrorMessage(data, "Could not post"));
      }
      setPosted(true);
      window.setTimeout(() => {
        router.push(`/explore/profile?tab=forks`);
        router.refresh();
      }, 500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not post");
      setBusy(null);
    }
  }

  function leaveComposer() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/explore/profile?tab=drafts");
  }

  if (loading) {
    return (
      <div className="ii1-create ii1-create--fork-draft">
        <p className="ii1-create__status">Loading fork draft…</p>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="ii1-create ii1-create--fork-draft">
        <p className="ii1-create__error">{error ?? "Fork draft not found."}</p>
        <Link href="/explore/profile?tab=drafts" className="ii1-create__fork-link">
          Back to drafts
        </Link>
      </div>
    );
  }

  const { moment, forkParent } = draft;
  const aspect = normalizeIi1Aspect(moment.aspect) as Ii1Aspect;
  const mediaUrl = resolveMomentMediaRef(moment.mediaUrl) ?? "";
  const mediaKind = moment.mediaKind === "video" ? "video" : "photo";
  const parentHandle =
    forkParent?.handle ?? parseIi1ForkParentHandle(moment.caption) ?? undefined;

  return (
    <section className="ii1-create ii1-create--caption ii1-create--fork-draft" aria-label="Fork draft">
      <header className="ii1-create__head">
        <div className="ii1-create__bar" role="toolbar" aria-label="Fork draft">
          <button type="button" className="ii1-create__bar-side" onClick={leaveComposer}>
            Cancel
          </button>
          <h1 className="ii1-create__title">Fork draft</h1>
          <button
            type="button"
            className="ii1-create__bar-next"
            onClick={() => void publishDraft()}
            disabled={posted || busy !== null}
          >
            {posted ? "Done" : busy === "post" ? "…" : "Post"}
          </button>
        </div>
        <h1 className="ii1-create__title ii1-create__title--desk">Fork draft</h1>
        <p className="ii1-create__lede">
          Edit your redo before it goes to the feed. Save keeps it in Drafts.
        </p>
      </header>

      <div className="ii1-create__composer">
        <div className="ii1-create__board" aria-label="Fork preview">
          <div
            className="ii1-create__stage-card"
            style={{ aspectRatio: II1_ASPECT_RATIO[aspect] }}
          >
            {mediaUrl ? (
              <Ii1FrameMedia
                url={mediaUrl}
                mediaKind={mediaKind === "video" ? "video" : "photo"}
                alt="Fork preview"
                className="ii1-create__focal-media"
              />
            ) : (
              <div className="ii1-create__focal ii1-create__focal--empty">
                <span className="ii1-create__focal-copy">No media on this fork</span>
              </div>
            )}
          </div>
        </div>

        <div className="ii1-create__side">
          <div className="ii1-create__fork-attribution" aria-label="Forked post">
            <span className="ii1-create__fork-label">Forked post</span>
            {parentHandle ? (
              <p className="ii1-create__fork-from">
                from{" "}
                <Link href={`/u/${encodeURIComponent(parentHandle)}`}>@{parentHandle}</Link>
                {forkParent?.id ? (
                  <>
                    {" · "}
                    <Link href={`/m/${encodeURIComponent(forkParent.id)}`}>View original</Link>
                  </>
                ) : null}
              </p>
            ) : forkParent?.id ? (
              <p className="ii1-create__fork-from">
                <Link href={`/m/${encodeURIComponent(forkParent.id)}`}>View original</Link>
              </p>
            ) : (
              <p className="ii1-create__fork-from">Based on another post</p>
            )}
          </div>

          <label className="ii1-create__caption-label" htmlFor="ii1-fork-caption">
            Caption
          </label>
          <textarea
            id="ii1-fork-caption"
            className="ii1-create__caption-input"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={4}
            maxLength={500}
            placeholder="Add a note to your fork"
            disabled={posted || busy !== null}
          />

          {error ? <p className="ii1-create__error">{error}</p> : null}

          <div className="ii1-create__fork-actions">
            <button
              type="button"
              className="ii1-create__fork-save"
              onClick={() => void saveDraft()}
              disabled={posted || busy !== null}
            >
              {busy === "save" ? "Saving…" : "Save draft"}
            </button>
            <button
              type="button"
              className="ii1-create__publish"
              onClick={() => void publishDraft()}
              disabled={posted || busy !== null}
            >
              {busy === "post" ? "Posting…" : "Post to feed"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

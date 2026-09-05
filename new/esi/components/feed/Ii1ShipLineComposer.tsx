"use client";

import { useEffect, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import {
  II1_LINE_ADDON_CONTEXT,
  II1_LINE_ADDON_PLACEHOLDER,
  II1_LINE_ADDON_VERB,
  II1_LINE_COMPOSE_LABEL,
  II1_LINE_COMPOSE_PLACEHOLDER,
  II1_LINE_FORK_CONTEXT,
  II1_LINE_FORK_PLACEHOLDER,
  II1_LINE_FORK_VERB,
  II1_LINE_MAX_CHARS,
  II1_LINE_REPLY_PLACEHOLDER,
  II1_LINE_REPLY_VERB,
  II1_LINE_SEAL_CONTEXT,
  II1_LINE_VERB_ING,
  type Ii1LineExpiryMode,
  type Ii1LineVisibility,
} from "@/lib/ii1/shipped-lines";
import {
  formatLineAboutBody,
  formatLineForkRefBody,
  parseLineWorkRef,
  type LineWorkRef,
} from "@/lib/ii1/line-work-ref";
import {
  II1_LINE_ATTACH_MAX_ITEMS,
  joinLineBodyMedia,
  lineAttachHint,
  splitLineBodyMedia,
  type Ii1LineAttachItem,
} from "@/lib/ii1/line-attach-media";
import { Ii1LineAttachSheet } from "@/components/feed/Ii1LineAttachSheet";
import { Ii1LineWorkEmbed } from "@/components/feed/Ii1LineWorkEmbed";
import { Ii1LineQuotedEmbed } from "@/components/feed/Ii1LineQuotedEmbed";
import { LineWaterDropIcon } from "@/components/feed/LineWaterDropIcon";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";

type Props = {
  /** Prefill from Chronicle / vault "Drop a Line about this". */
  seedBody?: string;
  onShipped?: () => void;
  /** Compact compose box (default). Sheet kept for deep-link focus. */
  variant?: "inline" | "sheet";
  open?: boolean;
  onClose?: () => void;
  placeholder?: string;
  /** When set, posts a seal on this Line (inherits root visibility/expiry). */
  replyToLineId?: string | null;
  /** Author-only Add on: same chain link as reply, sent as addOnToLineId. */
  authorAddon?: boolean;
  /** Fork branches to your ladder with vault/Chronicle attached (new root Line). */
  forkFromLineId?: string | null;
  forkFromHandle?: string | null;
  /** Source Line for fork / quote preview (no raw path in the textarea). */
  sourceLine?: Ii1ShippedLine | null;
  /** Quote repost with commentary above the quoted Line. */
  quoteToLineId?: string | null;
  viewerHandle?: string | null;
  /** Yours / dock Drop: teardrop chrome around the compose field. */
  teardrop?: boolean;
};

function stripWorkRefFromText(raw: string): { text: string; work: LineWorkRef | null } {
  const work = parseLineWorkRef(raw);
  if (!work) return { text: raw, work: null };
  return { text: work.caption, work };
}

export function Ii1ShipLineComposer({
  seedBody,
  onShipped,
  variant = "inline",
  open = true,
  onClose,
  placeholder,
  replyToLineId = null,
  authorAddon = false,
  forkFromLineId = null,
  forkFromHandle = null,
  sourceLine = null,
  quoteToLineId = null,
  viewerHandle = null,
  teardrop = false,
}: Props) {
  const isReply = Boolean(replyToLineId);
  const isAuthorAddon = Boolean(authorAddon && replyToLineId);
  const isFork = Boolean(forkFromLineId);
  const isQuote = Boolean(quoteToLineId);
  const [body, setBody] = useState("");
  const [workRef, setWorkRef] = useState<LineWorkRef | null>(null);
  const [media, setMedia] = useState<Ii1LineAttachItem[]>([]);
  const [expiryMode, setExpiryMode] = useState<Ii1LineExpiryMode>("24h");
  const [visibility, setVisibility] = useState<Ii1LineVisibility>("public");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);

  const resolvedPlaceholder =
    placeholder ??
    (isAuthorAddon
      ? II1_LINE_ADDON_PLACEHOLDER
      : isReply
        ? II1_LINE_REPLY_PLACEHOLDER
        : isFork
          ? II1_LINE_FORK_PLACEHOLDER
          : II1_LINE_COMPOSE_PLACEHOLDER);

  const useBubble = teardrop && !isReply && !isFork && !isQuote;

  useEffect(() => {
    if (variant === "sheet" && !open) return;
    if (seedBody?.trim()) {
      const split = splitLineBodyMedia(seedBody);
      const stripped = stripWorkRefFromText(split.text);
      setBody(stripped.text.slice(0, II1_LINE_MAX_CHARS));
      setWorkRef(stripped.work);
      setMedia(split.media);
    }
  }, [open, seedBody, variant]);

  useEffect(() => {
    if (!isFork || !forkFromLineId || seedBody?.trim()) return;
    // Keep the fork path out of the textarea; ship joins it silently.
    setBody("");
    setWorkRef({
      kind: "line_fork",
      path: `/explore/line/l/${forkFromLineId}`,
      id: forkFromLineId,
      caption: "",
    });
  }, [isFork, forkFromLineId, seedBody]);

  useEffect(() => {
    if (variant === "sheet" && !open) {
      setMedia((prev) => {
        for (const m of prev) {
          if (m.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(m.previewUrl);
        }
        return [];
      });
      setBody("");
      setWorkRef(null);
      setError(null);
    }
  }, [open, variant]);

  if (variant === "sheet" && !open) return null;

  function buildShipText(): string {
    const text = body.trim();
    if (isFork && forkFromLineId) {
      return formatLineForkRefBody({ text, lineId: forkFromLineId });
    }
    if (workRef?.path) {
      return formatLineAboutBody({ text, workPath: workRef.path });
    }
    return text;
  }

  const shipBody = joinLineBodyMedia(buildShipText(), media);
  const canDrop = Boolean(shipBody.trim()) && !busy;

  function removeMedia(index: number) {
    setMedia((prev) => {
      const next = [...prev];
      const [gone] = next.splice(index, 1);
      if (gone?.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(gone.previewUrl);
      return next;
    });
  }

  async function dropLine() {
    setBusy(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { body: shipBody };
      if (isAuthorAddon && replyToLineId) {
        payload.addOnToLineId = replyToLineId;
      } else if (isReply && replyToLineId) {
        payload.replyToLineId = replyToLineId;
      } else if (isFork && forkFromLineId) {
        payload.forkFromLineId = forkFromLineId;
        payload.expiryMode = expiryMode;
        payload.visibility = visibility;
      } else if (isQuote && quoteToLineId) {
        payload.quoteToLineId = quoteToLineId;
        payload.expiryMode = expiryMode;
        payload.visibility = visibility;
      } else {
        payload.expiryMode = expiryMode;
        payload.visibility = visibility;
      }
      const res = await fetch("/api/ii1/lines", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not drop Line"));
      setBody("");
      setWorkRef(null);
      setMedia((prev) => {
        for (const m of prev) {
          if (m.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(m.previewUrl);
        }
        return [];
      });
      setExpiryMode("24h");
      setVisibility("public");
      onShipped?.();
      onClose?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not drop Line");
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <div
      className={`ii1-line-compose${isReply ? " is-reply" : ""}${isFork ? " is-fork" : ""}${isQuote ? " is-quote" : ""}${
        useBubble ? " ii1-line-compose--teardrop" : ""
      }`}
    >
      {isReply ? (
        <p className="ii1-line-compose__context" role="status">
          {isAuthorAddon ? II1_LINE_ADDON_CONTEXT : II1_LINE_SEAL_CONTEXT}
        </p>
      ) : null}
      {isFork ? (
        <p className="ii1-line-compose__context" role="status">
          {II1_LINE_FORK_CONTEXT}
          {forkFromHandle ? (
            <>
              {" "}
              from <strong>@{forkFromHandle.replace(/^@/, "")}</strong>
            </>
          ) : null}
        </p>
      ) : null}
      {isQuote ? (
        <p className="ii1-line-compose__context" role="status">
          Quote repost with your take on top
        </p>
      ) : null}
      {isFork || isQuote ? (
        <div className="ii1-line-compose__source">
          <span className="ii1-line-compose__fork-tag">{isFork ? II1_LINE_FORK_VERB : "Quote"}</span>
          {sourceLine ? (
            <Ii1LineQuotedEmbed line={sourceLine} />
          ) : forkFromHandle ? (
            <p className="ii1-line-compose__source-fallback">
              Line from @{forkFromHandle.replace(/^@/, "")}
            </p>
          ) : null}
        </div>
      ) : null}
      {media.length > 0 ? (
        <ul
          className={`ii1-line-compose__media${useBubble ? " ii1-line-compose__media--bubbles" : ""}`}
          aria-label="Attached media"
        >
          {media.map((item, i) => {
            const src = item.previewUrl || item.url;
            return (
              <li key={`${item.url}-${i}`} className="ii1-line-compose__media-item">
                {item.kind === "video" ? (
                  <video src={src} muted playsInline preload="metadata" aria-label="Video preview" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" />
                )}
                <button
                  type="button"
                  className="ii1-line-compose__media-remove"
                  aria-label="Remove attachment"
                  onClick={() => removeMedia(i)}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <label className="ii1-line-compose__field">
        <span className="sr-only">Line text</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, II1_LINE_MAX_CHARS))}
          maxLength={II1_LINE_MAX_CHARS}
          rows={variant === "inline" ? (isReply ? 2 : useBubble ? 4 : 3) : 4}
          placeholder={resolvedPlaceholder}
          aria-label="Line text"
          autoFocus={variant === "sheet" || isReply || isFork}
        />
      </label>
      {workRef && !isFork ? (
        <div className="ii1-line-compose__work-embed">
          <Ii1LineWorkEmbed work={{ ...workRef, caption: workRef.caption || body }} />
        </div>
      ) : null}
      <div className="ii1-line-compose__bar">
        {!isReply && !isQuote ? (
          <div className="ii1-line-compose__chips" role="group" aria-label="Line options">
            <button
              type="button"
              className="ii1-line-compose__chip"
              disabled={media.length >= II1_LINE_ATTACH_MAX_ITEMS}
              title={lineAttachHint(II1_LINE_ATTACH_MAX_ITEMS - media.length)}
              onClick={() => setAttachOpen(true)}
            >
              Attach{media.length > 0 ? ` (${media.length})` : ""}
            </button>
            <button
              type="button"
              className={`ii1-line-compose__chip${expiryMode === "24h" ? " is-on" : ""}`}
              aria-pressed={expiryMode === "24h"}
              onClick={() => setExpiryMode("24h")}
            >
              24h
            </button>
            <button
              type="button"
              className={`ii1-line-compose__chip${expiryMode === "until_archived" ? " is-on" : ""}`}
              aria-pressed={expiryMode === "until_archived"}
              onClick={() => setExpiryMode("until_archived")}
            >
              Keep
            </button>
            <button
              type="button"
              className={`ii1-line-compose__chip${visibility === "public" ? " is-on" : ""}`}
              aria-pressed={visibility === "public"}
              onClick={() => setVisibility("public")}
            >
              Everyone
            </button>
            <button
              type="button"
              className={`ii1-line-compose__chip${visibility === "followers" ? " is-on" : ""}`}
              aria-pressed={visibility === "followers"}
              onClick={() => setVisibility("followers")}
            >
              Followers
            </button>
          </div>
        ) : null}
        <div className="ii1-line-compose__actions">
          <span className="ii1-line-compose__count">
            {body.length}/{II1_LINE_MAX_CHARS}
          </span>
          <button
            type="button"
            className={`ii1-line-compose__submit${
              !isReply && !isFork && !isQuote ? " ii1-line-compose__submit--drop" : ""
            }`}
            disabled={!canDrop}
            aria-label={
              busy
                ? `${II1_LINE_VERB_ING}`
                : isAuthorAddon
                  ? II1_LINE_ADDON_VERB
                  : isReply
                    ? II1_LINE_REPLY_VERB
                    : isFork
                      ? II1_LINE_FORK_VERB
                      : isQuote
                        ? "Quote"
                        : II1_LINE_COMPOSE_LABEL
            }
            title={
              isAuthorAddon
                ? II1_LINE_ADDON_VERB
                : isReply
                  ? II1_LINE_REPLY_VERB
                  : isFork
                    ? II1_LINE_FORK_VERB
                    : isQuote
                      ? "Quote"
                      : II1_LINE_COMPOSE_LABEL
            }
            onClick={() => void dropLine()}
          >
            {busy ? (
              `${II1_LINE_VERB_ING}…`
            ) : isAuthorAddon ? (
              II1_LINE_ADDON_VERB
            ) : isReply ? (
              II1_LINE_REPLY_VERB
            ) : isFork ? (
              II1_LINE_FORK_VERB
            ) : isQuote ? (
              "Quote"
            ) : (
              <LineWaterDropIcon />
            )}
          </button>
        </div>
      </div>
      {error ? (
        <p className="ii1-line-compose__error" role="alert">
          {error}
        </p>
      ) : null}
      <Ii1LineAttachSheet
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        viewerHandle={viewerHandle}
        remainingSlots={II1_LINE_ATTACH_MAX_ITEMS - media.length}
        currentMedia={media}
        onPick={({ body: picked, media: pickedMedia }) => {
          if (pickedMedia?.length) {
            setMedia((prev) => [...prev, ...pickedMedia].slice(0, II1_LINE_ATTACH_MAX_ITEMS));
          } else if (picked?.trim()) {
            const split = splitLineBodyMedia(picked);
            if (split.media.length) {
              setMedia((prev) => [...prev, ...split.media].slice(0, II1_LINE_ATTACH_MAX_ITEMS));
              if (split.text.trim()) {
                const stripped = stripWorkRefFromText(split.text);
                if (stripped.work) setWorkRef(stripped.work);
                setBody((prev) => {
                  const add = stripped.text.trim();
                  if (!add) return prev;
                  const merged = prev.trim() ? `${prev.trim()}\n${add}` : add;
                  return merged.slice(0, II1_LINE_MAX_CHARS);
                });
              }
            } else {
              const stripped = stripWorkRefFromText(picked);
              if (stripped.work) setWorkRef(stripped.work);
              setBody((prev) => {
                const add = stripped.text.trim() || (stripped.work ? "" : picked.trim());
                if (!add && stripped.work) return prev;
                const merged = prev.trim() ? `${prev.trim()}\n${add}` : add;
                return merged.slice(0, II1_LINE_MAX_CHARS);
              });
            }
          }
          setAttachOpen(false);
        }}
      />
    </div>
  );

  if (variant === "inline") {
    return form;
  }

  return (
    <div
      className={`ii1-ship-line${useBubble ? " ii1-ship-line--teardrop ii1-ship-line--bubble" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={II1_LINE_COMPOSE_LABEL}
    >
      <button
        type="button"
        className="ii1-ship-line__backdrop"
        aria-label="Close"
        onClick={onClose}
      />
      <div className={`ii1-ship-line__panel${useBubble ? " ii1-ship-line__panel--bubble" : ""}`}>
        {useBubble ? (
          <button type="button" className="ii1-ship-line__bubble-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        ) : (
          <header className="ii1-ship-line__head">
            <h2>{II1_LINE_COMPOSE_LABEL}</h2>
            <button type="button" className="ii1-ship-line__close" onClick={onClose}>
              Close
            </button>
          </header>
        )}
        {form}
      </div>
    </div>
  );
}

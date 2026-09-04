"use client";

import { useEffect, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import {
  II1_LINE_COMPOSE_LABEL,
  II1_LINE_COMPOSE_PLACEHOLDER,
  II1_LINE_FORK_CONTEXT,
  II1_LINE_FORK_PLACEHOLDER,
  II1_LINE_FORK_VERB,
  II1_LINE_MAX_CHARS,
  II1_LINE_REPLY_PLACEHOLDER,
  II1_LINE_REPLY_VERB,
  II1_LINE_SEAL_CONTEXT,
  II1_LINE_VERB,
  II1_LINE_VERB_ING,
  type Ii1LineExpiryMode,
  type Ii1LineVisibility,
} from "@/lib/ii1/shipped-lines";
import { formatLineForkRefBody, parseLineWorkRef, workRefLabel } from "@/lib/ii1/line-work-ref";
import { Ii1LineAttachSheet } from "@/components/feed/Ii1LineAttachSheet";
import { LineWaterDropIcon } from "@/components/feed/LineWaterDropIcon";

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
  /** Fork branches to your ladder with vault/Chronicle attached (new root Line). */
  forkFromLineId?: string | null;
  forkFromHandle?: string | null;
  /** Quote repost with commentary above the quoted Line. */
  quoteToLineId?: string | null;
  viewerHandle?: string | null;
  /** Yours: teardrop chrome around the compose field. */
  teardrop?: boolean;
};

export function Ii1ShipLineComposer({
  seedBody,
  onShipped,
  variant = "inline",
  open = true,
  onClose,
  placeholder,
  replyToLineId = null,
  forkFromLineId = null,
  forkFromHandle = null,
  quoteToLineId = null,
  viewerHandle = null,
  teardrop = false,
}: Props) {
  const isReply = Boolean(replyToLineId);
  const isFork = Boolean(forkFromLineId);
  const isQuote = Boolean(quoteToLineId);
  const [body, setBody] = useState("");
  const [expiryMode, setExpiryMode] = useState<Ii1LineExpiryMode>("24h");
  const [visibility, setVisibility] = useState<Ii1LineVisibility>("public");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);

  const resolvedPlaceholder =
    placeholder ??
    (isReply
      ? II1_LINE_REPLY_PLACEHOLDER
      : isFork
        ? II1_LINE_FORK_PLACEHOLDER
        : II1_LINE_COMPOSE_PLACEHOLDER);

  useEffect(() => {
    if (variant === "sheet" && !open) return;
    if (seedBody?.trim()) {
      setBody(seedBody.slice(0, II1_LINE_MAX_CHARS));
    }
  }, [open, seedBody, variant]);

  useEffect(() => {
    if (!isFork || !forkFromLineId || seedBody?.trim()) return;
    setBody(
      formatLineForkRefBody({
        text: forkFromHandle ? `Forked from @${forkFromHandle.replace(/^@/, "")}` : "Forked from",
        lineId: forkFromLineId,
      }).slice(0, II1_LINE_MAX_CHARS),
    );
  }, [isFork, forkFromLineId, forkFromHandle, seedBody]);

  if (variant === "sheet" && !open) return null;

  const workRef = parseLineWorkRef(body);
  const canDrop = Boolean(body.trim()) && !busy;

  async function dropLine() {
    setBusy(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { body };
      if (isReply && replyToLineId) {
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
        teardrop && !isReply && !isFork && !isQuote ? " ii1-line-compose--teardrop" : ""
      }`}
    >
      {isReply ? (
        <p className="ii1-line-compose__context" role="status">
          {II1_LINE_SEAL_CONTEXT}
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
      <label className="ii1-line-compose__field">
        <span className="sr-only">Line text</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, II1_LINE_MAX_CHARS))}
          maxLength={II1_LINE_MAX_CHARS}
          rows={variant === "inline" ? (isReply ? 2 : 3) : 4}
          placeholder={resolvedPlaceholder}
          aria-label="Line text"
          autoFocus={variant === "sheet" || isReply || isFork}
        />
      </label>
      {workRef ? (
        <p className="ii1-line-compose__work" role="status">
          {workRefLabel(workRef.kind)} · <a href={workRef.path}>{workRef.path}</a>
        </p>
      ) : null}
      <div className="ii1-line-compose__bar">
        {!isReply && !isQuote ? (
          <div className="ii1-line-compose__chips" role="group" aria-label="Line options">
            <button
              type="button"
              className="ii1-line-compose__chip"
              onClick={() => setAttachOpen(true)}
            >
              Attach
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
                : isReply
                  ? II1_LINE_REPLY_VERB
                  : isFork
                    ? II1_LINE_FORK_VERB
                    : isQuote
                      ? "Quote"
                      : II1_LINE_COMPOSE_LABEL
            }
            title={
              isReply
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
        onPick={({ body: picked }) => {
          setBody((prev) => {
            const merged = prev.trim() ? `${prev.trim()}\n${picked}` : picked;
            return merged.slice(0, II1_LINE_MAX_CHARS);
          });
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
      className={`ii1-ship-line${teardrop ? " ii1-ship-line--teardrop" : ""}`}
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
      <div className="ii1-ship-line__panel">
        <header className="ii1-ship-line__head">
          <h2>{II1_LINE_COMPOSE_LABEL}</h2>
          <button type="button" className="ii1-ship-line__close" onClick={onClose}>
            Close
          </button>
        </header>
        {form}
      </div>
    </div>
  );
}

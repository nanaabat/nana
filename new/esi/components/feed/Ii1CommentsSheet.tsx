"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import type { MomentComment } from "@/lib/db/ii1-comments";
import { apiErrorMessage } from "@/lib/api/client-error";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { mainProfileHref } from "@/lib/ii1/line-profile";
import { listAllowedDmReactionEmojis } from "@/lib/ii1/dm-reactions";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

const COMMENT_REACTION_EMOJIS = listAllowedDmReactionEmojis();

type Props = {
  open: boolean;
  onClose: () => void;
  momentId: string;
  postAuthorHandle?: string | null;
  projectId?: string;
  projectTitle?: string;
  viewerSignedIn?: boolean;
  loginNext?: string;
  initialCount?: number;
  onCountChange?: (count: number) => void;
};

function relativeWhen(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 7.5a3.8 3.8 0 0 1 7 3.3C19 15.6 12 20 12 20Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
        fill={filled ? "currentColor" : "none"}
      />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 2v8M8 6h8M9 10l-2 10h10l-2-10"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function countAll(comments: MomentComment[]): number {
  return comments.reduce((n, c) => n + 1 + c.replies.length, 0);
}

function mapComments(
  comments: MomentComment[],
  mapFn: (c: MomentComment) => MomentComment,
): MomentComment[] {
  return comments.map((c) => ({
    ...mapFn(c),
    replies: c.replies.map((r) => mapFn(r)),
  }));
}

export function Ii1CommentsSheet({
  open,
  onClose,
  momentId,
  postAuthorHandle,
  projectId,
  projectTitle,
  viewerSignedIn = false,
  loginNext,
  initialCount = 0,
  onCountChange,
}: Props) {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragOriginY = useRef<number | null>(null);
  const dragDeltaY = useRef(0);
  const onCountChangeRef = useRef(onCountChange);
  onCountChangeRef.current = onCountChange;

  const [comments, setComments] = useState<MomentComment[]>([]);
  const [viewerIsAuthor, setViewerIsAuthor] = useState(false);
  const [viewerUserId, setViewerUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<MomentComment | null>(null);
  const [posting, setPosting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/ii1/comments?momentId=${encodeURIComponent(momentId)}`,
          { credentials: "include" },
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.message || "Could not load comments");
        }
        if (cancelled) return;
        const list = (data.comments ?? []) as MomentComment[];
        setComments(list);
        setViewerIsAuthor(Boolean(data.viewerIsAuthor));
        setViewerUserId(
          typeof data.viewerUserId === "string" ? data.viewerUserId : null,
        );
        onCountChangeRef.current?.(countAll(list));
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load comments");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [open, momentId]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouch = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const blockScroll = (e: Event) => {
      const target = e.target as Node | null;
      const list = listRef.current;
      if (list && target && list.contains(target)) return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("wheel", blockScroll, { passive: false });
    document.addEventListener("touchmove", blockScroll, { passive: false });
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouch;
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("wheel", blockScroll);
      document.removeEventListener("touchmove", blockScroll);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      /* Desktop only: phone autofocus opens the keyboard and leaves a mid-sheet void. */
      const canHover =
        typeof window !== "undefined" &&
        window.matchMedia("(hover: hover) and (min-width: 720px)").matches;
      if (!canHover) return;
      const t = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(t);
    }
    setDraft("");
    setReplyTo(null);
    setError(null);
    setDragY(0);
    setDragging(false);
    dragOriginY.current = null;
    dragDeltaY.current = 0;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    const vv = window.visualViewport;
    if (!root || !vv) return;

    const syncKeyboardInset = () => {
      const gap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      /* Ignore tiny chrome jitter; treat larger gaps as keyboard. */
      const kb = gap > 80 ? Math.round(gap) : 0;
      root.style.setProperty("--ii1-comments-kb", `${kb}px`);
    };

    syncKeyboardInset();
    vv.addEventListener("resize", syncKeyboardInset);
    vv.addEventListener("scroll", syncKeyboardInset);
    return () => {
      vv.removeEventListener("resize", syncKeyboardInset);
      vv.removeEventListener("scroll", syncKeyboardInset);
      root.style.removeProperty("--ii1-comments-kb");
    };
  }, [open]);

  function onSheetPointerDown(clientY: number) {
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 720px)").matches) {
      return;
    }
    dragOriginY.current = clientY;
    dragDeltaY.current = 0;
    setDragging(true);
  }

  function onSheetPointerMove(clientY: number) {
    if (dragOriginY.current == null) return;
    const dy = Math.max(0, clientY - dragOriginY.current);
    dragDeltaY.current = dy;
    setDragY(dy);
  }

  function onSheetPointerUp() {
    if (dragOriginY.current == null) return;
    const dy = dragDeltaY.current;
    dragOriginY.current = null;
    setDragging(false);
    if (dy > 110) {
      setDragY(0);
      onClose();
      return;
    }
    setDragY(0);
  }

  function requireSignIn(): boolean {
    if (viewerSignedIn) return true;
    const next = loginNext || mainProfileHref(postAuthorHandle);
    window.location.href = ii1WelcomeHref({ tab: "signin", next });
    return false;
  }

  async function submitComment(e?: FormEvent) {
    e?.preventDefault();
    if (!requireSignIn()) return;
    const text = draft.trim();
    if (!text || posting) return;

    setPosting(true);
    setError(null);
    try {
      const res = await fetch("/api/ii1/comments", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          momentId,
          body: text,
          parentId: replyTo?.id ?? null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        requireSignIn();
        return;
      }
      if (!res.ok) {
        throw new Error(data?.message || "Could not post comment");
      }
      const created = data.comment as MomentComment;
      setDraft("");
      setReplyTo(null);

      setComments((prev) => {
        let next: MomentComment[];
        if (created.parentId) {
          const attached = prev.map((c) =>
            c.id === created.parentId
              ? { ...c, replies: [...c.replies, { ...created, replies: [] }] }
              : c,
          );
          next = attached.some((c) => c.id === created.parentId)
            ? attached
            : [...prev, { ...created, replies: [] }];
        } else {
          next = [...prev, { ...created, replies: [] }];
        }
        onCountChangeRef.current?.(countAll(next));
        return next;
      });

      window.requestAnimationFrame(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post comment");
    } finally {
      setPosting(false);
    }
  }

  function onComposerKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitComment();
    }
  }

  async function toggleLike(comment: MomentComment) {
    if (!requireSignIn()) return;
    if (busyId === comment.id) return;
    const nextOn = !comment.likedByViewer;
    setBusyId(comment.id);
    setComments((prev) =>
      mapComments(prev, (c) =>
        c.id === comment.id
          ? {
              ...c,
              likedByViewer: nextOn,
              likeCount: Math.max(0, c.likeCount + (nextOn ? 1 : -1)),
            }
          : c,
      ),
    );
    try {
      const res = await fetch(`/api/ii1/comments/${encodeURIComponent(comment.id)}/like`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ on: nextOn }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not like"));
      setComments((prev) =>
        mapComments(prev, (c) =>
          c.id === comment.id
            ? {
                ...c,
                likedByViewer: data.on === true,
                likeCount: typeof data.likeCount === "number" ? data.likeCount : c.likeCount,
              }
            : c,
        ),
      );
    } catch {
      setComments((prev) =>
        mapComments(prev, (c) =>
          c.id === comment.id
            ? {
                ...c,
                likedByViewer: comment.likedByViewer,
                likeCount: comment.likeCount,
              }
            : c,
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function toggleReact(comment: MomentComment, emoji: string, on: boolean) {
    if (!requireSignIn()) return;
    if (busyId === comment.id) return;
    setBusyId(comment.id);
    setComments((prev) =>
      mapComments(prev, (c) => {
        if (c.id !== comment.id) return c;
        const reactions = [...(c.reactions ?? [])];
        const idx = reactions.findIndex((r) => r.emoji === emoji);
        if (on) {
          if (idx >= 0) {
            const cur = reactions[idx]!;
            reactions[idx] = {
              ...cur,
              count: cur.reactedByMe ? cur.count : cur.count + 1,
              reactedByMe: true,
            };
          } else {
            reactions.push({ emoji, count: 1, reactedByMe: true });
          }
        } else if (idx >= 0) {
          const cur = reactions[idx]!;
          if (cur.count <= 1) reactions.splice(idx, 1);
          else reactions[idx] = { ...cur, count: cur.count - 1, reactedByMe: false };
        }
        return { ...c, reactions };
      }),
    );
    try {
      const res = await fetch(`/api/ii1/comments/${encodeURIComponent(comment.id)}/reactions`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji, on }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not react"));
      if (Array.isArray((data as { reactions?: unknown }).reactions)) {
        setComments((prev) =>
          mapComments(prev, (c) =>
            c.id === comment.id
              ? {
                  ...c,
                  reactions: (data as { reactions: MomentComment["reactions"] }).reactions,
                }
              : c,
          ),
        );
      }
    } catch {
      setComments((prev) =>
        mapComments(prev, (c) =>
          c.id === comment.id ? { ...c, reactions: comment.reactions ?? [] } : c,
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function togglePin(comment: MomentComment) {
    if (!viewerIsAuthor || comment.parentId) return;
    if (busyId === comment.id) return;
    const nextPinned = !comment.pinned;
    setBusyId(comment.id);
    try {
      const res = await fetch(`/api/ii1/comments/${encodeURIComponent(comment.id)}/pin`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned: nextPinned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not pin");
      setComments((prev) => {
        const updated = prev.map((c) => ({
          ...c,
          pinned: c.id === comment.id ? data.pinned === true : false,
        }));
        updated.sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        });
        return updated;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not pin comment");
    } finally {
      setBusyId(null);
    }
  }

  async function removeComment(comment: MomentComment) {
    if (!requireSignIn()) return;
    if (busyId === comment.id) return;
    setBusyId(comment.id);
    try {
      const res = await fetch(`/api/ii1/comments/${encodeURIComponent(comment.id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not delete");
      setComments((prev) => {
        const next = prev
          .filter((c) => c.id !== comment.id)
          .map((c) => ({
            ...c,
            replies: c.replies.filter((r) => r.id !== comment.id),
          }));
        onCountChangeRef.current?.(countAll(next));
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete comment");
    } finally {
      setBusyId(null);
    }
  }

  function startReply(comment: MomentComment) {
    if (!requireSignIn()) return;
    setReplyTo(comment);
    inputRef.current?.focus();
  }

  if (!open) return null;

  const total = countAll(comments);
  const displayTotal = loading && total === 0 ? initialCount : total;

  return (
    <div ref={rootRef} className="ii1-comments" role="presentation">
      <button
        type="button"
        className="ii1-comments__backdrop"
        aria-label="Close comments"
        onClick={onClose}
      />
      <div
        ref={sheetRef}
        className={`ii1-comments__sheet${dragging ? " is-dragging" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
      >
        <header
          className="ii1-comments__head"
          onPointerDown={(e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              /* ignore */
            }
            onSheetPointerDown(e.clientY);
          }}
          onPointerMove={(e) => onSheetPointerMove(e.clientY)}
          onPointerUp={() => onSheetPointerUp()}
          onPointerCancel={() => onSheetPointerUp()}
        >
          <div className="ii1-comments__grab" aria-hidden />
          <h2 id={titleId} className="ii1-comments__title">
            Comments
          </h2>
          {projectId ? (
            <p className="ii1-comments__project">
              <Link href={`/projects/${projectId}`}>
                {projectTitle?.trim() || "Related vault"}
              </Link>
            </p>
          ) : null}
          <button type="button" className="ii1-comments__close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="ii1-comments__list" ref={listRef}>
          {loading && comments.length === 0 ? (
            <p className="ii1-comments__empty">Loading comments…</p>
          ) : null}
          {!loading && comments.length === 0 ? (
            <p className="ii1-comments__empty">
              {displayTotal > 0
                ? "Loading…"
                : "No comments yet. Start the conversation."}
            </p>
          ) : null}
          {error ? <p className="ii1-comments__error">{error}</p> : null}

          {comments.map((comment) => (
            <CommentRow
              key={comment.id}
              comment={comment}
              viewerIsAuthor={viewerIsAuthor}
              viewerUserId={viewerUserId}
              busyId={busyId}
              onLike={(c) => void toggleLike(c)}
              onReact={(c, emoji, on) => void toggleReact(c, emoji, on)}
              onReply={(c) => startReply(c)}
              onPin={(c) => void togglePin(c)}
              onDelete={(c) => void removeComment(c)}
            />
          ))}
        </div>

        <form className="ii1-comments__composer" onSubmit={(e) => void submitComment(e)}>
          {replyTo ? (
            <div className="ii1-comments__reply-bar">
              <span>
                Replying to{" "}
                <strong>{replyTo.author.displayName || replyTo.author.handle}</strong>
              </span>
              <button type="button" onClick={() => setReplyTo(null)}>
                Cancel
              </button>
            </div>
          ) : null}
          <div className="ii1-comments__composer-row">
            <textarea
              ref={inputRef}
              className="ii1-comments__input"
              rows={1}
              maxLength={1000}
              placeholder={viewerSignedIn ? "Add a comment…" : "Sign in to comment…"}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onComposerKey}
              onFocus={() => {
                if (!viewerSignedIn) requireSignIn();
              }}
              disabled={posting}
              aria-label="Comment"
            />
            <button
              type="submit"
              className="ii1-comments__post"
              disabled={posting || !draft.trim()}
            >
              Post
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CommentRow({
  comment,
  viewerIsAuthor,
  viewerUserId,
  busyId,
  depth = 0,
  onLike,
  onReact,
  onReply,
  onPin,
  onDelete,
}: {
  comment: MomentComment;
  viewerIsAuthor: boolean;
  viewerUserId: string | null;
  busyId: string | null;
  depth?: number;
  onLike: (c: MomentComment) => void;
  onReact: (c: MomentComment, emoji: string, on: boolean) => void;
  onReply: (c: MomentComment) => void;
  onPin: (c: MomentComment) => void;
  onDelete: (c: MomentComment) => void;
}) {
  const author = comment.author;
  const name = (author.displayName || author.handle).trim() || author.handle;
  const busy = busyId === comment.id;
  const [pickerOpen, setPickerOpen] = useState(false);
  const reactions = comment.reactions ?? [];
  const canDelete =
    Boolean(viewerUserId) &&
    (viewerIsAuthor || comment.authorId === viewerUserId);
  return (
    <div className={`ii1-comments__item${depth > 0 ? " ii1-comments__item--reply" : ""}`}>
      <Link href={mainProfileHref(author.handle)} className="ii1-comments__avatar" tabIndex={-1}>
        {sanitizeAvatarUrl(author.avatarUrl) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sanitizeAvatarUrl(author.avatarUrl) as string} alt="" />
        ) : (
          <span aria-hidden>{initials(name)}</span>
        )}
      </Link>
      <div className="ii1-comments__body">
        <p className="ii1-comments__text">
          <Link href={mainProfileHref(author.handle)} className="ii1-comments__handle">
            {name}
          </Link>{" "}
          {comment.body}
          {comment.pinned ? (
            <span className="ii1-comments__pin-badge">
              {" "}
              <PinIcon /> Pinned
            </span>
          ) : null}
        </p>
        {reactions.length > 0 ? (
          <div className="ii1-comments__react-chips" aria-label="Reactions">
            {reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                className={`ii1-comments__react-chip${r.reactedByMe ? " is-mine" : ""}`}
                disabled={busy}
                onClick={() => onReact(comment, r.emoji, !r.reactedByMe)}
              >
                <span aria-hidden>{r.emoji}</span>
                {r.count > 1 ? <span>{r.count}</span> : null}
              </button>
            ))}
          </div>
        ) : null}
        <div className="ii1-comments__actions">
          <time dateTime={comment.createdAt}>{relativeWhen(comment.createdAt)}</time>
          {comment.likeCount > 0 ? (
            <span className="ii1-comments__likes">
              {comment.likeCount} {comment.likeCount === 1 ? "like" : "likes"}
            </span>
          ) : null}
          <button type="button" onClick={() => onReply(comment)} disabled={busy}>
            Reply
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            disabled={busy}
            aria-expanded={pickerOpen}
          >
            React
          </button>
          {viewerIsAuthor && depth === 0 ? (
            <button type="button" onClick={() => onPin(comment)} disabled={busy}>
              {comment.pinned ? "Unpin" : "Pin"}
            </button>
          ) : null}
          {canDelete ? (
            <button type="button" onClick={() => onDelete(comment)} disabled={busy}>
              Delete
            </button>
          ) : null}
        </div>
        {pickerOpen ? (
          <div className="ii1-comments__react-picker" role="listbox" aria-label="Choose reaction">
            {COMMENT_REACTION_EMOJIS.map((emoji) => {
              const existing = reactions.find((r) => r.emoji === emoji);
              const on = !(existing?.reactedByMe);
              return (
                <button
                  key={emoji}
                  type="button"
                  role="option"
                  aria-selected={Boolean(existing?.reactedByMe)}
                  disabled={busy}
                  onClick={() => {
                    onReact(comment, emoji, on);
                    setPickerOpen(false);
                  }}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        ) : null}
        {comment.replies.length > 0 ? (
          <div className="ii1-comments__replies">
            {comment.replies.map((reply) => (
              <CommentRow
                key={reply.id}
                comment={reply}
                viewerIsAuthor={viewerIsAuthor}
                viewerUserId={viewerUserId}
                busyId={busyId}
                depth={1}
                onLike={onLike}
                onReact={onReact}
                onReply={onReply}
                onPin={onPin}
                onDelete={onDelete}
              />
            ))}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        className={`ii1-comments__like${comment.likedByViewer ? " is-on" : ""}`}
        aria-pressed={comment.likedByViewer}
        aria-label={comment.likedByViewer ? "Unlike comment" : "Like comment"}
        disabled={busy}
        onClick={() => onLike(comment)}
      >
        <HeartIcon filled={comment.likedByViewer} />
      </button>
    </div>
  );
}

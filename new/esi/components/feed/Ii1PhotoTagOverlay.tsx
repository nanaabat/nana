"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { II1_TAG_MAX } from "@/lib/db/ii1-moment-tags";

export type PhotoTag = {
  userId: string;
  handle: string;
  displayName: string;
  x: number;
  y: number;
  cellKey: string;
};

type Hit = { userId: string; handle: string; displayName: string };

type Props = {
  tags: PhotoTag[];
  cellKey: string;
  onChange?: (next: PhotoTag[]) => void;
  excludeUserId?: string | null;
  disabled?: boolean;
  children: ReactNode;
};

export function Ii1PhotoTagOverlay({
  tags,
  cellKey,
  onChange,
  excludeUserId = null,
  disabled = false,
  children,
}: Props) {
  const editing = Boolean(onChange) && !disabled;
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const timer = useRef<number | null>(null);
  const here = tags.filter((t) => t.cellKey === cellKey);

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    const query = q.trim().replace(/^@/, "");
    if (!pending || query.length < 1) {
      setHits([]);
      return;
    }
    timer.current = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(`/api/explore/users/search?q=${encodeURIComponent(query)}`, {
            credentials: "include",
          });
          const data = await res.json().catch(() => ({}));
          const users = Array.isArray(data?.users) ? data.users : [];
          const taken = new Set(tags.map((t) => t.userId));
          setHits(
            users
              .map((u: Record<string, unknown>) => ({
                userId: String(u.userId ?? ""),
                handle: String(u.handle ?? ""),
                displayName: String(u.displayName ?? u.handle ?? ""),
              }))
              .filter((u: Hit) => u.userId && u.handle && u.userId !== excludeUserId && !taken.has(u.userId))
              .slice(0, 8),
          );
        } catch {
          setHits([]);
        }
      })();
    }, 200);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [q, pending, tags, excludeUserId]);

  const start = useRef<{ x: number; y: number } | null>(null);

  function markStart(e: PointerEvent<HTMLDivElement>) {
    start.current = { x: e.clientX, y: e.clientY };
  }

  function place(e: PointerEvent<HTMLDivElement>) {
    if (!editing || tags.length >= II1_TAG_MAX) return;
    if ((e.target as HTMLElement).closest("button, input, a")) return;
    const origin = start.current;
    start.current = null;
    if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 24) return;
    const box = e.currentTarget.getBoundingClientRect();
    if (box.width < 8 || box.height < 8) return;
    const x = Math.min(96, Math.max(4, ((e.clientX - box.left) / box.width) * 100));
    const y = Math.min(96, Math.max(4, ((e.clientY - box.top) / box.height) * 100));
    setPending({ x, y });
    setQ("");
    setHits([]);
  }

  function add(hit: Hit) {
    if (!pending || !onChange) return;
    onChange([
      ...tags,
      {
        userId: hit.userId,
        handle: hit.handle,
        displayName: hit.displayName,
        x: pending.x,
        y: pending.y,
        cellKey,
      },
    ]);
    setPending(null);
    setQ("");
    setHits([]);
  }

  function remove(userId: string) {
    onChange?.(tags.filter((t) => !(t.userId === userId && t.cellKey === cellKey)));
  }

  return (
    <div
      className={`ii1-photo-tags${editing ? " is-edit" : ""}`}
      onPointerDown={markStart}
      onPointerUp={place}
    >
      {children}
      {here.map((tag) => (
        <button
          key={`${tag.userId}-${tag.cellKey}`}
          type="button"
          className="ii1-photo-tags__pin"
          style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
          aria-label={editing ? `Remove @${tag.handle}` : `@${tag.handle}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (editing) remove(tag.userId);
          }}
        >
          <span>@{tag.handle}</span>
        </button>
      ))}
      {pending ? (
        <div
          className="ii1-photo-tags__search"
          style={{ left: `${pending.x}%`, top: `${pending.y}%` }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <input
            className="ii1-photo-tags__input"
            value={q}
            autoFocus
            placeholder="Who is this?"
            aria-label="Search people to tag"
            autoCapitalize="none"
            autoCorrect="off"
            onChange={(e) => setQ(e.target.value)}
          />
          {hits.length > 0 ? (
            <ul className="ii1-photo-tags__hits">
              {hits.map((h) => (
                <li key={h.userId}>
                  <button type="button" onClick={() => add(h)}>
                    @{h.handle}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <button
            type="button"
            className="ii1-photo-tags__cancel"
            onClick={() => {
              setPending(null);
              setQ("");
            }}
          >
            Cancel
          </button>
        </div>
      ) : null}
    </div>
  );
}

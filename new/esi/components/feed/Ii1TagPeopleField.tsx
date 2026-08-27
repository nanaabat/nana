"use client";

import { useEffect, useRef, useState } from "react";
import { II1_TAG_MAX } from "@/lib/db/ii1-moment-tags";

export type TagDraft = {
  userId: string;
  handle: string;
  displayName: string;
};

type Hit = TagDraft & { avatarUrl?: string | null };

type Props = {
  value: TagDraft[];
  onChange: (next: TagDraft[]) => void;
  excludeUserId?: string | null;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  /** Instagram-style rows with an explicit Remove control. */
  listStyle?: "chips" | "rows";
};

export function Ii1TagPeopleField({
  value,
  onChange,
  excludeUserId = null,
  disabled = false,
  label = "Tag people",
  placeholder,
  listStyle = "chips",
}: Props) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    const query = q.trim().replace(/^@/, "");
    if (query.length < 1) {
      setHits([]);
      return;
    }
    timer.current = window.setTimeout(() => {
      void (async () => {
        setBusy(true);
        try {
          const res = await fetch(`/api/explore/users/search?q=${encodeURIComponent(query)}`, {
            credentials: "include",
          });
          const data = await res.json().catch(() => ({}));
          const users = Array.isArray(data?.users) ? data.users : [];
          const taken = new Set(value.map((t) => t.userId));
          setHits(
            users
              .map((u: Record<string, unknown>) => ({
                userId: String(u.userId ?? ""),
                handle: String(u.handle ?? ""),
                displayName: String(u.displayName ?? u.handle ?? ""),
                avatarUrl: u.avatarUrl != null ? String(u.avatarUrl) : null,
              }))
              .filter(
                (u: Hit) =>
                  u.userId && u.handle && u.userId !== excludeUserId && !taken.has(u.userId),
              )
              .slice(0, 8),
          );
        } catch {
          setHits([]);
        } finally {
          setBusy(false);
        }
      })();
    }, 220);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [q, value, excludeUserId]);

  function add(hit: Hit) {
    if (value.length >= II1_TAG_MAX) return;
    onChange([...value, { userId: hit.userId, handle: hit.handle, displayName: hit.displayName }]);
    setQ("");
    setHits([]);
  }

  function remove(userId: string) {
    onChange(value.filter((t) => t.userId !== userId));
  }

  return (
    <div className="ii1-tags">
      <label className="ii1-tags__label">
        {label}
        <div className="ii1-collab-invite__row">
          <input
            className="ii1-collab-invite__input"
            value={q}
            disabled={disabled || value.length >= II1_TAG_MAX}
            onChange={(e) => setQ(e.target.value)}
            placeholder={
              placeholder ??
              (value.length >= II1_TAG_MAX ? `Max ${II1_TAG_MAX}` : "Search for @username...")
            }
            aria-label={label}
            autoCapitalize="none"
            autoCorrect="off"
          />
          <button
            type="button"
            className="ii1-process-continue__btn"
            disabled={disabled || busy || q.trim().length < 1}
            onClick={() => {
              /* search runs on debounce; button re-triggers by touching q */
              setQ((prev) => prev.trim());
            }}
          >
            Search
          </button>
        </div>
      </label>
      {busy ? <p className="ii1-tags__hint">Searching…</p> : null}
      {hits.length > 0 ? (
        <ul className="ii1-tags__hits" role="listbox">
          {hits.map((h) => (
            <li key={h.userId}>
              <button type="button" className="ii1-tags__hit" onClick={() => add(h)}>
                @{h.handle}
                {h.displayName && h.displayName !== h.handle ? ` · ${h.displayName}` : ""}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {value.length > 0 ? (
        listStyle === "rows" ? (
          <ul className="ii1-tags__rows" aria-label="Tagged people">
            {value.map((t) => (
              <li key={t.userId} className="ii1-tags__row">
                <span className="ii1-tags__row-handle">@{t.handle}</span>
                <button
                  type="button"
                  className="ii1-tags__row-remove"
                  disabled={disabled}
                  aria-label={`Remove @${t.handle}`}
                  onClick={() => remove(t.userId)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="ii1-tags__chips">
            {value.map((t) => (
              <li key={t.userId}>
                <button
                  type="button"
                  className="ii1-tags__chip"
                  disabled={disabled}
                  onClick={() => remove(t.userId)}
                  aria-label={`Remove @${t.handle}`}
                >
                  @{t.handle}
                  <span aria-hidden> ×</span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

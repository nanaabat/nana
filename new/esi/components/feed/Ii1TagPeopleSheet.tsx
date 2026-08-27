"use client";

import { useEffect, useState } from "react";
import { Ii1TagPeopleField, type TagDraft } from "@/components/feed/Ii1TagPeopleField";

type Props = {
  open: boolean;
  onClose: () => void;
  momentId: string;
  initial?: TagDraft[];
  onSaved?: (tags: TagDraft[]) => void;
};

export function Ii1TagPeopleSheet({ open, onClose, momentId, initial = [], onSaved }: Props) {
  const [value, setValue] = useState<TagDraft[]>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValue(initial);
    setBusy(false);
    setMsg(null);
  }, [open, momentId, initial]);

  if (!open) return null;

  async function persist(next: TagDraft[]) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(momentId)}/tags`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taggedUserIds: next.map((t) => t.userId) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          (typeof data?.message === "string" && data.message) || "Could not save tags",
        );
      }
      const tags = Array.isArray(data?.tags)
        ? data.tags
            .map((t: { userId?: unknown; handle?: unknown; displayName?: unknown }) => ({
              userId: String(t.userId ?? ""),
              handle: String(t.handle ?? ""),
              displayName: String(t.displayName ?? t.handle ?? ""),
            }))
            .filter((t: TagDraft) => t.userId && t.handle)
        : next;
      setValue(tags);
      onSaved?.(tags);
      return true;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save tags");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onChange(next: TagDraft[]) {
    const prev = value;
    setValue(next);
    const ok = await persist(next);
    if (!ok) setValue(prev);
  }

  return (
    <div className="ii1-post-sheet" role="dialog" aria-modal="true" aria-label="Tag people">
      <button type="button" className="ii1-post-sheet__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-post-sheet__panel ii1-invite-sheet">
        <header className="ii1-post-sheet__top">
          <p className="ii1-invite-sheet__title">Tag people</p>
          <button type="button" className="ii1-post-sheet__close" onClick={onClose}>
            Done
          </button>
        </header>
        <p className="ii1-invite-sheet__lede">
          Tags credit people on this post only. They are not lane seats and do not fill empty cells.
          Use Collaborators to invite @username to a lane or as a co-author.
        </p>
        <Ii1TagPeopleField
          value={value}
          onChange={(next) => void onChange(next)}
          disabled={busy}
          listStyle="rows"
          label="People"
        />
        {msg ? <p className="ii1-collab-invite__msg">{msg}</p> : null}
      </div>
    </div>
  );
}

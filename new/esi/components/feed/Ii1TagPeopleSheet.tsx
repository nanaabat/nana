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

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(momentId)}/tags`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taggedUserIds: value.map((t) => t.userId) }),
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
        : value;
      onSaved?.(tags);
      onClose();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save tags");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ii1-post-sheet" role="dialog" aria-modal="true" aria-label="Tag people">
      <button type="button" className="ii1-post-sheet__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-post-sheet__panel ii1-invite-sheet">
        <header className="ii1-post-sheet__top">
          <p className="ii1-invite-sheet__title">Tag people</p>
          <button type="button" className="ii1-post-sheet__close" onClick={onClose}>
            Close
          </button>
        </header>
        <p className="ii1-invite-sheet__lede">
          Tags credit people on this process. They do not add a lane. Invite from Invite if they
          should fill T2 or T3.
        </p>
        <Ii1TagPeopleField value={value} onChange={setValue} />
        {msg ? <p className="ii1-collab-invite__msg">{msg}</p> : null}
        <div className="ii1-invite-sheet__actions">
          <button type="button" className="ii1-process-continue__btn" disabled={busy} onClick={() => void save()}>
            {busy ? "Saving…" : "Save tags"}
          </button>
        </div>
      </div>
    </div>
  );
}

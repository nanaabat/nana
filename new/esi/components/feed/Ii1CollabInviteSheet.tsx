"use client";

import { useEffect, useId, useState } from "react";

type InviteMode = "collaborator" | "lane" | "remake";

type Props = {
  open: boolean;
  onClose: () => void;
  momentId: string;
  typeCount?: number;
};

export function Ii1CollabInviteSheet({ open, onClose, momentId }: Props) {
  const laneName = useId();
  const [handle, setHandle] = useState("");
  const [lane, setLane] = useState<1 | 2>(1);
  const [mode, setMode] = useState<InviteMode>("collaborator");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setHandle("");
    setLane(1);
    setMode("collaborator");
    setBusy(false);
    setMsg(null);
  }, [open, momentId]);

  if (!open) return null;

  async function send() {
    const inviteeHandle = handle.trim().replace(/^@/, "");
    if (!inviteeHandle) {
      setMsg("Enter a handle.");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/moments/collab-invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          momentId,
          inviteeHandle,
          inviteMode: mode,
          assignedTypeIndex: mode === "lane" ? lane : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setMsg("Sign in to invite.");
        return;
      }
      if (!res.ok) {
        throw new Error(
          (typeof data?.message === "string" && data.message) ||
            (typeof data?.error === "string" && data.error) ||
            "Could not invite",
        );
      }
      const ok =
        mode === "collaborator"
          ? `Invited @${inviteeHandle} as a collaborator on this post.`
          : mode === "lane"
            ? `Invited @${inviteeHandle} to lane T${lane + 1}.`
            : `Invited @${inviteeHandle} to remake.`;
      setMsg(ok);
      setHandle("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not invite");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ii1-post-sheet" role="dialog" aria-modal="true" aria-label="Invite collaborator">
      <button type="button" className="ii1-post-sheet__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-post-sheet__panel ii1-invite-sheet">
        <header className="ii1-post-sheet__top">
          <p className="ii1-invite-sheet__title">Invite</p>
          <button type="button" className="ii1-post-sheet__close" onClick={onClose}>
            Close
          </button>
        </header>
        <p className="ii1-invite-sheet__lede">
          <strong>Collaborator</strong> co-authors the whole post (shared profile credit, can add
          process). <strong>Lane</strong> gives them T2 or T3 only. <strong>Remake</strong> copies
          the post to their account (not the same as co-author).
        </p>
        <div className="ii1-collab-invite__modes">
          <button
            type="button"
            className={`ii1-profile__btn${mode === "collaborator" ? " is-on" : ""}`}
            onClick={() => setMode("collaborator")}
          >
            Collaborator
          </button>
          <button
            type="button"
            className={`ii1-profile__btn${mode === "lane" ? " is-on" : ""}`}
            onClick={() => setMode("lane")}
          >
            Lane
          </button>
          <button
            type="button"
            className={`ii1-profile__btn${mode === "remake" ? " is-on" : ""}`}
            onClick={() => setMode("remake")}
          >
            Remake
          </button>
        </div>
        {mode === "lane" ? (
          <div className="ii1-collab-invite__lanes">
            <label className="ii1-collab-invite__lane-opt">
              <input
                type="radio"
                name={laneName}
                checked={lane === 1}
                onChange={() => setLane(1)}
              />
              Lane T2
            </label>
            <label className="ii1-collab-invite__lane-opt">
              <input
                type="radio"
                name={laneName}
                checked={lane === 2}
                onChange={() => setLane(2)}
              />
              Lane T3
            </label>
          </div>
        ) : null}
        <div className="ii1-collab-invite__row">
          <input
            className="ii1-collab-invite__input"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@handle"
            aria-label="Collaborator handle"
            autoCapitalize="none"
            autoCorrect="off"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void send();
              }
            }}
          />
          <button
            type="button"
            className="ii1-process-continue__btn"
            disabled={busy || !handle.trim()}
            onClick={() => void send()}
          >
            {busy ? "Sending…" : "Invite"}
          </button>
        </div>
        {msg ? <p className="ii1-collab-invite__msg">{msg}</p> : null}
      </div>
    </div>
  );
}

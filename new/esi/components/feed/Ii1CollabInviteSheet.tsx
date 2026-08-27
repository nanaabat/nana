"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

type InviteMode = "collaborator" | "lane" | "remake";

type RosterPerson = {
  inviteId: string;
  userId: string;
  handle?: string;
  displayName?: string;
  inviteMode: InviteMode;
  assignedTypeIndex?: number;
  status: "pending" | "accepted";
};

type SearchHit = {
  userId: string;
  handle: string;
  displayName: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  momentId: string;
  typeCount?: number;
  /** Prefill when opening from an empty T2/T3 seat. */
  initialMode?: InviteMode;
  initialLane?: 1 | 2;
};

function laneLabel(assignedTypeIndex?: number): string {
  if (assignedTypeIndex == null || !Number.isFinite(assignedTypeIndex)) return "Lane";
  return `Lane T${Math.max(1, Math.min(3, Math.floor(assignedTypeIndex) + 1))}`;
}

function modeLabel(person: RosterPerson): string {
  if (person.inviteMode === "lane") return laneLabel(person.assignedTypeIndex);
  if (person.inviteMode === "remake") return "Remake";
  return "Collaborator";
}

export function Ii1CollabInviteSheet({
  open,
  onClose,
  momentId,
  initialMode = "collaborator",
  initialLane = 1,
}: Props) {
  const laneName = useId();
  const [handle, setHandle] = useState("");
  const [lane, setLane] = useState<1 | 2>(1);
  const [mode, setMode] = useState<InviteMode>("collaborator");
  const [busy, setBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [accepted, setAccepted] = useState<RosterPerson[]>([]);
  const [pending, setPending] = useState<RosterPerson[]>([]);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const searchTimer = useRef<number | null>(null);

  const loadRoster = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/moments/collab-invites?momentId=${encodeURIComponent(momentId)}`,
        { credentials: "include" },
      );
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      setAccepted(Array.isArray(data?.accepted) ? data.accepted : []);
      setPending(Array.isArray(data?.pending) ? data.pending : []);
    } catch {
      /* ignore */
    }
  }, [momentId]);

  useEffect(() => {
    if (!open) return;
    setHandle("");
    setLane(initialLane === 2 ? 2 : 1);
    setMode(initialMode);
    setBusy(false);
    setRowBusy(null);
    setMsg(null);
    setHits([]);
    void loadRoster();
  }, [open, momentId, loadRoster, initialMode, initialLane]);

  useEffect(() => {
    if (!open) return;
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    const query = handle.trim().replace(/^@/, "");
    if (query.length < 1) {
      setHits([]);
      return;
    }
    searchTimer.current = window.setTimeout(() => {
      void (async () => {
        setSearchBusy(true);
        try {
          const res = await fetch(`/api/explore/users/search?q=${encodeURIComponent(query)}`, {
            credentials: "include",
          });
          const data = await res.json().catch(() => ({}));
          const users = Array.isArray(data?.users) ? data.users : [];
          const taken = new Set(
            [...accepted, ...pending].map((p) => p.userId).filter(Boolean),
          );
          setHits(
            users
              .map((u: Record<string, unknown>) => ({
                userId: String(u.userId ?? ""),
                handle: String(u.handle ?? ""),
                displayName: String(u.displayName ?? u.handle ?? ""),
              }))
              .filter((u: SearchHit) => u.userId && u.handle && !taken.has(u.userId))
              .slice(0, 8),
          );
        } catch {
          setHits([]);
        } finally {
          setSearchBusy(false);
        }
      })();
    }, 220);
    return () => {
      if (searchTimer.current) window.clearTimeout(searchTimer.current);
    };
  }, [handle, open, accepted, pending]);

  if (!open) return null;

  async function send(inviteeHandleRaw?: string) {
    const inviteeHandle = (inviteeHandleRaw ?? handle).trim().replace(/^@/, "");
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
      setHits([]);
      await loadRoster();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not invite");
    } finally {
      setBusy(false);
    }
  }

  async function removePerson(person: RosterPerson) {
    setRowBusy(person.userId);
    setMsg(null);
    try {
      const res = await fetch("/api/moments/collab-invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove",
          momentId,
          collaboratorUserId: person.userId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          (typeof data?.message === "string" && data.message) || "Could not remove",
        );
      }
      await loadRoster();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not remove");
    } finally {
      setRowBusy(null);
    }
  }

  async function revokePending(person: RosterPerson) {
    setRowBusy(person.inviteId);
    setMsg(null);
    try {
      const res = await fetch("/api/moments/collab-invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke",
          inviteId: person.inviteId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          (typeof data?.message === "string" && data.message) || "Could not cancel invite",
        );
      }
      await loadRoster();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not cancel invite");
    } finally {
      setRowBusy(null);
    }
  }

  return (
    <div
      className="ii1-post-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Collaborators on this post"
    >
      <button type="button" className="ii1-post-sheet__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-post-sheet__panel ii1-invite-sheet">
        <header className="ii1-post-sheet__top">
          <p className="ii1-invite-sheet__title">Collaborators on this post</p>
          <button type="button" className="ii1-post-sheet__close" onClick={onClose}>
            Done
          </button>
        </header>
        <p className="ii1-invite-sheet__lede">
          Invite by @username. Collaborator co-authors the whole post. Lane assigns T2 or T3 to a
          person (not a media hole). Remake copies the post to their account.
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
            placeholder="Search people..."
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
        {searchBusy ? <p className="ii1-tags__hint">Searching…</p> : null}
        {hits.length > 0 ? (
          <ul className="ii1-tags__hits" role="listbox">
            {hits.map((h) => (
              <li key={h.userId}>
                <button
                  type="button"
                  className="ii1-tags__hit"
                  onClick={() => {
                    setHandle(h.handle);
                    setHits([]);
                    void send(h.handle);
                  }}
                >
                  @{h.handle}
                  {h.displayName && h.displayName !== h.handle ? ` · ${h.displayName}` : ""}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {msg ? <p className="ii1-collab-invite__msg">{msg}</p> : null}

        {accepted.length > 0 ? (
          <div className="ii1-collab-roster">
            <p className="ii1-collab-roster__heading">People</p>
            <ul className="ii1-collab-roster__list">
              {accepted.map((person) => (
                <li key={person.userId} className="ii1-collab-roster__item">
                  <div className="ii1-collab-roster__meta">
                    <span className="ii1-collab-roster__handle">
                      @{person.handle ?? "member"}
                    </span>
                    <span className="ii1-collab-roster__role">{modeLabel(person)}</span>
                  </div>
                  <button
                    type="button"
                    className="ii1-collab-roster__remove"
                    disabled={rowBusy === person.userId}
                    aria-label={`Remove @${person.handle ?? "member"}`}
                    onClick={() => void removePerson(person)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {pending.length > 0 ? (
          <div className="ii1-collab-roster">
            <p className="ii1-collab-roster__heading">Pending invites</p>
            <ul className="ii1-collab-roster__list">
              {pending.map((person) => (
                <li key={person.inviteId} className="ii1-collab-roster__item">
                  <div className="ii1-collab-roster__meta">
                    <span className="ii1-collab-roster__handle">
                      @{person.handle ?? "member"} (Invited)
                    </span>
                    <span className="ii1-collab-roster__role">{modeLabel(person)}</span>
                  </div>
                  <button
                    type="button"
                    className="ii1-collab-roster__remove"
                    disabled={rowBusy === person.inviteId}
                    aria-label={`Cancel invite for @${person.handle ?? "member"}`}
                    onClick={() => void revokePending(person)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

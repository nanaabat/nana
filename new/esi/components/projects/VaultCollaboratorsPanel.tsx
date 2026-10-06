"use client";

import { useCallback, useEffect, useState } from "react";
import { planLabels, planLimits } from "@/lib/constants/plans";
import { productRoleLabel } from "@/lib/projects/vault-hub";
import { directChainHref } from "@/lib/projects/line";
import Link from "next/link";
import type { PlanSlug } from "@/types/user";
import { ClonePackageButton } from "@/components/projects/ClonePackageButton";

type CollabRole = "maintainer" | "reviewer" | "contributor" | "viewer";

type CollaboratorRow = {
  user_id: string;
  role: string;
  handle?: string | null;
  display_name?: string | null;
};

type PendingInvite = {
  id: string;
  email: string;
  role: string;
  expires_at?: string;
};

type SearchHit = {
  user_id: string;
  handle: string;
  display_name?: string | null;
};

type VaultCollaboratorsPanelProps = {
  projectId: string;
  /** Effective owner plan from /api/me when available; used for seat copy only. */
  plan?: PlanSlug | null;
  /** Session user id for self-leave. */
  currentUserId?: string | null;
};

const ROLES: { value: CollabRole; label: string }[] = [
  { value: "contributor", label: "Contributor" },
  { value: "maintainer", label: "Maintainer" },
  { value: "reviewer", label: "Reviewer" },
  { value: "viewer", label: "Viewer" },
];

function seatHint(plan: PlanSlug | null | undefined): string {
  if (!plan) return "Invite by @username or email.";
  if (plan === "staff") return "Staff plan: unlimited invites. Type @username or email.";
  const max = planLimits[plan].maxCollaborators;
  if (max <= 0) {
    return `${planLabels[plan]} does not include vault collaborators.`;
  }
  return `${planLabels[plan]}: up to ${max} collaborators per vault. Type @username or email.`;
}

function canManageRole(role: string): boolean {
  return role === "owner" || role === "maintainer";
}

/** People panel: invite by role, pending invites, roster, self-leave. */
export function VaultCollaboratorsPanel({
  projectId,
  plan,
  currentUserId,
}: VaultCollaboratorsPanelProps) {
  const [role, setRole] = useState<"owner" | "none" | CollabRole | string>("none");
  const [canManage, setCanManage] = useState(false);
  const [collaborators, setCollaborators] = useState<CollaboratorRow[]>([]);
  const [pending, setPending] = useState<PendingInvite[]>([]);
  const [query, setQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [inviteRole, setInviteRole] = useState<CollabRole>("contributor");
  const [suggestions, setSuggestions] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/collaborators`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        role?: string;
        can_manage?: boolean;
        collaborators?: CollaboratorRow[];
        pending_invites?: PendingInvite[];
      };
      if (!res.ok) {
        setError(data.error || "Could not load collaborators.");
        setRole("none");
        setCanManage(false);
        return;
      }
      const nextRole = data.role || "none";
      setRole(nextRole);
      setCanManage(Boolean(data.can_manage) || canManageRole(nextRole));
      setCollaborators(Array.isArray(data.collaborators) ? data.collaborators : []);
      setPending(Array.isArray(data.pending_invites) ? data.pending_invites : []);
    } catch {
      setError("Could not load collaborators.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const q = query.trim().replace(/^@+/, "");
    if (!q || q.includes("@") || q.length < 1) {
      setSuggestions([]);
      setSuggestOpen(false);
      return;
    }
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}`, {
            cache: "no-store",
          });
          const data = (await res.json().catch(() => ({}))) as {
            users?: SearchHit[];
          };
          if (!res.ok) {
            setSuggestions([]);
            setSuggestOpen(false);
            return;
          }
          const users = Array.isArray(data.users) ? data.users : [];
          setSuggestions(users);
          setSuggestOpen(users.length > 0);
        } catch {
          setSuggestions([]);
          setSuggestOpen(false);
        }
      })();
    }, 180);
    return () => window.clearTimeout(t);
  }, [query]);

  async function sendInvite() {
    const userId = selectedUserId.trim();
    const q = query.trim();
    if (!userId && !q) {
      setError("Enter a username or email.");
      return;
    }
    setSending(true);
    setError(null);
    setMessage(null);
    try {
      const body = userId ? { user_id: userId, role: inviteRole } : { query: q, role: inviteRole };
      const res = await fetch(`/api/projects/${projectId}/collaborators`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        mode?: string;
        invite?: { email?: string };
        collaborator?: { handle?: string | null };
      };
      if (!res.ok) {
        const err = data.error || "Failed to invite.";
        setError(
          /^unauthorized$/i.test(err)
            ? "Your session expired. Sign in again, then retry the invite."
            : err
        );
        return;
      }
      setMessage(
        data.mode === "invited"
          ? `Invite sent to ${data.invite?.email || q}.`
          : data.mode === "updated"
            ? `Updated ${data.collaborator?.handle ? `@${data.collaborator.handle}` : q}.`
            : `Added ${data.collaborator?.handle ? `@${data.collaborator.handle}` : q}.`
      );
      setQuery("");
      setSelectedUserId("");
      setSuggestions([]);
      setSuggestOpen(false);
      await load();
    } catch {
      setError("Failed to invite.");
    } finally {
      setSending(false);
    }
  }

  async function changeRole(userId: string, nextRole: CollabRole) {
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/collaborators/${encodeURIComponent(userId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: nextRole }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to update role.");
        return;
      }
      setMessage("Role updated.");
      await load();
    } catch {
      setError("Failed to update role.");
    }
  }

  async function removeCollaborator(userId: string) {
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/collaborators/${encodeURIComponent(userId)}`,
        { method: "DELETE" }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string; left?: boolean };
      if (!res.ok) {
        setError(data.error || "Failed to remove collaborator.");
        return;
      }
      setMessage(data.left ? "You left this vault." : "Collaborator removed.");
      if (data.left) {
        window.location.href = "/projects";
        return;
      }
      await load();
    } catch {
      setError("Failed to remove collaborator.");
    }
  }

  async function revokeInvite(inviteId: string) {
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/collaborators/invites/${encodeURIComponent(inviteId)}`,
        { method: "DELETE" }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to revoke invite.");
        return;
      }
      setMessage("Invite revoked.");
      await load();
    } catch {
      setError("Failed to revoke invite.");
    }
  }

  async function resendInvite(inviteId: string) {
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/collaborators/invites/${encodeURIComponent(inviteId)}/resend`,
        { method: "POST" }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string; invite?: { email?: string } };
      if (!res.ok) {
        setError(data.error || "Failed to resend invite.");
        return;
      }
      setMessage(`Invite resent to ${data.invite?.email || "invitee"}.`);
      await load();
    } catch {
      setError("Failed to resend invite.");
    }
  }

  if (loading) {
    return (
      <div className="esi-vault-collab">
        <p className="esi-vault-collab__muted">Loading people…</p>
      </div>
    );
  }

  if (role === "none") {
    return null;
  }

  const isMember = role !== "owner";
  const showSelfLeave =
    isMember && Boolean(currentUserId) && collaborators.some((c) => c.user_id === currentUserId);

  function personInitials(label: string): string {
    const raw = String(label || "").replace(/^@/, "").trim();
    const parts = raw.split(/[\s._-]+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
  }

  return (
    <div className="esi-vault-collab">
      <div className="esi-vault-collab__head">
        <h2 className="esi-vault-collab__title">People</h2>
        <p className="esi-vault-collab__muted">
          {canManage ? seatHint(plan) : `Your role: ${productRoleLabel(role)}.`}
        </p>
      </div>

      {canManage ? (
        <div className="esi-vault-collab__invite">
          <div className="esi-vault-collab__invite-row">
            <div className="esi-vault-collab__query-wrap">
              <label className="esi-vault-access__label" htmlFor="esi-vault-collab-query">
                Invite
              </label>
              <input
                id="esi-vault-collab-query"
                className="esi-vault-collab__input"
                type="text"
                autoComplete="off"
                placeholder="@username or email"
                value={query}
                onChange={(e) => {
                  setSelectedUserId("");
                  setQuery(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void sendInvite();
                  }
                  if (e.key === "Escape") setSuggestOpen(false);
                }}
              />
              {suggestOpen && suggestions.length > 0 ? (
                <ul className="esi-vault-collab__suggest" role="listbox">
                  {suggestions.map((u) => {
                    const handle = String(u.handle || "").replace(/^@+/, "");
                    const name = String(u.display_name || "").trim();
                    return (
                      <li key={u.user_id}>
                        <button
                          type="button"
                          className="esi-vault-collab__suggest-btn"
                          onClick={() => {
                            setQuery(handle ? `@${handle}` : u.user_id);
                            setSelectedUserId(u.user_id);
                            setSuggestOpen(false);
                          }}
                        >
                          <span className="esi-vault-collab__suggest-handle">@{handle}</span>
                          {name ? (
                            <span className="esi-vault-collab__suggest-name">{name}</span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
            <div>
              <label className="esi-vault-access__label" htmlFor="esi-vault-collab-role">
                Role
              </label>
              <select
                id="esi-vault-collab-role"
                className="esi-vault-access__select"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as CollabRole)}
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="esi-vault-collab__send"
              disabled={sending}
              onClick={() => void sendInvite()}
            >
              {sending ? "Sending…" : "Send invite"}
            </button>
          </div>
        </div>
      ) : null}

      {message ? <p className="esi-vault-collab__msg">{message}</p> : null}
      {error ? <p className="esi-vault-collab__err">{error}</p> : null}

      <ul className="esi-vault-collab__list">
        {collaborators.map((c) => {
          const handle = String(c.handle || "").replace(/^@+/, "");
          const label = handle
            ? `@${handle}`
            : String(c.display_name || "").trim() || c.user_id.slice(0, 8);
          const isSelf = Boolean(currentUserId && c.user_id === currentUserId);
          return (
            <li key={c.user_id} className="esi-vault-collab__row">
              <div className="esi-vault-collab__person">
                <span className="esi-vault-collab__avatar" aria-hidden>
                  {personInitials(label)}
                </span>
                <div className="esi-vault-collab__person-meta">
                  <span className="esi-vault-collab__name">{label}</span>
                  {canManage ? (
                    <select
                      className="esi-vault-access__select esi-vault-collab__role-select"
                      value={c.role}
                      aria-label={`Role for ${label}`}
                      onChange={(e) => void changeRole(c.user_id, e.target.value as CollabRole)}
                    >
                      {ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="esi-vault-collab__role">{productRoleLabel(c.role)}</span>
                  )}
                </div>
              </div>
              <div className="esi-vault-collab__row-actions">
                {!isSelf && handle ? (
                  <Link
                    href={directChainHref(handle)}
                    className="esi-vault-collab__msg-btn"
                    title={`Open direct chain with @${handle}`}
                  >
                    Message
                  </Link>
                ) : null}
                {canManage || isSelf ? (
                  <button
                    type="button"
                    className="esi-vault-collab__remove"
                    onClick={() => void removeCollaborator(c.user_id)}
                  >
                    {isSelf ? "Leave" : "Remove"}
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
        {canManage
          ? pending.map((inv) => (
              <li key={inv.id} className="esi-vault-collab__row">
                <div className="esi-vault-collab__person">
                  <span className="esi-vault-collab__avatar" aria-hidden>
                    {personInitials(inv.email)}
                  </span>
                  <div className="esi-vault-collab__person-meta">
                    <span className="esi-vault-collab__name">{inv.email}</span>
                    <span className="esi-vault-collab__role">pending · {productRoleLabel(inv.role)}</span>
                  </div>
                </div>
                <div className="esi-vault-collab__row-actions">
                  <button
                    type="button"
                    className="esi-vault-collab__msg-btn"
                    onClick={() => void resendInvite(inv.id)}
                  >
                    Resend
                  </button>
                  <button
                    type="button"
                    className="esi-vault-collab__remove"
                    onClick={() => void revokeInvite(inv.id)}
                  >
                    Revoke
                  </button>
                </div>
              </li>
            ))
          : null}
      </ul>
      {!collaborators.length && !pending.length ? (
        <p className="esi-vault-collab__muted">No collaborators yet.</p>
      ) : null}
      {showSelfLeave && !canManage ? (
        <p className="esi-vault-collab__muted">Use Leave next to your name to remove shared access.</p>
      ) : null}
    </div>
  );
}

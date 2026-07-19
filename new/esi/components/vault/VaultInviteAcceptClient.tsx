"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type InvitePreview = {
  project_id: string;
  project_title: string;
  email: string;
  role: string;
  status: string;
  expires_at: string;
};

type FirstClone = {
  project_id: string;
  title: string;
  role: string;
  vault_id: string | null;
  esi_project_url: string;
  open_paths: { web_project: string; web_time_machine: string };
  tips: { desk: string; echo: string; gos: string };
};

export function VaultInviteAcceptClient({
  token,
  signedIn,
  userEmail,
}: {
  token: string;
  signedIn: boolean;
  userEmail: string | null;
}) {
  const [invite, setInvite] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [firstClone, setFirstClone] = useState<FirstClone | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/vault-invites/${encodeURIComponent(token)}`, {
          method: "GET",
          credentials: "include",
        });
        const json = (await res.json().catch(() => ({}))) as {
          invite?: InvitePreview;
          error?: string;
        };
        if (!res.ok) throw new Error(json.error || "Invite not found.");
        if (!cancelled) setInvite(json.invite || null);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Invite not found.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const onAccept = useCallback(async () => {
    setAccepting(true);
    setError(null);
    try {
      const res = await fetch(`/api/vault-invites/${encodeURIComponent(token)}`, {
        method: "POST",
        credentials: "include",
      });
      const json = (await res.json().catch(() => ({}))) as {
        first_clone?: FirstClone;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Could not accept invite.");
      setFirstClone(json.first_clone || null);
      if (json.first_clone) {
        setInvite((prev) => (prev ? { ...prev, status: "accepted" } : prev));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not accept invite.");
    } finally {
      setAccepting(false);
    }
  }, [token]);

  const nextPath = `/vault-invite/${encodeURIComponent(token)}`;
  const loginHref = `/login?next=${encodeURIComponent(nextPath)}`;
  const signupHref = `/signup?next=${encodeURIComponent(nextPath)}`;

  if (loading) {
    return <p style={{ color: "#9a9a9a" }}>Loading invite…</p>;
  }

  if (error && !invite) {
    return (
      <div>
        <p style={{ color: "#f87171" }}>{error}</p>
        <p style={{ marginTop: 16 }}>
          <Link href="/login">Sign in</Link>
        </p>
      </div>
    );
  }

  if (!invite) return null;

  if (firstClone || invite.status === "accepted") {
    const fc = firstClone;
    return (
      <div>
        <h1 style={{ margin: "0 0 8px", fontSize: 28 }}>You&apos;re on the vault</h1>
        <p style={{ color: "#9a9a9a", marginTop: 0 }}>
          {invite.project_title} · {invite.role}
        </p>
        {fc ? (
          <ul style={{ paddingLeft: 18, color: "#d4d4d4", lineHeight: 1.6 }}>
            <li>{fc.tips.desk}</li>
            <li>{fc.tips.echo}</li>
            <li>{fc.tips.gos}</li>
          </ul>
        ) : null}
        <p style={{ marginTop: 24 }}>
          <Link href={fc?.open_paths.web_project || `/projects/${invite.project_id}`}>
            Open vault →
          </Link>
        </p>
      </div>
    );
  }

  if (invite.status !== "pending") {
    return (
      <div>
        <h1 style={{ margin: "0 0 8px", fontSize: 28 }}>Invite unavailable</h1>
        <p style={{ color: "#9a9a9a" }}>This invite is {invite.status}.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 style={{ margin: "0 0 8px", fontSize: 28 }}>Vault invite</h1>
      <p style={{ color: "#d4d4d4", marginTop: 0 }}>
        Collaborate on <strong>{invite.project_title}</strong> as <strong>{invite.role}</strong>.
      </p>
      <p style={{ color: "#9a9a9a", fontSize: 14 }}>
        Invited email: {invite.email}
      </p>
      {error ? <p style={{ color: "#f87171" }}>{error}</p> : null}
      {!signedIn ? (
        <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
          <Link href={loginHref}>Sign in to accept</Link>
          <Link href={signupHref}>Create account</Link>
        </div>
      ) : (
        <div style={{ marginTop: 20 }}>
          {userEmail && userEmail.toLowerCase() !== invite.email.toLowerCase() ? (
            <p style={{ color: "#fbbf24", fontSize: 14 }}>
              You are signed in as {userEmail}. Sign in as {invite.email} to accept.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => void onAccept()}
              disabled={accepting}
              style={{
                background: "#2a2a2a",
                color: "#fff",
                border: "1px solid #3a3a3a",
                padding: "10px 16px",
                borderRadius: 6,
                cursor: accepting ? "wait" : "pointer",
              }}
            >
              {accepting ? "Accepting…" : "Accept invite"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

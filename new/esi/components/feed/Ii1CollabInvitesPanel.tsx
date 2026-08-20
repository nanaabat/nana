"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Invite = {
  id: string;
  inviterHandle?: string;
  sourceCaption?: string;
  createdAt: string;
};

export function Ii1CollabInvitesPanel() {
  const router = useRouter();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/moments/collab-invites", { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (!cancelled) setInvites(Array.isArray(data?.invites) ? data.invites : []);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function respond(inviteId: string, action: "accept" | "decline") {
    setBusyId(inviteId);
    try {
      const res = await fetch("/api/moments/collab-invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, inviteId }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          invite?: { sourceMomentId?: string };
          remakeMomentId?: string;
        };
        setInvites((prev) => prev.filter((i) => i.id !== inviteId));
        const remakeId = data.remakeMomentId;
        if (remakeId) {
          router.push(`/explore?posted=${encodeURIComponent(remakeId)}`);
          router.refresh();
          return;
        }
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  if (invites.length === 0) return null;

  return (
    <section className="ii1-collab-panel" aria-label="Remake invites">
      <h2 className="ii1-collab-panel__title">Remake invites</h2>
      <ul className="ii1-collab-panel__list">
        {invites.map((inv) => (
          <li key={inv.id} className="ii1-collab-panel__item">
            <p>
              <strong>@{inv.inviterHandle ?? "someone"}</strong> invited you to remake
              {inv.sourceCaption ? `: ${inv.sourceCaption.slice(0, 80)}` : ""}
            </p>
            <div className="ii1-collab-panel__actions">
              <button
                type="button"
                className="ii1-process-continue__btn"
                disabled={busyId === inv.id}
                onClick={() => void respond(inv.id, "accept")}
              >
                Accept
              </button>
              <button
                type="button"
                className="ii1-process-continue__btn ii1-process-continue__btn--secondary"
                disabled={busyId === inv.id}
                onClick={() => void respond(inv.id, "decline")}
              >
                Decline
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

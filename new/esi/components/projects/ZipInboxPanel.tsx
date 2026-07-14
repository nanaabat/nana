"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { ZipRequestRow } from "@/lib/db/zips";

type Props = {
  projectId: string;
};

/** Incoming / outgoing Zip requests for the open Time Machine vault. */
export function ZipInboxPanel({ projectId }: Props) {
  const [zips, setZips] = useState<ZipRequestRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/zips`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { zips?: ZipRequestRow[] };
      setZips(json.zips ?? []);
      setError(null);
    } catch {
      setError("Could not load Zips");
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function resolve(zipId: string, status: "accepted" | "declined") {
    setBusyId(zipId);
    try {
      const res = await fetch(`/api/projects/${projectId}/zips/${zipId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not update Zip");
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  const openIncoming = zips.filter((z) => z.parent_project_id === projectId && z.status === "open");
  const openOutgoing = zips.filter((z) => z.child_project_id === projectId && z.status === "open");

  if (openIncoming.length === 0 && openOutgoing.length === 0) return null;

  return (
    <aside className="esi-zip-inbox" aria-label="Zip requests">
      <p className="esi-zip-inbox__title">Zip requests</p>
      {error ? <p className="esi-zip-inbox__err">{error}</p> : null}

      {openIncoming.map((z) => (
        <div key={z.id} className="esi-zip-inbox__row">
          <div>
            <p className="esi-zip-inbox__label">{z.title || "Zip"}</p>
            <p className="esi-zip-inbox__meta">Incoming · waiting for Accept</p>
          </div>
          <div className="esi-zip-inbox__actions">
            <Button
              type="button"
              disabled={busyId === z.id}
              onClick={() => void resolve(z.id, "accepted")}
            >
              Accept
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busyId === z.id}
              onClick={() => void resolve(z.id, "declined")}
            >
              Decline
            </Button>
          </div>
        </div>
      ))}

      {openOutgoing.map((z) => (
        <div key={z.id} className="esi-zip-inbox__row">
          <div>
            <p className="esi-zip-inbox__label">{z.title || "Zip"}</p>
            <p className="esi-zip-inbox__meta">Outgoing · proposed to parent</p>
          </div>
        </div>
      ))}
    </aside>
  );
}

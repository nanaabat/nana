"use client";

import { useCallback, useEffect, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { Ii1LineCard } from "@/components/feed/Ii1LineCard";
import { II1_LINE_COMPOSE_LABEL } from "@/lib/ii1/shipped-lines";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";

type Props = {
  handle: string;
  isOwner: boolean;
  viewerSignedIn: boolean;
};

export function Ii1ProfileLines({ handle, isOwner, viewerSignedIn }: Props) {
  const [lines, setLines] = useState<Ii1ShippedLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = isOwner ? "?includeInactive=1" : "";
      const res = await fetch(
        `/api/ii1/lines/by-handle/${encodeURIComponent(handle)}${q}`,
        { credentials: "include", cache: "no-store" },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not load Lines"));
      setLines((data as { lines?: Ii1ShippedLine[] }).lines ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Lines");
      setLines([]);
    } finally {
      setLoading(false);
    }
  }, [handle, isOwner]);

  useEffect(() => {
    void load();
  }, [load]);

  async function archive(id: string) {
    setArchiving(id);
    try {
      const res = await fetch(`/api/ii1/lines/${encodeURIComponent(id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archive: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not archive"));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not archive");
    } finally {
      setArchiving(null);
    }
  }

  const roots = lines.filter((l) => !l.replyToLineId);

  return (
    <div className="ii1-profile-lines" aria-label="Lines">
      {isOwner && viewerSignedIn ? (
        <div className="ii1-profile-lines__compose">
          <p className="ii1-profile-lines__compose-label">{II1_LINE_COMPOSE_LABEL}</p>
          <Ii1ShipLineComposer variant="inline" onShipped={() => void load()} />
        </div>
      ) : null}

      {loading ? <p className="ii1-profile-lines__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-profile-lines__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && roots.length === 0 ? (
        <p className="ii1-profile-lines__hint">
          {isOwner ? "No Lines yet." : "No active Lines."}
        </p>
      ) : null}

      <ul className="ii1-profile-lines__list">
        {roots.map((line) => (
          <li key={line.id} className="ii1-profile-lines__item">
            <Ii1LineCard
              line={line}
              showMeta={isOwner}
              allowReply={viewerSignedIn}
              onArchive={isOwner && line.active ? archive : undefined}
              archiving={archiving === line.id}
              onChanged={() => void load()}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { formatShippedLineMeta } from "@/lib/ii1/shipped-lines";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";

type Props = {
  handle: string;
  isOwner: boolean;
  viewerSignedIn: boolean;
};

function apiErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const row = data as { error?: unknown; message?: unknown };
  if (typeof row.error === "string" && row.error.trim()) return row.error;
  if (typeof row.message === "string" && row.message.trim()) return row.message;
  return fallback;
}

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

  return (
    <div className="ii1-profile-lines" aria-label="Lines">
      {isOwner && viewerSignedIn ? (
        <Ii1ShipLineComposer variant="inline" onShipped={() => void load()} />
      ) : null}

      {loading ? <p className="ii1-profile-lines__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-profile-lines__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && lines.length === 0 ? (
        <p className="ii1-profile-lines__hint">
          {isOwner ? "No Lines yet." : "No active Lines."}
        </p>
      ) : null}

      <ul className="ii1-profile-lines__list">
        {lines.map((line) => (
          <li
            key={line.id}
            className={`ii1-profile-lines__card${line.active ? "" : " is-inactive"}`}
          >
            <p className="ii1-profile-lines__body">{line.body}</p>
            <div className="ii1-profile-lines__meta">
              <span>{formatShippedLineMeta(line)}</span>
              <time dateTime={line.createdAt}>
                {new Date(line.createdAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </time>
            </div>
            {isOwner && line.active ? (
              <button
                type="button"
                className="ii1-profile-lines__archive"
                disabled={archiving === line.id}
                onClick={() => void archive(line.id)}
              >
                {archiving === line.id ? "…" : "Archive"}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

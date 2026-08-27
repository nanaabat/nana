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

export function Ii1ProfileLines({ handle, isOwner, viewerSignedIn }: Props) {
  const [lines, setLines] = useState<Ii1ShippedLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shipOpen, setShipOpen] = useState(false);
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
      const data = (await res.json().catch(() => ({}))) as {
        lines?: Ii1ShippedLine[];
        message?: string;
      };
      if (!res.ok) throw new Error(data.message || "Could not load Lines");
      setLines(data.lines ?? []);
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
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || "Could not archive");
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
        <div className="ii1-profile-lines__toolbar">
          <button
            type="button"
            className="ii1-profile__btn ii1-profile__btn--primary"
            onClick={() => setShipOpen(true)}
          >
            Ship a Line
          </button>
        </div>
      ) : null}

      {loading ? <p className="ii1-profile-lines__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-profile-lines__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && lines.length === 0 ? (
        <p className="ii1-profile-lines__hint">
          {isOwner
            ? "No Lines yet. Ship a short Line for your profile."
            : "No active Lines."}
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
              <span>·</span>
              <span>{line.visibility === "followers" ? "Followers" : "Public"}</span>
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

      <Ii1ShipLineComposer
        open={shipOpen}
        onClose={() => setShipOpen(false)}
        onShipped={() => void load()}
      />
    </div>
  );
}

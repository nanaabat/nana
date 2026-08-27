"use client";

import { useCallback, useEffect, useState } from "react";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { formatShippedLineMeta } from "@/lib/ii1/shipped-lines";
import {
  parseLineWorkRef,
  readShipLineSeedFromSearch,
  workRefLabel,
} from "@/lib/ii1/line-work-ref";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Props = {
  viewerHandle?: string | null;
  /** Public feed vs only the viewer's Lines. */
  scope?: "feed" | "mine";
};

function peerInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function clearShipQueryParams() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("ship") && !url.searchParams.has("seed")) return;
  url.searchParams.delete("ship");
  url.searchParams.delete("seed");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

function apiErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const row = data as { error?: unknown; message?: unknown };
  if (typeof row.error === "string" && row.error.trim()) return row.error;
  if (typeof row.message === "string" && row.message.trim()) return row.message;
  return fallback;
}

export function Ii1PublicLinesFeed({ viewerHandle, scope = "feed" }: Props) {
  const [lines, setLines] = useState<Ii1ShippedLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seedBody, setSeedBody] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const { openShip, seed } = readShipLineSeedFromSearch(window.location.search);
    if (seed) setSeedBody(seed);
    if (openShip) setSheetOpen(true);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = scope === "mine" ? "scope=mine" : "scope=feed";
      const feedRes = await fetch(`/api/ii1/lines?${q}`, {
        credentials: "include",
        cache: "no-store",
      });
      const feedData = await feedRes.json().catch(() => ({}));
      if (!feedRes.ok) throw new Error(apiErrorMessage(feedData, "Could not load Lines"));
      const rows = (feedData as { lines?: Ii1ShippedLine[] }).lines ?? [];
      setLines(scope === "mine" ? rows.filter((l) => l.active) : rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Lines");
      setLines([]);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div
      className="ii1-line-feed"
      aria-label={scope === "mine" ? "Your Lines" : "Lines"}
    >
      <Ii1ShipLineComposer
        variant="inline"
        seedBody={seedBody}
        placeholder={scope === "mine" ? "Ship a Line…" : "What's on your Line?"}
        onShipped={() => {
          setSeedBody("");
          clearShipQueryParams();
          void load();
        }}
      />

      {loading ? <p className="ii1-line-feed__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-line-feed__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && lines.length === 0 ? (
        <p className="ii1-line-feed__hint">
          {scope === "mine"
            ? "No Lines yet. Ship one above."
            : "No Lines yet. Be the first to Ship."}
        </p>
      ) : null}

      <ul className="ii1-line-feed__list">
        {lines.map((line) => {
          const src = sanitizeAvatarUrl(line.authorAvatarUrl);
          const name = line.authorDisplayName || line.authorHandle || "Someone";
          const handle = line.authorHandle;
          const work = parseLineWorkRef(line.body);
          const displayBody = work?.caption || line.body;
          return (
            <li key={line.id} className="ii1-line-feed__card">
              <button
                type="button"
                className="ii1-line-feed__author"
                onClick={() => {
                  if (handle) {
                    window.location.href = `/u/${encodeURIComponent(handle)}?tab=lines`;
                  }
                }}
                disabled={!handle}
              >
                <span className="ii1-msgs__avatar" aria-hidden>
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" />
                  ) : (
                    <span className="ii1-msgs__avatar-fallback">{peerInitials(name)}</span>
                  )}
                </span>
                <span className="ii1-line-feed__author-meta">
                  <strong>{name}</strong>
                  {handle ? <span>@{handle}</span> : null}
                </span>
              </button>
              {displayBody ? <p className="ii1-line-feed__body">{displayBody}</p> : null}
              {work ? (
                <a className="ii1-line-feed__work" href={work.path}>
                  Open {workRefLabel(work.kind)}
                </a>
              ) : null}
              <div className="ii1-line-feed__meta">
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
            </li>
          );
        })}
      </ul>

      <Ii1ShipLineComposer
        variant="sheet"
        open={sheetOpen}
        seedBody={seedBody}
        onClose={() => {
          setSheetOpen(false);
          clearShipQueryParams();
        }}
        onShipped={() => {
          setSeedBody("");
          clearShipQueryParams();
          setSheetOpen(false);
          void load();
        }}
      />
    </div>
  );
}

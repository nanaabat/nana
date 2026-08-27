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

export function Ii1PublicLinesFeed({ viewerHandle }: Props) {
  const [lines, setLines] = useState<Ii1ShippedLine[]>([]);
  const [friendLines, setFriendLines] = useState<Ii1ShippedLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shipOpen, setShipOpen] = useState(false);
  const [seedBody, setSeedBody] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const { openShip, seed } = readShipLineSeedFromSearch(window.location.search);
    if (seed) setSeedBody(seed);
    if (openShip) setShipOpen(true);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [feedRes, friendsRes] = await Promise.all([
        fetch("/api/ii1/lines?scope=feed", { credentials: "include", cache: "no-store" }),
        fetch("/api/ii1/lines?scope=friends", { credentials: "include", cache: "no-store" }),
      ]);
      const feedData = (await feedRes.json().catch(() => ({}))) as {
        lines?: Ii1ShippedLine[];
        message?: string;
      };
      if (!feedRes.ok) throw new Error(feedData.message || "Could not load Lines");
      setLines(feedData.lines ?? []);

      if (friendsRes.ok) {
        const friendsData = (await friendsRes.json().catch(() => ({}))) as {
          lines?: Ii1ShippedLine[];
        };
        setFriendLines(friendsData.lines ?? []);
      } else {
        setFriendLines([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Lines");
      setLines([]);
      setFriendLines([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="ii1-line-feed" aria-label="Public Lines">
      <div className="ii1-line-feed__toolbar">
        <p className="ii1-line-feed__lede">
          Short text from people you can see. Stays out of the Explore photo feed. Link a Chronicle
          path to critic work from Time Machine.
        </p>
        <button
          type="button"
          className="ii1-profile__btn ii1-profile__btn--primary"
          onClick={() => {
            setSeedBody("");
            setShipOpen(true);
          }}
        >
          Ship a Line
        </button>
      </div>

      {friendLines.length > 0 ? (
        <div className="ii1-msgs__friend-lines" aria-label="Friends' Lines">
          <p className="ii1-line-feed__chips-label">Friends</p>
          <ul className="ii1-msgs__friend-lines-list">
            {friendLines.map((line) => {
              const src = sanitizeAvatarUrl(line.authorAvatarUrl);
              const label = line.authorDisplayName || line.authorHandle || "Line";
              return (
                <li key={line.id}>
                  <button
                    type="button"
                    className="ii1-msgs__friend-chip"
                    title={line.body}
                    onClick={() => {
                      if (line.authorHandle) {
                        window.location.href = `/u/${encodeURIComponent(line.authorHandle)}?tab=lines`;
                      }
                    }}
                  >
                    <span className="ii1-msgs__friend-chip-avatar" aria-hidden>
                      {src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={src} alt="" />
                      ) : (
                        <span>{peerInitials(label)}</span>
                      )}
                    </span>
                    <span className="ii1-msgs__friend-chip-text">{line.body}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {loading ? <p className="ii1-line-feed__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-line-feed__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && lines.length === 0 ? (
        <div className="ii1-line-feed__empty">
          <p className="ii1-line-feed__hint">
            No active Lines yet. Ship a Line to share short text on your profile and here.
          </p>
          <button
            type="button"
            className="ii1-profile__btn"
            onClick={() => {
              setSeedBody("");
              setShipOpen(true);
            }}
          >
            Ship a Line
          </button>
        </div>
      ) : null}

      <ul className="ii1-line-feed__list">
        {lines.map((line) => {
          const src = sanitizeAvatarUrl(line.authorAvatarUrl);
          const name = line.authorDisplayName || line.authorHandle || "Someone";
          const handle = line.authorHandle;
          const mine = Boolean(viewerHandle && handle === viewerHandle);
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
                <span>·</span>
                <span>{line.visibility === "followers" ? "Followers" : "Public"}</span>
                {mine ? (
                  <>
                    <span>·</span>
                    <span>You</span>
                  </>
                ) : null}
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
        open={shipOpen}
        seedBody={seedBody}
        onClose={() => {
          setShipOpen(false);
          clearShipQueryParams();
        }}
        onShipped={() => {
          clearShipQueryParams();
          void load();
        }}
      />
    </div>
  );
}

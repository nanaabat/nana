"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Ii1PostSheet } from "@/components/feed/Ii1PostSheet";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { pinToIi1Post } from "@/lib/morpho/ii1-pins";
import { II1_ASPECT_RATIO, type Ii1Post } from "@/lib/morpho/post-formats";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Props = {
  pins?: Ii1Pin[];
  /** Full posts so a tap opens process, not the profile. */
  posts?: Ii1Post[];
  /** Discover grid: images only, no search field */
  hideSearch?: boolean;
  viewerSignedIn?: boolean;
  viewerHandle?: string | null;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
  /**
   * `masonry` = Explore / Discover pin grid.
   * `chronicle` = timeline rows for Chronicle-oriented search (process over time).
   */
  layout?: "masonry" | "chronicle";
};

type SearchPerson = {
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  tagline?: string;
  /** Newest public post ISO for new-post ring. */
  latestPostAt?: string;
};

function initialsFor(name: string, handle: string): string {
  const source = name.trim() || handle;
  return source
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function PersonAvatar({ person }: { person: SearchPerson }) {
  const src = sanitizeAvatarUrl(person.avatarUrl);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" loading="lazy" decoding="async" />;
  }
  return (
    <span className="ii1-search__person-initials" aria-hidden>
      {initialsFor(person.displayName, person.handle)}
    </span>
  );
}

/** Prefer pin cover media so open never lands on an empty dark stage. */
function postFromPin(pin: Ii1Pin, fromFeed?: Ii1Post): Ii1Post {
  const fromPin = pinToIi1Post(pin);
  if (!fromFeed) return fromPin;
  const mainUrl = fromFeed.main?.url?.trim();
  if (mainUrl) {
    return {
      ...fromFeed,
      main: { ...fromFeed.main, url: mainUrl },
      author: {
        handle: fromFeed.author?.handle || pin.handle,
        displayName: fromFeed.author?.displayName || pin.displayName,
        avatarUrl:
          sanitizeAvatarUrl(fromFeed.author?.avatarUrl) ||
          sanitizeAvatarUrl(pin.avatarUrl) ||
          undefined,
      },
    };
  }
  return {
    ...fromFeed,
    main: fromPin.main,
    mediaKind: fromPin.mediaKind,
    process:
      fromFeed.process?.length && fromFeed.process.some((s) => s.face?.url)
        ? fromFeed.process
        : fromPin.process,
    author: {
      handle: fromFeed.author?.handle || pin.handle,
      displayName: fromFeed.author?.displayName || fromPin.author?.displayName || pin.displayName,
      avatarUrl:
        sanitizeAvatarUrl(fromFeed.author?.avatarUrl) ||
        sanitizeAvatarUrl(pin.avatarUrl) ||
        undefined,
    },
  };
}

const NEW_POST_MS = 24 * 60 * 60 * 1000;

function hasNewPostRing(person: SearchPerson): boolean {
  if (!person.latestPostAt) return false;
  const t = new Date(person.latestPostAt).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t < NEW_POST_MS;
}

type WorldBand =
  | { kind: "pair"; pins: Ii1Pin[]; tallLeft: boolean }
  | { kind: "stack"; pins: Ii1Pin[]; largeLeft: boolean }
  | { kind: "collage"; pins: Ii1Pin[] };

/**
 * Pack pins into a dense cinematic mosaic:
 * asymmetric pairs, 1+2 stacks, and occasional 2x2 collage.
 */
function packWorldBands(pins: Ii1Pin[]): WorldBand[] {
  const bands: WorldBand[] = [];
  let i = 0;
  let cycle = 0;
  while (i < pins.length) {
    const slot = cycle % 5;
    if (slot === 2 && i + 3 <= pins.length) {
      bands.push({ kind: "stack", pins: pins.slice(i, i + 3), largeLeft: true });
      i += 3;
    } else if (slot === 3 && i + 4 <= pins.length) {
      bands.push({ kind: "collage", pins: pins.slice(i, i + 4) });
      i += 4;
    } else if (slot === 4 && i + 3 <= pins.length) {
      bands.push({ kind: "stack", pins: pins.slice(i, i + 3), largeLeft: false });
      i += 3;
    } else {
      const a = pins[i++];
      const b = pins[i++];
      if (a && b) bands.push({ kind: "pair", pins: [a, b], tallLeft: slot === 0 });
      else if (a) bands.push({ kind: "pair", pins: [a], tallLeft: true });
    }
    cycle += 1;
  }
  return bands;
}

function strongSingleAuthorMatch(people: SearchPerson[], pinAuthors: SearchPerson[], query: string): string | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  if (people.length === 1) return people[0].handle;
  if (pinAuthors.length === 1) {
    const author = pinAuthors[0];
    const hay = `${author.handle} ${author.displayName}`.toLowerCase();
    if (hay.includes(q) || q.includes(author.handle.toLowerCase())) return author.handle;
  }
  return null;
}

export function Ii1SearchMasonry({
  pins = [],
  posts = [],
  hideSearch = false,
  layout = "masonry",
  viewerSignedIn = false,
  viewerHandle = null,
  initialLikedIds = [],
  initialSavedIds = [],
  initialRepostedIds = [],
}: Props) {
  const [query, setQuery] = useState("");
  const [barFocused, setBarFocused] = useState(false);
  const [focusHandle, setFocusHandle] = useState<string | null>(null);
  const [people, setPeople] = useState<SearchPerson[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [openPost, setOpenPost] = useState<Ii1Post | null>(null);
  const [likedIds, setLikedIds] = useState(() => new Set(initialLikedIds));
  const [savedIds, setSavedIds] = useState(() => new Set(initialSavedIds));
  const [repostedIds, setRepostedIds] = useState(() => new Set(initialRepostedIds));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        (p.displayName?.toLowerCase().includes(q) ?? false) ||
        (p.caption?.toLowerCase().includes(q) ?? false),
    );
  }, [pins, query]);

  const pinAuthors = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [] as SearchPerson[];
    const byHandle = new Map<string, SearchPerson>();
    for (const p of pins) {
      const hay = `${p.handle} ${p.displayName ?? ""}`.toLowerCase();
      if (!hay.includes(q)) continue;
      if (byHandle.has(p.handle)) continue;
      byHandle.set(p.handle, {
        handle: p.handle,
        displayName: p.displayName || p.handle,
        avatarUrl: p.avatarUrl,
        latestPostAt: p.createdAt,
      });
    }
    return [...byHandle.values()];
  }, [pins, query]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setPeople([]);
      setPeopleLoading(false);
      setFocusHandle(null);
      return;
    }
    let cancelled = false;
    setPeopleLoading(true);
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(
            `/api/explore/users/search?q=${encodeURIComponent(q)}`,
            { credentials: "include" },
          );
          const data = (await res.json().catch(() => ({}))) as {
            users?: Array<{
              handle: string;
              displayName?: string;
              avatarUrl?: string | null;
              tagline?: string;
            }>;
          };
          if (cancelled) return;
          setPeople(
            (data.users ?? []).map((u) => ({
              handle: u.handle,
              displayName: u.displayName || u.handle,
              avatarUrl: u.avatarUrl,
              tagline: u.tagline,
            })),
          );
        } catch {
          if (!cancelled) setPeople([]);
        } finally {
          if (!cancelled) setPeopleLoading(false);
        }
      })();
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query]);

  const mergedPeople = useMemo(() => {
    const byHandle = new Map<string, SearchPerson>();
    for (const p of pinAuthors) byHandle.set(p.handle.toLowerCase(), p);
    for (const p of people) {
      const key = p.handle.toLowerCase();
      const prev = byHandle.get(key);
      byHandle.set(key, prev ? { ...p, latestPostAt: prev.latestPostAt ?? p.latestPostAt } : p);
    }
    return [...byHandle.values()];
  }, [people, pinAuthors]);

  useEffect(() => {
    const match = strongSingleAuthorMatch(mergedPeople, pinAuthors, query);
    if (match) setFocusHandle(match);
  }, [mergedPeople, pinAuthors, query]);

  const showPeople = !hideSearch && query.trim().length > 0;

  const focusPins = useMemo(() => {
    if (!focusHandle) return [] as Ii1Pin[];
    const handle = focusHandle.toLowerCase();
    const source = filtered.length > 0 ? filtered : pins;
    return [...source]
      .filter((p) => p.handle.toLowerCase() === handle)
      .sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });
  }, [focusHandle, filtered, pins]);

  const mosaicPins = useMemo(() => {
    if (layout === "chronicle") return filtered;
    if (focusHandle && focusPins.length > 0) return focusPins;
    return filtered;
  }, [layout, focusHandle, focusPins, filtered]);

  const chronicleSorted = useMemo(() => {
    return [...mosaicPins].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [mosaicPins]);

  const postsById = useMemo(() => {
    const map = new Map<string, Ii1Post>();
    for (const post of posts) map.set(post.id, post);
    return map;
  }, [posts]);

  function openPinPost(pin: Ii1Pin) {
    setOpenPost(postFromPin(pin, postsById.get(pin.id)));
  }

  function engagementPropsFor(postId: string) {
    return {
      liked: likedIds.has(postId),
      saved: savedIds.has(postId),
      reposted: repostedIds.has(postId),
      onLike: (on: boolean) => {
        setLikedIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(postId);
          else next.delete(postId);
          return next;
        });
      },
      onSave: (on: boolean) => {
        setSavedIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(postId);
          else next.delete(postId);
          return next;
        });
      },
      onRepost: (on: boolean) => {
        setRepostedIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(postId);
          else next.delete(postId);
          return next;
        });
      },
    };
  }

  const showFocusSpine = Boolean(focusHandle && focusPins.length > 0 && layout !== "chronicle");

  const worldBands = useMemo(
    () => (layout === "chronicle" || showFocusSpine ? [] : packWorldBands(mosaicPins)),
    [layout, showFocusSpine, mosaicPins],
  );

  const empty =
    (!showPeople || mergedPeople.length === 0) &&
    mosaicPins.length === 0 &&
    !peopleLoading &&
    !showFocusSpine;

  function renderPinTile(pin: Ii1Pin, className = "") {
    return (
      <button
        type="button"
        className={`ii1-world__tile${className ? ` ${className}` : ""}`}
        aria-label={pin.title || `Open work by @${pin.handle}`}
        onClick={() => openPinPost(pin)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pin.src} alt="" loading="lazy" decoding="async" />
      </button>
    );
  }

  function renderChronicleRows(source: Ii1Pin[]) {
    return (
      <div className="ii1-chron-search ii1-chron-search--media" role="list" aria-label="Process">
        {source.map((pin, index) => (
          <article
            key={pin.id}
            className={`ii1-chron-search__row ii1-chron-search__row--${pin.aspect}`}
            role="listitem"
          >
            <div className="ii1-chron-search__spine" aria-hidden>
              <span className="ii1-chron-search__dot" />
              {index < source.length - 1 ? <span className="ii1-chron-search__line" /> : null}
            </div>
            <button
              type="button"
              className="ii1-chron-search__card ii1-chron-search__card--media"
              aria-label={pin.title || `Open process by @${pin.handle}`}
              onClick={() => openPinPost(pin)}
            >
              <span className="ii1-chron-search__thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pin.src}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  style={{ aspectRatio: II1_ASPECT_RATIO[pin.aspect] }}
                />
              </span>
            </button>
          </article>
        ))}
      </div>
    );
  }

  return (
    <section
      className={`ii1-search ii1-search--bleed ii1-search--world-sharp${
        layout === "chronicle" ? " ii1-search--chronicle" : ""
      }${focusHandle ? " ii1-search--focused" : ""}`}
      aria-label={hideSearch ? "Work grid" : layout === "chronicle" ? "Chronicle search" : "Search"}
    >
      {hideSearch ? null : (
        <div
          className={`ii1-search__bar ii1-search__bar--world${barFocused ? " is-focused" : ""}${
            query.trim() ? " has-query" : ""
          }`}
        >
          <div className="ii1-search__bar-shell">
            <span className="ii1-search__icon" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
                <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
            <input
              type="search"
              className="ii1-search__input"
              placeholder="Search the world"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) setFocusHandle(null);
              }}
              onFocus={() => setBarFocused(true)}
              onBlur={() => setBarFocused(false)}
              aria-label="Search the world"
              autoFocus
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {query.trim().length > 0 ? (
              <button
                type="button"
                className="ii1-search__clear"
                aria-label="Clear search"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setQuery("");
                  setFocusHandle(null);
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      )}

      {showPeople && (mergedPeople.length > 0 || peopleLoading) ? (
        <div className="ii1-search__people ii1-search__people--avatars" role="list" aria-label="People">
          {mergedPeople.map((person) => {
            const focused = focusHandle?.toLowerCase() === person.handle.toLowerCase();
            return (
              <button
                key={person.handle}
                type="button"
                role="listitem"
                className={`ii1-search__avatar-btn${
                  hasNewPostRing(person) ? " ii1-search__person--story" : ""
                }${focused ? " is-active" : ""}`}
                aria-label={`@${person.handle}`}
                aria-pressed={focused}
                onClick={() => setFocusHandle(person.handle)}
                onDoubleClick={() => {
                  window.location.assign(`/u/${person.handle}`);
                }}
              >
                <span className="ii1-search__person-avatar">
                  <PersonAvatar person={person} />
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {showFocusSpine ? renderChronicleRows(focusPins) : null}

      {layout === "chronicle" ? (
        renderChronicleRows(chronicleSorted)
      ) : showFocusSpine ? null : (
        <div className="ii1-world" role="list" aria-label="Search world">
          {worldBands.map((band, bi) => {
            const style = { ["--ii1-world-i" as string]: bi } as CSSProperties;
            if (band.kind === "collage") {
              return (
                <div
                  key={`c-${bi}`}
                  className="ii1-world__band ii1-world__band--collage"
                  role="listitem"
                  style={style}
                >
                  <div className="ii1-world__collage">
                    {band.pins.map((pin) => (
                      <div key={pin.id} className="ii1-world__collage-cell">
                        {renderPinTile(pin)}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
            if (band.kind === "stack") {
              const [hero, a, b] = band.pins;
              return (
                <div
                  key={`s-${bi}`}
                  className={`ii1-world__band ii1-world__band--stack${
                    band.largeLeft ? " is-large-left" : " is-large-right"
                  }`}
                  role="listitem"
                  style={style}
                >
                  {hero ? (
                    <div className="ii1-world__cell ii1-world__cell--hero">{renderPinTile(hero)}</div>
                  ) : null}
                  {a ? (
                    <div className="ii1-world__cell ii1-world__cell--stack-a">{renderPinTile(a)}</div>
                  ) : null}
                  {b ? (
                    <div className="ii1-world__cell ii1-world__cell--stack-b">{renderPinTile(b)}</div>
                  ) : null}
                </div>
              );
            }
            return (
              <div
                key={`p-${bi}`}
                className={`ii1-world__band ii1-world__band--pair${
                  band.tallLeft ? " is-tall-left" : " is-tall-right"
                }`}
                role="listitem"
                style={style}
              >
                {band.pins.map((pin, pi) => (
                  <div
                    key={pin.id}
                    className={`ii1-world__cell${
                      (band.tallLeft && pi === 0) || (!band.tallLeft && pi === 1)
                        ? " ii1-world__cell--tall"
                        : " ii1-world__cell--short"
                    }`}
                  >
                    {renderPinTile(pin)}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {empty ? <p className="ii1-search__empty ii1-search__empty--quiet" aria-live="polite" /> : null}

      <Ii1PostSheet
        open={Boolean(openPost)}
        post={openPost}
        onClose={() => setOpenPost(null)}
        engagementProps={engagementPropsFor}
        viewerSignedIn={viewerSignedIn}
        viewerHandle={viewerHandle}
        feedContext="explore"
      />
    </section>
  );
}

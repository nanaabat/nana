"use client";

import { useEffect, useMemo, useState } from "react";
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

/** Horizontal discovery bands (lock-scroll world). */
const BAND_COUNT = 5;
const BAND_FILM_SIZE = 9;
const BAND_MOSAIC_SIZE = 5;
const BAND_COLLAGE_SIZE = 6;
/** Cap trailing masonry so the world stays curated, not the full corpus. */
const MASONRY_CAP = 28;

type BandKind = "film" | "mosaic" | "collage";

type SearchBand = {
  id: string;
  kind: BandKind;
  pins: Ii1Pin[];
};

const BAND_KIND_CYCLE: BandKind[] = ["mosaic", "film", "collage", "film", "mosaic"];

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

function isRenderablePin(pin: Ii1Pin): boolean {
  const src = pin.src?.trim() ?? "";
  if (!src) return false;
  if (src === "about:blank") return false;
  if (/^data:image\/(?:gif|png|jpeg|webp);base64,?$/i.test(src)) return false;
  return true;
}

function takeDiverse(
  pool: Ii1Pin[],
  count: number,
  usedIds: Set<string>,
  softAuthorCap = true,
): Ii1Pin[] {
  const out: Ii1Pin[] = [];
  const authors = new Set<string>();

  for (let stride = 2, pass = 0; out.length < count && pass < 4; pass += 1) {
    for (let offset = 0; offset < pool.length && out.length < count; offset += 1) {
      const index = pass === 0 ? (offset * stride) % pool.length : offset;
      const pin = pool[index];
      if (!pin || usedIds.has(pin.id)) continue;
      const authorKey = pin.handle.toLowerCase();
      if (softAuthorCap && authors.has(authorKey) && out.length < count * 0.55) continue;
      out.push(pin);
      usedIds.add(pin.id);
      authors.add(authorKey);
    }
  }

  for (const pin of pool) {
    if (out.length >= count) break;
    if (usedIds.has(pin.id)) continue;
    out.push(pin);
    usedIds.add(pin.id);
  }

  return out;
}

/**
 * Curate lock-scroll bands + trailing masonry.
 * Strips and masonry never share pins; authors stay diverse; corpus is capped.
 */
function curateSearchWorld(pins: Ii1Pin[]): { bands: SearchBand[]; gridPins: Ii1Pin[] } {
  const usable = pins.filter(isRenderablePin);
  const usedIds = new Set<string>();
  const bands: SearchBand[] = [];

  for (let i = 0; i < BAND_COUNT; i += 1) {
    const kind = BAND_KIND_CYCLE[i % BAND_KIND_CYCLE.length]!;
    const size =
      kind === "film" ? BAND_FILM_SIZE : kind === "mosaic" ? BAND_MOSAIC_SIZE : BAND_COLLAGE_SIZE;
    const slice = takeDiverse(usable, size, usedIds);
    if (slice.length < 2) break;
    bands.push({ id: `band-${i}-${kind}`, kind, pins: slice });
  }

  const remainder = usable.filter((p) => !usedIds.has(p.id));
  const gridPins = takeDiverse(remainder, MASONRY_CAP, usedIds, true);

  return { bands, gridPins };
}

const STRIP_SIZE_CYCLE = ["sm", "md", "lg", "tall", "wide"] as const;
type StripSize = (typeof STRIP_SIZE_CYCLE)[number];

function stripSizeFor(index: number, rowIndex: number): StripSize {
  return STRIP_SIZE_CYCLE[(index + rowIndex * 2) % STRIP_SIZE_CYCLE.length]!;
}

const MASONRY_SPAN_CYCLE = ["", "ii1-search__masonry-item--tall", "ii1-search__masonry-item--wide", ""] as const;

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
  const [focusHandle, setFocusHandle] = useState<string | null>(null);
  const [people, setPeople] = useState<SearchPerson[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [openPost, setOpenPost] = useState<Ii1Post | null>(null);
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const [likedIds, setLikedIds] = useState(() => new Set(initialLikedIds));
  const [savedIds, setSavedIds] = useState(() => new Set(initialSavedIds));
  const [repostedIds, setRepostedIds] = useState(() => new Set(initialRepostedIds));

  const renderablePins = useMemo(() => pins.filter(isRenderablePin), [pins]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return renderablePins;
    return renderablePins.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        (p.displayName?.toLowerCase().includes(q) ?? false) ||
        (p.caption?.toLowerCase().includes(q) ?? false),
    );
  }, [renderablePins, query]);

  const visiblePins = useMemo(
    () => filtered.filter((p) => !brokenIds.has(p.id)),
    [filtered, brokenIds],
  );

  const pinAuthors = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [] as SearchPerson[];
    const byHandle = new Map<string, SearchPerson>();
    for (const p of renderablePins) {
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
  }, [renderablePins, query]);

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
    const source = visiblePins.length > 0 ? visiblePins : renderablePins;
    return [...source]
      .filter((p) => p.handle.toLowerCase() === handle)
      .sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });
  }, [focusHandle, visiblePins, renderablePins]);

  const mosaicPins = useMemo(() => {
    if (layout === "chronicle") return visiblePins;
    if (focusHandle && focusPins.length > 0) return focusPins;
    return visiblePins;
  }, [layout, focusHandle, focusPins, visiblePins]);

  const chronicleSorted = useMemo(() => {
    return [...mosaicPins].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [mosaicPins]);

  const showBrowseLayout = layout === "masonry" && !focusHandle && query.trim().length === 0;

  const { bands, gridPins } = useMemo(() => {
    if (!showBrowseLayout) return { bands: [] as SearchBand[], gridPins: mosaicPins };
    return curateSearchWorld(mosaicPins);
  }, [showBrowseLayout, mosaicPins]);

  const postsById = useMemo(() => {
    const map = new Map<string, Ii1Post>();
    for (const post of posts) map.set(post.id, post);
    return map;
  }, [posts]);

  function openPinPost(pin: Ii1Pin) {
    setOpenPost(postFromPin(pin, postsById.get(pin.id)));
  }

  function markBroken(id: string) {
    setBrokenIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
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

  const empty =
    (!showPeople || mergedPeople.length === 0) &&
    mosaicPins.length === 0 &&
    !peopleLoading &&
    !showFocusSpine;

  function renderPinMedia(pin: Ii1Pin) {
    const isVideo = pin.mediaKind === "video" || /\.(mp4|webm|mov)(\?|$)/i.test(pin.src);
    if (isVideo) {
      return (
        <video
          src={pin.src}
          muted
          playsInline
          loop
          autoPlay
          preload="metadata"
          aria-hidden
          onError={() => markBroken(pin.id)}
        />
      );
    }
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={pin.src}
        alt=""
        loading="lazy"
        decoding="async"
        style={{ aspectRatio: II1_ASPECT_RATIO[pin.aspect] }}
        onError={() => markBroken(pin.id)}
      />
    );
  }

  function renderPinTile(pin: Ii1Pin, className = "") {
    return (
      <button
        type="button"
        className={`ii1-search__tile${className ? ` ${className}` : ""}`}
        aria-label={pin.title || `Open work by @${pin.handle}`}
        onClick={() => openPinPost(pin)}
      >
        {renderPinMedia(pin)}
      </button>
    );
  }

  function renderFilmCells(bandPins: Ii1Pin[], rowIndex: number) {
    return bandPins.map((pin, index) => {
      const size = stripSizeFor(index, rowIndex);
      return (
        <div
          key={pin.id}
          className={`ii1-search__strip-cell ii1-search__strip-cell--${size}`}
          role="listitem"
        >
          {renderPinTile(pin, `ii1-search__tile--strip ii1-search__tile--strip-${size}`)}
        </div>
      );
    });
  }

  function renderMosaicCluster(bandPins: Ii1Pin[], rowIndex: number) {
    const [hero, ...rest] = bandPins;
    if (!hero) return null;
    const stack = rest.slice(0, 2);
    const trail = rest.slice(2);
    return (
      <>
        <div className="ii1-search__mosaic-unit" role="listitem">
          <div className="ii1-search__mosaic-hero">{renderPinTile(hero, "ii1-search__tile--mosaic-hero")}</div>
          {stack.length > 0 ? (
            <div className="ii1-search__mosaic-stack">
              {stack.map((pin) => (
                <div key={pin.id} className="ii1-search__mosaic-stack-cell">
                  {renderPinTile(pin, "ii1-search__tile--mosaic-stack")}
                </div>
              ))}
            </div>
          ) : null}
        </div>
        {renderFilmCells(trail, rowIndex)}
      </>
    );
  }

  function renderCollageCluster(bandPins: Ii1Pin[], rowIndex: number) {
    const quad = bandPins.slice(0, 4);
    const trail = bandPins.slice(4);
    return (
      <>
        {quad.length >= 4 ? (
          <div className="ii1-search__collage-unit" role="listitem">
            {quad.map((pin) => (
              <div key={pin.id} className="ii1-search__collage-cell">
                {renderPinTile(pin, "ii1-search__tile--collage")}
              </div>
            ))}
          </div>
        ) : (
          renderFilmCells(quad, rowIndex)
        )}
        {renderFilmCells(trail, rowIndex + 1)}
      </>
    );
  }

  function renderBand(band: SearchBand, rowIndex: number) {
    return (
      <section
        key={band.id}
        className={`ii1-search__band ii1-search__band--${band.kind}`}
        aria-label={`Discovery row ${rowIndex + 1}`}
      >
        <div
          className="ii1-search__band-track ii1-search__strip"
          role="list"
          aria-label={`Swipe row ${rowIndex + 1}`}
        >
          {band.kind === "mosaic"
            ? renderMosaicCluster(band.pins, rowIndex)
            : band.kind === "collage"
              ? renderCollageCluster(band.pins, rowIndex)
              : renderFilmCells(band.pins, rowIndex)}
        </div>
      </section>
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
                {renderPinMedia(pin)}
              </span>
            </button>
          </article>
        ))}
      </div>
    );
  }

  return (
    <section
      className={`ii1-search ii1-search--bleed ii1-search--world-soft${
        layout === "chronicle" ? " ii1-search--chronicle" : ""
      }${focusHandle ? " ii1-search--focused" : ""}${hideSearch ? "" : " ii1-search--has-chrome"}`}
      aria-label={hideSearch ? "Work grid" : layout === "chronicle" ? "Chronicle search" : "Search"}
    >
      {hideSearch ? null : (
        <>
          <div className="ii1-search__header">
            <div className="ii1-search__bar ii1-search__bar--world">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
                <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                className="ii1-search__input"
                placeholder="Search the world"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (!e.target.value.trim()) setFocusHandle(null);
                }}
                aria-label="Search the world"
              />
              {query.trim().length > 0 ? (
                <button
                  type="button"
                  className="ii1-search__clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    setFocusHandle(null);
                  }}
                >
                  ×
                </button>
              ) : (
                <span className="ii1-search__clear-slot" aria-hidden />
              )}
            </div>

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
          </div>
          {/* Reserves space under fixed phone chrome so tiles never sit under the bar. */}
          <div className="ii1-search__header-spacer" aria-hidden />
        </>
      )}

      {showFocusSpine ? renderChronicleRows(focusPins) : null}

      {layout === "chronicle" ? (
        renderChronicleRows(chronicleSorted)
      ) : showFocusSpine ? null : (
        <>
          {showBrowseLayout && bands.length > 0 ? (
            <div className="ii1-search__world" aria-label="Discovery world">
              {bands.map((band, rowIndex) => renderBand(band, rowIndex))}
            </div>
          ) : null}

          <div className="ii1-search__masonry" role="list" aria-label="Search world">
            {(showBrowseLayout ? gridPins : mosaicPins).map((pin, index) => (
              <div
                key={pin.id}
                className={`ii1-search__masonry-item${MASONRY_SPAN_CYCLE[index % MASONRY_SPAN_CYCLE.length] ? ` ${MASONRY_SPAN_CYCLE[index % MASONRY_SPAN_CYCLE.length]}` : ""}`}
                role="listitem"
              >
                {renderPinTile(pin)}
              </div>
            ))}
          </div>
        </>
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

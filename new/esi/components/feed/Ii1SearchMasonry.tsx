"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ii1PostSheet } from "@/components/feed/Ii1PostSheet";
import { bindSearchCrossScroll } from "@/lib/ii1/search-cross-scroll";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { pinToIi1Post } from "@/lib/morpho/ii1-pins";
import { II1_ASPECT_RATIO, type Ii1Post } from "@/lib/morpho/post-formats";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { rankIi1PinsForSearch } from "@/lib/social/ii1-work-search";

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

type SearchScope = "all" | "profiles" | "posts";

type SearchPerson = {
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  tagline?: string;
  /** Newest public post ISO for new-post ring. */
  latestPostAt?: string;
};

type CrossBand = {
  spine: Ii1Pin;
  branch: Ii1Pin[];
};

/** Branch lengths after each spine cell (0 = spine-only row). Matches cross / branching feel. */
const BRANCH_PATTERN = [0, 11, 7, 3, 0, 0, 9, 5, 2, 0, 12, 6, 4, 0, 8, 1, 0, 10, 5, 3, 0, 7, 0, 14, 4, 0, 6, 2] as const;
/** Cap so the world stays a curated slice, not the full corpus. */
const CROSS_CAP = 120;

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

/** Diverse curated pool: prefer unseen authors early, then fill to cap. */
function curateDiversePins(pins: Ii1Pin[], cap: number): Ii1Pin[] {
  const usable = pins.filter(isRenderablePin);
  if (usable.length === 0) return [];
  const out: Ii1Pin[] = [];
  const seenAuthors = new Set<string>();
  const seenIds = new Set<string>();

  // Pass 1: stride through pool for author diversity (curated, not chronological dump).
  for (let stride = 5, offset = 0; out.length < Math.min(cap, usable.length) && offset < usable.length * 4; offset += 1) {
    const index = (offset * stride + Math.floor(offset / 7)) % usable.length;
    const pin = usable[index];
    if (!pin || seenIds.has(pin.id)) continue;
    const authorKey = pin.handle.toLowerCase();
    if (seenAuthors.has(authorKey) && out.length < cap * 0.62) continue;
    out.push(pin);
    seenIds.add(pin.id);
    seenAuthors.add(authorKey);
  }

  // Pass 2: fill remaining slots without blank gaps.
  for (const pin of usable) {
    if (out.length >= cap) break;
    if (seenIds.has(pin.id)) continue;
    out.push(pin);
    seenIds.add(pin.id);
  }

  return out;
}

/** Vertical spine + horizontal branches (Image 4 cross / branching grid). */
function buildCrossBands(pins: Ii1Pin[]): CrossBand[] {
  const pool = curateDiversePins(pins, CROSS_CAP);
  const bands: CrossBand[] = [];
  let i = 0;
  let patternIdx = 0;

  while (i < pool.length) {
    const spine = pool[i]!;
    i += 1;
    const branchLen = BRANCH_PATTERN[patternIdx % BRANCH_PATTERN.length]!;
    patternIdx += 1;
    const branch: Ii1Pin[] = [];
    for (let b = 0; b < branchLen && i < pool.length; b += 1) {
      branch.push(pool[i]!);
      i += 1;
    }
    bands.push({ spine, branch });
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
  const [scope, setScope] = useState<SearchScope>("all");
  const [focusHandle, setFocusHandle] = useState<string | null>(null);
  const [people, setPeople] = useState<SearchPerson[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [openPost, setOpenPost] = useState<Ii1Post | null>(null);
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const crossRef = useRef<HTMLDivElement>(null);
  const [likedIds, setLikedIds] = useState(() => new Set(initialLikedIds));
  const [savedIds, setSavedIds] = useState(() => new Set(initialSavedIds));
  const [repostedIds, setRepostedIds] = useState(() => new Set(initialRepostedIds));

  const renderablePins = useMemo(() => pins.filter(isRenderablePin), [pins]);

  const filtered = useMemo(
    () => rankIi1PinsForSearch(renderablePins, query),
    [renderablePins, query],
  );

  const visiblePins = useMemo(
    () => filtered.filter((p) => !brokenIds.has(p.id)),
    [filtered, brokenIds],
  );

  const pinAuthors = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@+/, "");
    if (!q) return [] as SearchPerson[];
    const byHandle = new Map<string, SearchPerson>();
    for (const p of renderablePins) {
      const handle = p.handle.toLowerCase();
      const hay = `${handle} ${p.displayName ?? ""}`.toLowerCase();
      if (!hay.includes(q) && !handle.startsWith(q)) continue;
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
      setScope("all");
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

  const hasQuery = query.trim().length > 0;
  const showPeople =
    !hideSearch && hasQuery && (scope === "all" || scope === "profiles");
  const showPostsGrid = !hasQuery || scope === "all" || scope === "posts";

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

  const showCrossLayout = layout === "masonry" && !focusHandle;

  const crossBands = useMemo(() => {
    if (!showCrossLayout) return [] as CrossBand[];
    return buildCrossBands(mosaicPins);
  }, [showCrossLayout, mosaicPins]);

  useEffect(() => {
    if (!showCrossLayout) return;
    const el = crossRef.current;
    if (!el) return;
    return bindSearchCrossScroll(el);
  }, [showCrossLayout, crossBands.length]);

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

  const showFocusSpine = Boolean(
    focusHandle && focusPins.length > 0 && layout !== "chronicle" && showPostsGrid,
  );

  const empty =
    (!showPeople || mergedPeople.length === 0) &&
    (!showPostsGrid || mosaicPins.length === 0) &&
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

  function renderCrossBands(bands: CrossBand[]) {
    return (
      <div ref={crossRef} className="ii1-search__cross" aria-label="Search world">
        {bands.map((band, rowIndex) => {
          const hasBranch = band.branch.length > 0;
          const cells = (
            <>
              <div className="ii1-search__cell ii1-search__cell--spine" role="listitem">
                {renderPinTile(band.spine, "ii1-search__tile--cell")}
              </div>
              {band.branch.map((pin) => (
                <div key={pin.id} className="ii1-search__cell" role="listitem">
                  {renderPinTile(pin, "ii1-search__tile--cell")}
                </div>
              ))}
            </>
          );
          return (
            <div
              key={`band-${band.spine.id}-${rowIndex}`}
              className={`ii1-search__band${hasBranch ? " ii1-search__band--branch" : " ii1-search__band--spine"}`}
              aria-label={hasBranch ? `Row ${rowIndex + 1} branch` : `Row ${rowIndex + 1}`}
            >
              {hasBranch ? (
                <div className="ii1-search__band-track" role="list">
                  {cells}
                </div>
              ) : (
                <div className="ii1-search__band-track ii1-search__band-track--spine" role="list">
                  {cells}
                </div>
              )}
            </div>
          );
        })}
      </div>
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

  function renderPeopleRows() {
    if (!showPeople) return null;
    if (peopleLoading && mergedPeople.length === 0) {
      return <p className="ii1-search__empty">Looking up people…</p>;
    }
    if (mergedPeople.length === 0) return null;
    return (
      <div className="ii1-search__people ii1-search__people-rows" role="list" aria-label="Profiles">
        {mergedPeople.map((person) => {
          const focused = focusHandle?.toLowerCase() === person.handle.toLowerCase();
          return (
            <button
              key={person.handle}
              type="button"
              role="listitem"
              className={`ii1-search__person ii1-search__person--row${
                hasNewPostRing(person) ? " ii1-search__person--story" : ""
              }${focused ? " is-active" : ""}`}
              aria-label={`@${person.handle}`}
              aria-pressed={focused}
              onClick={() => {
                setFocusHandle(person.handle);
                if (scope === "profiles") setScope("posts");
              }}
              onDoubleClick={() => {
                window.location.assign(`/u/${encodeURIComponent(person.handle)}`);
              }}
            >
              <span className="ii1-search__person-avatar">
                <PersonAvatar person={person} />
              </span>
              <span className="ii1-search__person-meta">
                <strong>@{person.handle}</strong>
                <small>{person.displayName || person.handle}</small>
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  const resultCountLabel = (() => {
    if (!hasQuery) return null;
    if (peopleLoading && mergedPeople.length === 0 && mosaicPins.length === 0) return "Searching…";
    const parts: string[] = [];
    if (showPeople && mergedPeople.length > 0) {
      parts.push(`${mergedPeople.length} profile${mergedPeople.length === 1 ? "" : "s"}`);
    }
    if (showPostsGrid && mosaicPins.length > 0) {
      parts.push(`${mosaicPins.length} post${mosaicPins.length === 1 ? "" : "s"}`);
    }
    if (parts.length === 0) return null;
    return parts.join(" · ");
  })();

  return (
    <section
      className={`ii1-search ii1-search--bleed ii1-search--world-cross${
        layout === "chronicle" ? " ii1-search--chronicle" : ""
      }${focusHandle ? " ii1-search--focused" : ""}`}
      aria-label={hideSearch ? "Work grid" : layout === "chronicle" ? "Chronicle search" : "Search"}
    >
      {hideSearch ? null : (
        <div className="ii1-search__header">
          <div className="ii1-search__bar ii1-search__bar--world">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.65" />
              <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square" />
            </svg>
            <input
              type="search"
              className="ii1-search__input"
              placeholder="Search people and posts"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) {
                  setFocusHandle(null);
                  setScope("all");
                }
              }}
              aria-label="Search people and posts"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
            {query.trim().length > 0 ? (
              <button
                type="button"
                className="ii1-search__clear"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setFocusHandle(null);
                  setScope("all");
                }}
              >
                ×
              </button>
            ) : (
              <span className="ii1-search__clear-slot" aria-hidden />
            )}
          </div>

          {hasQuery ? (
            <div className="ii1-search__tabs" role="tablist" aria-label="Search results">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "profiles", label: "Profiles" },
                  { id: "posts", label: "Posts" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={scope === tab.id}
                  className={`ii1-search__tab${scope === tab.id ? " ii1-search__tab--active" : ""}`}
                  onClick={() => setScope(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          {resultCountLabel ? (
            <p className="ii1-search__result-meta" aria-live="polite">
              {resultCountLabel}
            </p>
          ) : null}
        </div>
      )}

      <div className="ii1-search__stage">
        {renderPeopleRows()}

        {showFocusSpine ? renderChronicleRows(focusPins) : null}

        {showPostsGrid ? (
          layout === "chronicle" ? (
            renderChronicleRows(chronicleSorted)
          ) : showFocusSpine ? null : (
            renderCrossBands(crossBands)
          )
        ) : null}

        {empty && hasQuery ? (
          <p className="ii1-search__empty" aria-live="polite">
            {`No matches for "${query.trim()}"`}
          </p>
        ) : null}
        {empty && !hasQuery ? (
          <p className="ii1-search__empty ii1-search__empty--quiet" aria-live="polite" />
        ) : null}
      </div>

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

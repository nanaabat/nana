"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ii1ClientErrorBoundary } from "@/components/explore/Ii1ClientErrorBoundary";
import { Ii1PostSheet } from "@/components/feed/Ii1PostSheet";
import { Ii1SearchFloatingDock, type SearchScope } from "@/components/feed/Ii1SearchFloatingDock";
import { fetchExploreSearchLines } from "@/lib/explore/search-feed-client";
import { searchTileToPin } from "@/lib/explore/search-flatten";
import { isSearchGridCoverUrl } from "@/lib/media/moment-media-ref";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { pinToIi1Post } from "@/lib/morpho/ii1-pins";
import { postsToSearchMediaPins, searchPinPostId } from "@/lib/morpho/posts-to-search-pins";
import { II1_ASPECT_RATIO, type Ii1Post } from "@/lib/morpho/post-formats";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { mainProfileHref } from "@/lib/ii1/line-profile";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { markVaultOpenedFrom } from "@/lib/navigation/vault-return";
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
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  /** First-page fetch in progress: keep the dock mounted and show grid skeletons. */
  bootLoading?: boolean;
  feedError?: string | null;
  onRetry?: () => void;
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

type SearchVault = {
  id: string;
  title: string;
  slug: string;
  owner_handle: string;
  cover_preview_url?: string | null;
  state_count: number;
};

const GRID_COLUMNS = 3;
const SEARCH_RETURN_KEY = "esi-ii1-search";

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

function isLinePin(pin: Ii1Pin): boolean {
  return pin.id.startsWith("line:");
}

function lineIdFromPin(pin: Ii1Pin): string {
  return pin.id.slice("line:".length);
}

function isRenderablePin(pin: Ii1Pin): boolean {
  return isSearchGridCoverUrl(pin.src);
}

/** Chunk pins into full rows (no placeholder cells). */
function buildDenseGridRows(pins: Ii1Pin[], columns = GRID_COLUMNS): Ii1Pin[][] {
  const rows: Ii1Pin[][] = [];
  for (let i = 0; i < pins.length; i += columns) {
    rows.push(pins.slice(i, i + columns));
  }
  return rows;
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
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  bootLoading = false,
  feedError = null,
  onRetry,
}: Props) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [focusHandle, setFocusHandle] = useState<string | null>(null);
  const [people, setPeople] = useState<SearchPerson[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [vaultHits, setVaultHits] = useState<SearchVault[]>([]);
  const [vaultsLoading, setVaultsLoading] = useState(false);
  const [linePins, setLinePins] = useState<Ii1Pin[]>([]);
  const [linesLoading, setLinesLoading] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [openPost, setOpenPost] = useState<Ii1Post | null>(null);
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const [dockExpanded, setDockExpanded] = useState(false);
  const [likedIds, setLikedIds] = useState(() => new Set(initialLikedIds));
  const [savedIds, setSavedIds] = useState(() => new Set(initialSavedIds));
  const [repostedIds, setRepostedIds] = useState(() => new Set(initialRepostedIds));
  const searchRestored = useRef(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SEARCH_RETURN_KEY);
      const saved = raw ? (JSON.parse(raw) as { query?: string; scope?: SearchScope }) : null;
      if (saved?.query) setQuery(saved.query);
      if (saved?.scope) setScope(saved.scope);
    } catch {
      /* private mode */
    }
    searchRestored.current = true;
  }, []);

  useEffect(() => {
    if (!searchRestored.current) return;
    try {
      sessionStorage.setItem(SEARCH_RETURN_KEY, JSON.stringify({ query, scope }));
    } catch {
      /* private mode */
    }
  }, [query, scope]);

  useEffect(() => {
    if (!hasMore || !onLoadMore || query.trim().length > 0) return;
    const node = loadMoreRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) onLoadMore();
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore, query]);

  const sourcePins = useMemo(() => {
    try {
      return postsToSearchMediaPins(posts, pins.filter(isRenderablePin));
    } catch {
      return pins.filter(isRenderablePin);
    }
  }, [posts, pins]);

  const renderablePins = useMemo(() => sourcePins.filter(isRenderablePin), [sourcePins]);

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
      setVaultHits([]);
      setVaultsLoading(false);
      setLinePins([]);
      setLinesLoading(false);
      setFocusHandle(null);
      setScope("all");
      return;
    }
    let cancelled = false;
    setPeopleLoading(true);
    setVaultsLoading(true);
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const [usersRes, vvRes] = await Promise.all([
            fetch(`/api/explore/users/search?q=${encodeURIComponent(q)}`, {
              credentials: "include",
            }),
            fetch(`/api/vaultverse/search?q=${encodeURIComponent(q)}`, {
              credentials: "include",
            }),
          ]);
          const usersData = (await usersRes.json().catch(() => ({}))) as {
            users?: Array<{
              handle: string;
              displayName?: string;
              avatarUrl?: string | null;
              tagline?: string;
            }>;
          };
          const vvData = (await vvRes.json().catch(() => ({}))) as {
            users?: Array<{
              handle: string;
              displayName?: string;
              avatarUrl?: string | null;
              tagline?: string;
            }>;
            vaults?: SearchVault[];
          };
          if (cancelled) return;
          const fromUsers = (usersData.users ?? []).map((u) => ({
            handle: u.handle,
            displayName: u.displayName || u.handle,
            avatarUrl: u.avatarUrl,
            tagline: u.tagline,
          }));
          const fromVv = (vvData.users ?? []).map((u) => ({
            handle: u.handle,
            displayName: u.displayName || u.handle,
            avatarUrl: u.avatarUrl,
            tagline: u.tagline,
          }));
          const byHandle = new Map<string, SearchPerson>();
          for (const p of [...fromVv, ...fromUsers]) {
            if (!byHandle.has(p.handle.toLowerCase())) byHandle.set(p.handle.toLowerCase(), p);
          }
          setPeople([...byHandle.values()]);
          setVaultHits(Array.isArray(vvData.vaults) ? vvData.vaults.slice(0, 12) : []);
        } catch {
          if (!cancelled) {
            setPeople([]);
            setVaultHits([]);
          }
        } finally {
          if (!cancelled) {
            setPeopleLoading(false);
            setVaultsLoading(false);
          }
        }
      })();
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 1 || (scope !== "all" && scope !== "lines")) {
      setLinePins([]);
      setLinesLoading(false);
      return;
    }
    let cancelled = false;
    setLinesLoading(true);
    const t = window.setTimeout(() => {
      void (async () => {
        const result = await fetchExploreSearchLines({ q });
        if (cancelled) return;
        if (!result.ok) {
          setLinePins([]);
          setLinesLoading(false);
          return;
        }
        setLinePins(result.data.tiles.map(searchTileToPin).filter(isRenderablePin));
        setLinesLoading(false);
      })();
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query, scope]);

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
  const showLinesGrid = hasQuery && (scope === "all" || scope === "lines");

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
    if (showLinesGrid && scope === "lines") {
      return linePins.filter((p) => !brokenIds.has(p.id));
    }
    if (showLinesGrid && scope === "all") {
      const postIds = new Set(visiblePins.map((p) => p.id));
      const extraLines = linePins.filter((p) => !postIds.has(p.id) && !brokenIds.has(p.id));
      return [...visiblePins, ...extraLines];
    }
    return visiblePins;
  }, [layout, focusHandle, focusPins, visiblePins, showLinesGrid, scope, linePins, brokenIds]);

  const chronicleSorted = useMemo(() => {
    return [...mosaicPins].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [mosaicPins]);

  const showDenseGrid = layout === "masonry" && !focusHandle;

  const gridRows = useMemo(() => {
    if (!showDenseGrid) return [] as Ii1Pin[][];
    return buildDenseGridRows(mosaicPins);
  }, [showDenseGrid, mosaicPins]);

  const postsById = useMemo(() => {
    const map = new Map<string, Ii1Post>();
    for (const post of posts) map.set(post.id, post);
    return map;
  }, [posts]);

  function openPinPost(pin: Ii1Pin) {
    if (isLinePin(pin)) {
      window.location.assign(`/explore/line/l/${encodeURIComponent(lineIdFromPin(pin))}`);
      return;
    }
    const postId = searchPinPostId(pin);
    setOpenPost(postFromPin(pin, postsById.get(postId)));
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
    focusHandle && focusPins.length > 0 && layout !== "chronicle" && showPostsGrid && scope !== "lines",
  );

  const gridShown = showPostsGrid || showLinesGrid;
  const gridEmpty = !gridShown || mosaicPins.length === 0;
  const peopleEmpty = !showPeople || mergedPeople.length === 0;
  const vaultsEmpty = !hasQuery || vaultHits.length === 0;
  const empty =
    peopleEmpty &&
    vaultsEmpty &&
    gridEmpty &&
    !peopleLoading &&
    !vaultsLoading &&
    !linesLoading &&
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

  function renderDenseGrid(rows: Ii1Pin[][]) {
    return (
      <div className="ii1-search__grid" aria-label="Search world">
        {rows.map((row, rowIndex) => (
          <div key={`row-${rowIndex}`} className="ii1-search__grid-row" role="list">
            {row.map((pin) => (
              <div key={pin.id} className="ii1-search__cell" role="listitem">
                {renderPinTile(pin, "ii1-search__tile--cell")}
              </div>
            ))}
          </div>
        ))}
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
                window.location.assign(mainProfileHref(person.handle));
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
    if (
      (peopleLoading || vaultsLoading || linesLoading) &&
      mergedPeople.length === 0 &&
      vaultHits.length === 0 &&
      mosaicPins.length === 0
    ) {
      return "Searching…";
    }
    const parts: string[] = [];
    if (showPeople && mergedPeople.length > 0) {
      parts.push(`${mergedPeople.length} profile${mergedPeople.length === 1 ? "" : "s"}`);
    }
    if (vaultHits.length > 0) {
      parts.push(`${vaultHits.length} vault${vaultHits.length === 1 ? "" : "s"}`);
    }
    if (gridShown && mosaicPins.length > 0) {
      const lineCount = mosaicPins.filter(isLinePin).length;
      const postCount = mosaicPins.length - lineCount;
      if (postCount > 0) parts.push(`${postCount} post${postCount === 1 ? "" : "s"}`);
      if (lineCount > 0) parts.push(`${lineCount} Line${lineCount === 1 ? "" : "s"}`);
    }
    if (parts.length === 0) return null;
    return parts.join(" · ");
  })();

  function renderVaultHits() {
    if (!hasQuery || vaultHits.length === 0) return null;
    return (
      <div className="ii1-search__vaults" aria-label="Vaults">
        <p className="ii1-search__vaults-label">Vaults</p>
        <div className="ii1-search__vault-pills">
          {vaultHits.map((v) => (
            <a
              key={v.id}
              href={publicVaultDetailsHref({
                handle: v.owner_handle,
                vaultId: v.id,
                slug: v.slug,
                visibility: "public",
              })}
              className="ii1-search__vault-pill"
              onClick={markVaultOpenedFrom}
            >
              <span className="ii1-search__vault-pill-cover">
                {v.cover_preview_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={v.cover_preview_url} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span className="ii1-search__vault-pill-empty">Seal</span>
                )}
              </span>
              <span className="ii1-search__vault-pill-title">{v.title}</span>
              <span className="ii1-search__vault-pill-meta">@{v.owner_handle}</span>
            </a>
          ))}
        </div>
      </div>
    );
  }

  function clearSearch() {
    setQuery("");
    setFocusHandle(null);
    setScope("all");
    setDockExpanded(false);
  }

  const showFloatingDock = !hideSearch;
  const showBootSkeleton = bootLoading && !hasQuery && mosaicPins.length === 0;

  function renderSkeletonGrid() {
    return (
      <div className="ii1-search__grid" aria-hidden>
        {Array.from({ length: 4 }, (_, row) => (
          <div key={row} className="ii1-search__grid-row">
            {Array.from({ length: 3 }, (_, cell) => (
              <div key={cell} className="ii1-search__cell">
                <div className="ii1-search__tile ii1-search__tile--skeleton" />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <section
      className={`ii1-search ii1-search--bleed ii1-search--world-cross${
        layout === "chronicle" ? " ii1-search--chronicle" : ""
      }${focusHandle ? " ii1-search--focused" : ""}${showFloatingDock ? " ii1-search--floating-dock" : ""}`}
      aria-label={hideSearch ? "Work grid" : layout === "chronicle" ? "Chronicle search" : "Search"}
    >
      {showFloatingDock ? (
        <Ii1ClientErrorBoundary
          label="Search dock"
          fallback={
            <div className="ii1-search-dock is-edge-bottom" role="search">
              <span className="ii1-search-dock__hint">Search people, posts, and Lines</span>
            </div>
          }
        >
          <Ii1SearchFloatingDock
            query={query}
            onQueryChange={(value) => {
              setQuery(value);
              if (!value.trim()) {
                setFocusHandle(null);
                setScope("all");
              }
            }}
            onClear={clearSearch}
            scope={scope}
            onScopeChange={setScope}
            hasQuery={hasQuery}
            expanded={dockExpanded}
            onExpandedChange={setDockExpanded}
            resultCountLabel={resultCountLabel}
          />
        </Ii1ClientErrorBoundary>
      ) : null}

      <div className="ii1-search__stage">
        {feedError ? (
          <p className="ii1-search__empty" role="alert">
            {feedError}.{" "}
            {onRetry ? (
              <button type="button" className="ii1-search__retry" onClick={onRetry}>
                Try again
              </button>
            ) : null}
          </p>
        ) : null}

        {renderPeopleRows()}

        {renderVaultHits()}

        {showFocusSpine ? renderChronicleRows(focusPins) : null}

        {showBootSkeleton ? (
          renderSkeletonGrid()
        ) : gridShown ? (
          layout === "chronicle" ? (
            renderChronicleRows(chronicleSorted)
          ) : showFocusSpine ? null : (
            renderDenseGrid(gridRows)
          )
        ) : null}

        {empty && hasQuery && !bootLoading ? (
          <p className="ii1-search__empty" aria-live="polite">
            {`No matches for "${query.trim()}"`}
          </p>
        ) : null}
        {empty && !hasQuery && !bootLoading && !feedError ? (
          <p className="ii1-search__empty ii1-search__empty--quiet" aria-live="polite" />
        ) : null}

        {!hasQuery && hasMore ? (
          <div ref={loadMoreRef} className="ii1-search__load-more" aria-hidden>
            {loadingMore ? "Loading more…" : ""}
          </div>
        ) : null}
      </div>

      <Ii1ClientErrorBoundary label="Post preview" fallback={null}>
        <Ii1PostSheet
          open={Boolean(openPost)}
          post={openPost}
          onClose={() => setOpenPost(null)}
          engagementProps={engagementPropsFor}
          viewerSignedIn={viewerSignedIn}
          viewerHandle={viewerHandle}
          feedContext="explore"
        />
      </Ii1ClientErrorBoundary>
    </section>
  );
}

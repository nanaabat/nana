"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Ii1ProcessViewer } from "@/components/feed/Ii1ProcessViewer";
import { Ii1AnimatedMark } from "@/components/brand/Ii1AnimatedMark";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { pinToIi1Post } from "@/lib/morpho/ii1-pins";
import { II1_ASPECT_RATIO, type Ii1Post } from "@/lib/morpho/post-formats";
import { onHardNavClick } from "@/lib/nav/hard-navigate";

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
};

function relativeWhen(iso?: string): string | null {
  if (!iso) return null;
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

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
  if (person.avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={person.avatarUrl} alt="" />;
  }
  return (
    <span className="ii1-search__person-initials" aria-hidden>
      {initialsFor(person.displayName, person.handle)}
    </span>
  );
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

  const chronicleSorted = useMemo(() => {
    if (layout !== "chronicle") return filtered;
    return [...filtered].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [filtered, layout]);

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
      });
    }
    return Array.from(byHandle.values());
  }, [pins, query]);

  useEffect(() => {
    if (hideSearch) return;
    const q = query.trim();
    if (q.length < 1) {
      setPeople([]);
      setPeopleLoading(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setPeopleLoading(true);
      try {
        const res = await fetch(`/api/explore/users/search?q=${encodeURIComponent(q)}`, {
          credentials: "same-origin",
        });
        const data = (await res.json().catch(() => null)) as {
          users?: Array<{
            handle: string;
            displayName: string;
            avatarUrl?: string | null;
            tagline?: string;
          }>;
        } | null;
        if (cancelled) return;
        const fromApi: SearchPerson[] = (data?.users ?? []).map((u) => ({
          handle: u.handle,
          displayName: u.displayName || u.handle,
          avatarUrl: u.avatarUrl,
          tagline: u.tagline,
        }));
        setPeople(fromApi);
      } catch {
        if (!cancelled) setPeople([]);
      } finally {
        if (!cancelled) setPeopleLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, hideSearch]);

  const mergedPeople = useMemo(() => {
    const byHandle = new Map<string, SearchPerson>();
    for (const p of people) byHandle.set(p.handle.toLowerCase(), p);
    for (const p of pinAuthors) {
      const key = p.handle.toLowerCase();
      if (!byHandle.has(key)) byHandle.set(key, p);
    }
    return Array.from(byHandle.values());
  }, [people, pinAuthors]);

  const showPeople = !hideSearch && query.trim().length > 0;

  const postsById = useMemo(() => {
    const map = new Map<string, Ii1Post>();
    for (const post of posts) map.set(post.id, post);
    return map;
  }, [posts]);

  function openPinProcess(pin: Ii1Pin) {
    setOpenPost(postsById.get(pin.id) ?? pinToIi1Post(pin));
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

  const empty =
    (!showPeople || mergedPeople.length === 0) &&
    (layout === "chronicle" ? chronicleSorted : filtered).length === 0 &&
    !peopleLoading;

  const workLabel = layout === "chronicle" ? "Process" : "Work";

  return (
    <section
      className={`ii1-search${layout === "chronicle" ? " ii1-search--chronicle" : ""}`}
      aria-label={hideSearch ? "Work grid" : layout === "chronicle" ? "Chronicle search" : "Search"}
    >
      {hideSearch ? null : (
        <div className="ii1-search__bar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
            <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            className="ii1-search__input"
            placeholder={
              layout === "chronicle"
                ? "Search process, vaults, and people…"
                : "Search people and work…"
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={layout === "chronicle" ? "Search process and people" : "Search people and work"}
            autoFocus
          />
        </div>
      )}

      {layout !== "chronicle" && !hideSearch ? (
        <p className="ii1-search__crisp-lede">
          People on top. Work below in a dense visual grid.
        </p>
      ) : null}

      {layout === "chronicle" && !hideSearch ? (
        <p className="ii1-search__chronicle-lede">
          Chronicle view: process over time, not an explore grid.
        </p>
      ) : null}

      {showPeople && (mergedPeople.length > 0 || peopleLoading) ? (
        <div className="ii1-search__people ii1-search__people--list">
          <p className="ii1-search__section-label">People</p>
          <div className="ii1-search__people-rows">
            {mergedPeople.map((person) => (
              <Link
                key={person.handle}
                href={`/u/${person.handle}`}
                className="ii1-search__person ii1-search__person--row"
                onClick={(e) => onHardNavClick(`/u/${person.handle}`, e)}
              >
                <span className="ii1-search__person-avatar">
                  <PersonAvatar person={person} />
                </span>
                <span className="ii1-search__person-meta">
                  <strong>{person.displayName || person.handle}</strong>
                  <small>
                    @{person.handle}
                    {person.tagline ? ` · ${person.tagline}` : ""}
                  </small>
                </span>
              </Link>
            ))}
          </div>
          {peopleLoading && mergedPeople.length === 0 ? (
            <p className="ii1-search__meta">Finding people…</p>
          ) : null}
        </div>
      ) : null}

      {(layout === "chronicle" ? chronicleSorted : filtered).length > 0 &&
      showPeople &&
      mergedPeople.length > 0 ? (
        <p className="ii1-search__section-label">{workLabel}</p>
      ) : null}

      {layout === "chronicle" ? (
        <div className="ii1-chron-search" role="list" aria-label="Chronicle process">
          {chronicleSorted.map((pin, index) => {
            const when = relativeWhen(pin.createdAt);
            return (
              <article
                key={pin.id}
                className={`ii1-chron-search__row ii1-chron-search__row--${pin.aspect}`}
                role="listitem"
              >
                <div className="ii1-chron-search__spine" aria-hidden>
                  <span className="ii1-chron-search__dot" />
                  {index < chronicleSorted.length - 1 ? (
                    <span className="ii1-chron-search__line" />
                  ) : null}
                </div>
                <button
                  type="button"
                  className="ii1-chron-search__card"
                  aria-label={pin.title || `Open process by @${pin.handle}`}
                  onClick={() => openPinProcess(pin)}
                >
                  <span className="ii1-chron-search__thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pin.src}
                      alt=""
                      style={{ aspectRatio: II1_ASPECT_RATIO[pin.aspect] }}
                    />
                  </span>
                  <span className="ii1-chron-search__body">
                    <span className="ii1-chron-search__mark">
                      <Ii1AnimatedMark mode="still" className="ii1-chron-search__mark-live" />
                    </span>
                    <strong className="ii1-chron-search__title">
                      {pin.title || "Process"}
                    </strong>
                    <span className="ii1-chron-search__meta">
                      @{pin.handle}
                      {when ? ` · ${when}` : ""}
                      {pin.projectId ? " · Vault" : ""}
                    </span>
                    {pin.caption && pin.caption !== pin.title ? (
                      <span className="ii1-chron-search__caption">{pin.caption}</span>
                    ) : null}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="ii1-masonry ii1-masonry--crisp" role="list" aria-label="Work">
          {filtered.map((pin) => (
            <article key={pin.id} className={`ii1-pin ii1-pin--crisp ii1-pin--${pin.aspect}`} role="listitem">
              <button
                type="button"
                className="ii1-pin__media"
                aria-label={pin.title || `Open work by @${pin.handle}`}
                onClick={() => openPinProcess(pin)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pin.src}
                  alt=""
                  style={{ aspectRatio: II1_ASPECT_RATIO[pin.aspect] }}
                />
                <span className="ii1-pin__crisp-veil" aria-hidden />
                <span className="ii1-pin__crisp-meta">
                  <strong>@{pin.handle}</strong>
                  {pin.projectId ? <small>Vault</small> : null}
                </span>
              </button>
            </article>
          ))}
        </div>
      )}

      {empty ? (
        <p className="ii1-search__empty">
          {pins.length === 0 && query.trim().length === 0
            ? "No public work yet."
            : "No matches."}
        </p>
      ) : null}

      <Ii1ProcessViewer
        open={Boolean(openPost)}
        seedPost={openPost}
        onClose={() => setOpenPost(null)}
        viewerSignedIn={viewerSignedIn}
        viewerHandle={viewerHandle}
        engagementProps={(postId) => engagementPropsFor(postId)}
      />
    </section>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { fetchExploreSearchLines } from "@/lib/explore/search-feed-client";
import { Ii1LineCard } from "@/components/feed/Ii1LineCard";
import { TimeMachineMark } from "@/components/feed/TimeMachineMark";
import {
  II1_LINE_WORLDS_EMPTY,
  II1_LINE_WORLDS_MODES,
  II1_LINE_WORLDS_PILLS_LABEL,
  II1_LINE_WORLDS_SCRUBBER,
  II1_LINE_WORLDS_SEARCH_PLACEHOLDER,
  II1_LINE_WORLDS_TAGLINE,
  freezeWorldsMachineBuckets,
  lineMatchesWorldTopic,
  parseLineWorldMode,
  sortLinesByWorldHeat,
  worldsBucketAnchorId,
  type LineWorldBucket,
  type LineWorldBucketId,
  type LineWorldModeId,
} from "@/lib/ii1/line-worlds";

type Props = {
  viewerHandle?: string | null;
  active?: boolean;
};

/**
 * Worlds: Line search / explore surface (Explore, Trending, Pills, Sports, Entertainment).
 */
export function Ii1LineWorldsFeed({ viewerHandle, active: _active = true }: Props) {
  const [lines, setLines] = useState<Ii1ShippedLine[]>([]);
  const [searchLines, setSearchLines] = useState<Ii1ShippedLine[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<LineWorldModeId>("explore");
  const [pillsSnap, setPillsSnap] = useState<LineWorldBucket[] | null>(null);
  const [openPillId, setOpenPillId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ii1/lines?scope=worlds&limit=48", {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not load Worlds"));
      const next = (data as { lines?: Ii1ShippedLine[] }).lines ?? [];
      setLines(next);
      setPillsSnap(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Worlds");
      setLines([]);
      setPillsSnap(null);
    } finally {
      setLoading(false);
      setHydrated(true);
    }
  }, []);

  // Hydrate once when mounted (even while CSS-hidden) so Worlds dock hops are 0s.
  useEffect(() => {
    if (hydrated) return;
    void load();
  }, [hydrated, load]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(query.trim()), 280);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!debouncedQ) {
      setSearchLines([]);
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    const ctrl = new AbortController();
    setSearchLoading(true);
    void (async () => {
      const result = await fetchExploreSearchLines({
        q: debouncedQ,
        limit: 24,
        signal: ctrl.signal,
      });
      if (cancelled) return;
      if (!result.ok) {
        setSearchLines([]);
        setSearchLoading(false);
        return;
      }
      setSearchLines(result.data.lines ?? []);
      setSearchLoading(false);
    })();
    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [debouncedQ]);

  const trending = useMemo(() => sortLinesByWorldHeat(lines).slice(0, 24), [lines]);
  const explore = useMemo(() => lines.slice(0, 32), [lines]);
  const sports = useMemo(
    () => sortLinesByWorldHeat(lines.filter((l) => lineMatchesWorldTopic(l, "sports"))).slice(0, 24),
    [lines],
  );
  const entertainment = useMemo(
    () =>
      sortLinesByWorldHeat(lines.filter((l) => lineMatchesWorldTopic(l, "entertainment"))).slice(
        0,
        24,
      ),
    [lines],
  );

  useEffect(() => {
    if (mode !== "pills" || pillsSnap) return;
    if (!lines.length) {
      setPillsSnap([]);
      return;
    }
    setPillsSnap(freezeWorldsMachineBuckets(lines));
  }, [mode, lines, pillsSnap]);

  const buckets = pillsSnap ?? [];
  const scrubberIds = useMemo(() => new Set(buckets.map((b) => b.id)), [buckets]);
  const searching = debouncedQ.length > 0;

  function jumpBucket(id: LineWorldBucketId) {
    if (mode !== "pills") setMode("pills");
    window.requestAnimationFrame(() => {
      document
        .getElementById(worldsBucketAnchorId(id))
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function selectMode(next: LineWorldModeId) {
    setMode(parseLineWorldMode(next));
  }

  const modeLines =
    mode === "trending"
      ? trending
      : mode === "sports"
        ? sports
        : mode === "entertainment"
          ? entertainment
          : explore;

  const showRank = mode === "trending" && !searching;
  const emptyTopic =
    !searching &&
    !loading &&
    !error &&
    (mode === "sports" || mode === "entertainment") &&
    modeLines.length === 0;

  return (
    <div className="ii1-line-worlds" aria-label="Worlds">
      <header className="ii1-line-worlds__head">
        <p className="ii1-line-worlds__tag">{II1_LINE_WORLDS_TAGLINE}</p>
        <label className="ii1-line-worlds__search">
          <span className="sr-only">{II1_LINE_WORLDS_SEARCH_PLACEHOLDER}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={II1_LINE_WORLDS_SEARCH_PLACEHOLDER}
            autoComplete="off"
            enterKeyHint="search"
          />
          {query ? (
            <button
              type="button"
              className="ii1-line-worlds__search-clear"
              aria-label="Clear search"
              onClick={() => setQuery("")}
            >
              Clear
            </button>
          ) : null}
        </label>
        <div className="ii1-line-worlds__modes" role="tablist" aria-label="Worlds mode">
          {II1_LINE_WORLDS_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className={`ii1-line-worlds__mode${mode === m.id ? " is-on" : ""}`}
              onClick={() => selectMode(m.id)}
            >
              {m.id === "pills" ? II1_LINE_WORLDS_PILLS_LABEL : m.label}
            </button>
          ))}
        </div>
      </header>

      {mode === "pills" && !searching && scrubberIds.size > 0 ? (
        <nav className="ii1-line-worlds__scrubber" aria-label="Jump eras">
          {II1_LINE_WORLDS_SCRUBBER.map((tick) => {
            const available = scrubberIds.has(tick.id);
            return (
              <button
                key={tick.id}
                type="button"
                className="ii1-line-worlds__scrub"
                disabled={!available}
                onClick={() => jumpBucket(tick.id)}
              >
                {tick.label}
              </button>
            );
          })}
        </nav>
      ) : null}

      {loading && lines.length === 0 ? <p className="ii1-line-feed__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-line-feed__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && !searching && lines.length === 0 ? (
        <p className="ii1-line-feed__hint">{II1_LINE_WORLDS_EMPTY}</p>
      ) : null}
      {emptyTopic ? (
        <p className="ii1-line-feed__hint">
          No {mode === "sports" ? "Sports" : "Entertainment"} Lines yet. Try Explore or search.
        </p>
      ) : null}

      {searching ? (
        <>
          {searchLoading ? <p className="ii1-line-feed__hint">Searching…</p> : null}
          {!searchLoading && searchLines.length === 0 ? (
            <p className="ii1-line-feed__hint">No Lines match "{debouncedQ}".</p>
          ) : null}
          {searchLines.length > 0 ? (
            <ul className="ii1-line-feed__list">
              {searchLines.map((line) => (
                <li key={line.id} className="ii1-line-feed__item">
                  <Ii1LineCard
                    line={line}
                    allowReply
                    detailEnabled
                    viewerHandle={viewerHandle}
                    onChanged={() => void load()}
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}

      {!searching && mode !== "pills" && modeLines.length > 0 ? (
        <ul className="ii1-line-feed__list">
          {modeLines.map((line, i) => (
            <li key={line.id} className="ii1-line-feed__item">
              {showRank ? (
                <p className="ii1-line-worlds__rank" aria-hidden>
                  #{i + 1}
                </p>
              ) : null}
              <Ii1LineCard
                line={line}
                allowReply
                detailEnabled
                viewerHandle={viewerHandle}
                onChanged={() => void load()}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {!searching && mode === "pills"
        ? buckets.map((bucket) => (
            <section
              key={bucket.id}
              id={worldsBucketAnchorId(bucket.id)}
              className="ii1-line-worlds__bucket ii1-line-worlds__bucket--pills"
              aria-label={bucket.label}
            >
              <header className="ii1-line-worlds__pills-era">
                <h2 className="ii1-line-worlds__bucket-title">{bucket.label}</h2>
                <span className="ii1-line-worlds__pills-tm" aria-hidden>
                  Time Machine
                </span>
              </header>
              <ul className="ii1-line-worlds__pill-list">
                {bucket.lines.map((line) => {
                  const text = (line.body || "").trim() || "Line";
                  const short = text.length > 56 ? `${text.slice(0, 56)}…` : text;
                  const open = openPillId === line.id;
                  return (
                    <li key={line.id} className={`ii1-line-worlds__pill-item${open ? " is-open" : ""}`}>
                      <button
                        type="button"
                        className={`ii1-line-worlds__pill${open ? " is-on" : ""}`}
                        aria-expanded={open}
                        onClick={() => setOpenPillId(open ? null : line.id)}
                        title={text}
                      >
                        <span className="ii1-line-worlds__pill-text">{short}</span>
                        {line.authorTimeMachineMark ? (
                          <span className="ii1-line-worlds__pill-mark" aria-hidden>
                            <TimeMachineMark />
                          </span>
                        ) : null}
                      </button>
                      {open ? (
                        <div className="ii1-line-worlds__pill-card">
                          <Ii1LineCard
                            line={line}
                            allowReply
                            detailEnabled
                            viewerHandle={viewerHandle}
                            onChanged={() => void load()}
                          />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        : null}
    </div>
  );
}

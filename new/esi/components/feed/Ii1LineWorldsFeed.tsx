"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { fetchExploreSearchLines } from "@/lib/explore/search-feed-client";
import { Ii1LineCard } from "@/components/feed/Ii1LineCard";
import {
  II1_LINE_WORLDS_EMPTY,
  II1_LINE_WORLDS_MODES,
  II1_LINE_WORLDS_PILLS_EMPTY,
  II1_LINE_WORLDS_PILLS_LABEL,
  II1_LINE_WORLDS_PILLS_LEDE,
  II1_LINE_WORLDS_SEARCH_PLACEHOLDER,
  II1_LINE_WORLDS_TAGLINE,
  lineMatchesWorldTopic,
  listWorldsPills,
  parseLineWorldMode,
  sortLinesByWorldHeat,
  worldsPillMaxHeat,
  worldsPillSnippet,
  worldsPillWeight,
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
  const [pillsSnap, setPillsSnap] = useState<Ii1ShippedLine[] | null>(null);
  const [openPillId, setOpenPillId] = useState<string | null>(null);
  const [pillsReady, setPillsReady] = useState(false);
  const [viewerTimeMachineMark, setViewerTimeMachineMark] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const meRes = await fetch("/api/me", { credentials: "include", cache: "no-store" });
        const meJson = (await meRes.json().catch(() => ({}))) as { timeMachineMark?: boolean };
        if (!cancelled) setViewerTimeMachineMark(meJson.timeMachineMark === true);
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
    setPillsSnap(listWorldsPills(lines));
  }, [mode, lines, pillsSnap]);

  useEffect(() => {
    if (mode !== "pills") {
      setPillsReady(false);
      setOpenPillId(null);
      return;
    }
    setPillsReady(false);
    const t = window.setTimeout(() => setPillsReady(true), 40);
    return () => window.clearTimeout(t);
  }, [mode, pillsSnap]);

  const pills = pillsSnap ?? [];
  const maxHeat = useMemo(() => worldsPillMaxHeat(pills), [pills]);
  const openLine = useMemo(
    () => (openPillId ? pills.find((l) => l.id === openPillId) ?? null : null),
    [openPillId, pills],
  );
  const searching = debouncedQ.length > 0;

  function selectMode(next: LineWorldModeId) {
    setMode(parseLineWorldMode(next));
  }

  function togglePill(id: string) {
    setOpenPillId((prev) => (prev === id ? null : id));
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
  const emptyPills =
    !searching && !loading && !error && mode === "pills" && lines.length > 0 && pills.length === 0;
  const quietWorlds = !loading && !error && !searching && lines.length === 0;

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

      {loading && lines.length === 0 ? <p className="ii1-line-feed__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-line-feed__error" role="alert">
          {error}
        </p>
      ) : null}
      {quietWorlds ? <p className="ii1-line-feed__hint">{II1_LINE_WORLDS_EMPTY}</p> : null}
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
                    viewerTimeMachineMark={viewerTimeMachineMark}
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
                viewerTimeMachineMark={viewerTimeMachineMark}
                onChanged={() => void load()}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {!searching && mode === "pills" && !quietWorlds ? (
        <section
          className={`ii1-line-worlds__pills${pillsReady ? " is-ready" : ""}${openLine ? " has-focus" : ""}`}
          aria-label="Pills"
        >
          <p className="ii1-line-worlds__pills-lede">{II1_LINE_WORLDS_PILLS_LEDE}</p>
          {emptyPills ? (
            <p className="ii1-line-worlds__pills-empty">{II1_LINE_WORLDS_PILLS_EMPTY}</p>
          ) : null}
          {pills.length > 0 ? (
            <ul className="ii1-line-worlds__pill-cloud">
              {pills.map((line, i) => {
                const weight = worldsPillWeight(line, maxHeat);
                const text = (line.body || "").trim() || "Line";
                const short = worldsPillSnippet(text, weight);
                const open = openPillId === line.id;
                return (
                  <li
                    key={line.id}
                    className={`ii1-line-worlds__pill-item is-w${weight}${open ? " is-open" : ""}`}
                    style={{ ["--pill-i" as string]: i }}
                  >
                    <button
                      type="button"
                      className={`ii1-line-worlds__pill is-w${weight}${open ? " is-on" : ""}`}
                      aria-expanded={open}
                      onClick={() => togglePill(line.id)}
                      title={text}
                    >
                      <span className="ii1-line-worlds__pill-text">{short}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {openLine ? (
            <div className="ii1-line-worlds__pill-sheet" key={openLine.id}>
              <div className="ii1-line-worlds__pill-sheet-rail" aria-hidden />
              <Ii1LineCard
                line={openLine}
                allowReply
                detailEnabled
                viewerHandle={viewerHandle}
                viewerTimeMachineMark={viewerTimeMachineMark}
                onChanged={() => void load()}
              />
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

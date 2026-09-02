"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { Ii1LineCard } from "@/components/feed/Ii1LineCard";
import {
  II1_LINE_WORLDS_EMPTY,
  II1_LINE_WORLDS_PILLS_LABEL,
  II1_LINE_WORLDS_SCRUBBER,
  II1_LINE_WORLDS_TAGLINE,
  freezeWorldsMachineBuckets,
  sortLinesByWorldHeat,
  worldsBucketAnchorId,
  type LineWorldBucket,
  type LineWorldBucketId,
} from "@/lib/ii1/line-worlds";

type Mode = "trending" | "pills";

type Props = {
  viewerHandle?: string | null;
  active?: boolean;
};

/**
 * Worlds: trending heat + Pills era buckets (Now / Today / Week / Earlier).
 */
export function Ii1LineWorldsFeed({ viewerHandle, active = true }: Props) {
  const [lines, setLines] = useState<Ii1ShippedLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<Mode>("trending");
  const [pillsSnap, setPillsSnap] = useState<LineWorldBucket[] | null>(null);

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

  const trending = useMemo(() => sortLinesByWorldHeat(lines).slice(0, 24), [lines]);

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

  function jumpBucket(id: LineWorldBucketId) {
    if (mode !== "pills") setMode("pills");
    window.requestAnimationFrame(() => {
      document
        .getElementById(worldsBucketAnchorId(id))
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="ii1-line-worlds" aria-label="Worlds">
      <header className="ii1-line-worlds__head">
        <p className="ii1-line-worlds__tag">{II1_LINE_WORLDS_TAGLINE}</p>
        <div className="ii1-line-worlds__modes" role="tablist" aria-label="Worlds mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "trending"}
            className={`ii1-line-worlds__mode${mode === "trending" ? " is-on" : ""}`}
            onClick={() => setMode("trending")}
          >
            Trending
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "pills"}
            className={`ii1-line-worlds__mode${mode === "pills" ? " is-on" : ""}`}
            onClick={() => setMode("pills")}
          >
            {II1_LINE_WORLDS_PILLS_LABEL}
          </button>
        </div>
      </header>

      {mode === "pills" && scrubberIds.size > 0 ? (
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
      {!loading && !error && lines.length === 0 ? (
        <p className="ii1-line-feed__hint">{II1_LINE_WORLDS_EMPTY}</p>
      ) : null}

      {mode === "trending" && trending.length > 0 ? (
        <ul className="ii1-line-feed__list">
          {trending.map((line, i) => (
            <li key={line.id} className="ii1-line-feed__item">
              <p className="ii1-line-worlds__rank" aria-hidden>
                #{i + 1}
              </p>
              <Ii1LineCard line={line} allowReply viewerHandle={viewerHandle} onChanged={() => void load()} />
            </li>
          ))}
        </ul>
      ) : null}

      {mode === "pills"
        ? buckets.map((bucket) => (
            <section
              key={bucket.id}
              id={worldsBucketAnchorId(bucket.id)}
              className="ii1-line-worlds__bucket"
              aria-label={bucket.label}
            >
              <h2 className="ii1-line-worlds__bucket-title">{bucket.label}</h2>
              <ul className="ii1-line-feed__list ii1-line-feed__list--ladder">
                {bucket.lines.map((line, index) => (
                  <li key={line.id} className="ii1-line-feed__item ii1-line-feed__item--rung">
                    <span className="ii1-line-feed__rung-rail" aria-hidden data-rung={index + 1} />
                    <Ii1LineCard
                      line={line}
                      allowReply
                      viewerHandle={viewerHandle}
                      onChanged={() => void load()}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        : null}
    </div>
  );
}

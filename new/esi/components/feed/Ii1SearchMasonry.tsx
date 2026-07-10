"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { II1_ASPECT_RATIO } from "@/lib/morpho/post-formats";

type Props = {
  pins?: Ii1Pin[];
  /** Discover grid: images only, no search field */
  hideSearch?: boolean;
};

export function Ii1SearchMasonry({ pins = [], hideSearch = false }: Props) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        p.aspect.includes(q),
    );
  }, [pins, query]);

  return (
    <section className="ii1-search" aria-label={hideSearch ? "Discover" : "Search"}>
      {hideSearch ? null : (
        <div className="ii1-search__bar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
            <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            className="ii1-search__input"
            placeholder="Search work…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search"
            autoFocus
          />
        </div>
      )}

      <div className="ii1-masonry">
        {filtered.map((pin) => (
          <article key={pin.id} className={`ii1-pin ii1-pin--${pin.aspect}`}>
            <Link
              href={`/u/${pin.handle}`}
              className="ii1-pin__media"
              aria-label={pin.title || `Work by @${pin.handle}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pin.src}
                alt=""
                style={{ aspectRatio: II1_ASPECT_RATIO[pin.aspect] }}
              />
            </Link>
          </article>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="ii1-search__empty">
          {pins.length === 0 ? "No public work yet." : "No matches."}
        </p>
      ) : null}
    </section>
  );
}

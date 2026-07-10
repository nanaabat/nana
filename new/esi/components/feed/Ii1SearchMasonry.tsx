"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { II1_ASPECT_RATIO } from "@/lib/morpho/post-formats";

export type Ii1SearchPerson = {
  handle: string;
  displayName: string;
  tagline: string;
  avatarUrl?: string;
};

type Props = {
  pins?: Ii1Pin[];
  people?: Ii1SearchPerson[];
};

export function Ii1SearchMasonry({ pins = [], people = [] }: Props) {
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

  const filteredPeople = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        p.handle.toLowerCase().includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q),
    );
  }, [people, query]);

  return (
    <section className="ii1-search" aria-label="Search">
      <div className="ii1-search__bar">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          className="ii1-search__input"
          placeholder="Search designs, people, process…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search"
        />
      </div>

      {filteredPeople.length > 0 ? (
        <div className="ii1-search__people" aria-label="People">
          {filteredPeople.map((p) => (
            <Link key={p.handle} href={`/u/${p.handle}`} className="ii1-search__person">
              {p.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.avatarUrl} alt="" />
              ) : (
                <span className="ii1-search__person-initials" aria-hidden>
                  {(p.displayName || p.handle).slice(0, 2).toUpperCase()}
                </span>
              )}
              <span>
                <strong>@{p.handle}</strong>
                <small>{p.tagline || p.displayName}</small>
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      <p className="ii1-search__meta">
        {filtered.length} pin{filtered.length === 1 ? "" : "s"}
        <span aria-hidden> · </span>
        real public process
      </p>

      <div className="ii1-masonry">
        {filtered.map((pin) => (
          <article key={pin.id} className={`ii1-pin ii1-pin--${pin.aspect}`}>
            <Link href={`/u/${pin.handle}`} className="ii1-pin__media">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pin.src}
                alt={pin.title}
                style={{ aspectRatio: II1_ASPECT_RATIO[pin.aspect] }}
              />
            </Link>
            <div className="ii1-pin__meta">
              <div className="ii1-pin__copy">
                <p className="ii1-pin__title">{pin.title}</p>
                <p className="ii1-pin__handle">@{pin.handle}</p>
              </div>
            </div>
          </article>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="ii1-search__empty">
          {pins.length === 0
            ? "No public pins yet — publish a moment to appear here."
            : "No pins match that search."}
        </p>
      ) : null}
    </section>
  );
}

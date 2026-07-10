"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { II1_SEARCH_PINS, type Ii1Pin } from "@/lib/morpho/ii1-pins";
import { II1_DEMO_PROFILES, II1_PORTFOLIO_PAGES } from "@/lib/morpho/ii1-profiles";
import { II1_ASPECT_RATIO } from "@/lib/morpho/post-formats";

const EXTRA_PINS: Ii1Pin[] = [
  {
    id: "pdf1",
    title: "MArch FDA portfolio — flip the book",
    handle: "nanaabat",
    src: II1_PORTFOLIO_PAGES[0],
    aspect: "landscape",
  },
  {
    id: "pdf2",
    title: "Studio board spread",
    handle: "nanaabat",
    src: II1_PORTFOLIO_PAGES[2],
    aspect: "landscape",
  },
  {
    id: "pav1",
    title: "Pavilion at dusk",
    handle: "archivist",
    src: "/ii1/demo/hero-pavilion.png",
    aspect: "landscape",
  },
  {
    id: "at1",
    title: "Couture finish",
    handle: "ateliermora",
    src: "/ii1/demo/hero-atelier.png",
    aspect: "portrait",
  },
];

type Props = {
  pins?: Ii1Pin[];
};

export function Ii1SearchMasonry({ pins }: Props) {
  const [query, setQuery] = useState("");
  const allPins = useMemo(() => [...EXTRA_PINS, ...(pins ?? II1_SEARCH_PINS)], [pins]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allPins;
    return allPins.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        p.aspect.includes(q),
    );
  }, [allPins, query]);

  const people = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return II1_DEMO_PROFILES;
    return II1_DEMO_PROFILES.filter(
      (p) =>
        p.handle.includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q),
    );
  }, [query]);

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

      {people.length > 0 ? (
        <div className="ii1-search__people" aria-label="People">
          {people.map((p) => (
            <Link key={p.handle} href={`/explore/profile`} className="ii1-search__person">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.avatarUrl} alt="" />
              <span>
                <strong>@{p.handle}</strong>
                <small>{p.tagline}</small>
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      <p className="ii1-search__meta">
        {filtered.length} pin{filtered.length === 1 ? "" : "s"}
        <span aria-hidden> · </span>
        portrait + landscape + story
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
              <button type="button" className="ii1-pin__more" aria-label="More">
                ···
              </button>
            </div>
          </article>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="ii1-search__empty">No pins match that search.</p>
      ) : null}
    </section>
  );
}

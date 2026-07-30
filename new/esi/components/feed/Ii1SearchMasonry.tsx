"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ForkIcon, ZipIcon } from "@/components/icons/ForkZipIcons";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { II1_ASPECT_RATIO } from "@/lib/morpho/post-formats";

type Props = {
  pins?: Ii1Pin[];
  /** Discover grid: images only, no search field */
  hideSearch?: boolean;
};

export type Ii1SearchStyle = "instagram" | "tiktok" | "snapchat";
type TikTokTab = "top" | "people" | "work";

type SearchPerson = {
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  tagline?: string;
};

const STYLE_STORAGE_KEY = "esi_ii1_search_style";

const STYLE_OPTIONS: { id: Ii1SearchStyle; label: string }[] = [
  { id: "instagram", label: "Instagram" },
  { id: "tiktok", label: "TikTok" },
  { id: "snapchat", label: "Snapchat" },
];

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

function forkTitle(title: string): string {
  const base = title.trim() || "design";
  const named = `Fork of ${base}`;
  return named.length > 80 ? `${named.slice(0, 77)}…` : named;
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

function readStoredStyle(): Ii1SearchStyle {
  if (typeof window === "undefined") return "instagram";
  try {
    const v = localStorage.getItem(STYLE_STORAGE_KEY);
    if (v === "instagram" || v === "tiktok" || v === "snapchat") return v;
  } catch {
    /* ignore */
  }
  return "instagram";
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

export function Ii1SearchMasonry({ pins = [], hideSearch = false }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [forkPin, setForkPin] = useState<Ii1Pin | null>(null);
  const [style, setStyle] = useState<Ii1SearchStyle>("instagram");
  const [tikTokTab, setTikTokTab] = useState<TikTokTab>("top");
  const [people, setPeople] = useState<SearchPerson[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);

  useEffect(() => {
    setStyle(readStoredStyle());
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STYLE_STORAGE_KEY, style);
    } catch {
      /* ignore */
    }
  }, [style]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        (p.displayName?.toLowerCase().includes(q) ?? false) ||
        (p.caption?.toLowerCase().includes(q) ?? false)
    );
  }, [pins, query]);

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
        const res = await fetch(
          `/api/explore/users/search?q=${encodeURIComponent(q)}`,
          { credentials: "same-origin" }
        );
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

  const showPeople =
    !hideSearch &&
    query.trim().length > 0 &&
    (style !== "tiktok" || tikTokTab === "top" || tikTokTab === "people");

  const showWork = style !== "tiktok" || tikTokTab === "top" || tikTokTab === "work";

  const openPin = openId ? pins.find((p) => p.id === openId) ?? null : null;

  useEffect(() => {
    if (!openPin) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenId(null);
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [openPin]);

  const when = relativeWhen(openPin?.createdAt);
  const empty =
    (!showPeople || mergedPeople.length === 0) &&
    (!showWork || filtered.length === 0) &&
    !peopleLoading;

  return (
    <section
      className={`ii1-search ii1-search--${style}`}
      aria-label={hideSearch ? "Discover" : "Search"}
    >
      {hideSearch ? null : (
        <>
          <div className="ii1-search__bar">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
              <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              className="ii1-search__input"
              placeholder="Search people and work…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search people and work"
              autoFocus
            />
          </div>

          <div className="ii1-search__styles" role="tablist" aria-label="Search result style">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={style === opt.id}
                className={
                  style === opt.id
                    ? "ii1-search__style ii1-search__style--active"
                    : "ii1-search__style"
                }
                onClick={() => {
                  setStyle(opt.id);
                  if (opt.id === "tiktok") setTikTokTab("top");
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {style === "tiktok" && query.trim() ? (
            <div className="ii1-search__tabs" role="tablist" aria-label="TikTok search tabs">
              {(
                [
                  { id: "top", label: "Top" },
                  { id: "people", label: "People" },
                  { id: "work", label: "Work" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tikTokTab === tab.id}
                  className={
                    tikTokTab === tab.id
                      ? "ii1-search__tab ii1-search__tab--active"
                      : "ii1-search__tab"
                  }
                  onClick={() => setTikTokTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}
        </>
      )}

      {showPeople && (mergedPeople.length > 0 || peopleLoading) ? (
        <div
          className={
            style === "snapchat"
              ? "ii1-search__people ii1-search__people--stories"
              : style === "tiktok"
                ? "ii1-search__people ii1-search__people--list ii1-search__people--tiktok"
                : "ii1-search__people ii1-search__people--list"
          }
        >
          {style === "instagram" ? (
            <p className="ii1-search__section-label">Accounts</p>
          ) : null}
          {style === "snapchat" ? (
            <p className="ii1-search__section-label">Public profiles</p>
          ) : null}
          {style === "tiktok" && tikTokTab === "people" ? (
            <p className="ii1-search__section-label">Users</p>
          ) : null}

          <div
            className={
              style === "snapchat" ? "ii1-search__people-rail" : "ii1-search__people-rows"
            }
          >
            {mergedPeople.map((person) => (
              <Link
                key={person.handle}
                href={`/u/${person.handle}`}
                className={
                  style === "snapchat"
                    ? "ii1-search__person ii1-search__person--story"
                    : "ii1-search__person ii1-search__person--row"
                }
              >
                <span className="ii1-search__person-avatar">
                  <PersonAvatar person={person} />
                </span>
                {style === "snapchat" ? (
                  <span className="ii1-search__person-handle">@{person.handle}</span>
                ) : (
                  <span className="ii1-search__person-meta">
                    <strong>
                      {style === "tiktok" ? person.displayName || person.handle : `@${person.handle}`}
                    </strong>
                    <small>
                      {style === "tiktok"
                        ? `@${person.handle}${person.tagline ? ` · ${person.tagline}` : ""}`
                        : person.displayName || person.tagline || "Designer"}
                    </small>
                  </span>
                )}
              </Link>
            ))}
          </div>
          {peopleLoading && mergedPeople.length === 0 ? (
            <p className="ii1-search__meta">Finding people…</p>
          ) : null}
        </div>
      ) : null}

      {showWork && filtered.length > 0 && showPeople && mergedPeople.length > 0 ? (
        <p className="ii1-search__section-label">
          {style === "tiktok" ? "Videos" : "Work"}
        </p>
      ) : null}

      {showWork ? (
        <div className={style === "snapchat" ? "ii1-masonry ii1-masonry--snap" : "ii1-masonry"}>
          {filtered.map((pin) => (
            <article key={pin.id} className={`ii1-pin ii1-pin--${pin.aspect}`}>
              <button
                type="button"
                className="ii1-pin__media"
                aria-label={pin.title || `Open work by @${pin.handle}`}
                onClick={() => setOpenId(pin.id)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pin.src}
                  alt=""
                  style={{ aspectRatio: II1_ASPECT_RATIO[pin.aspect] }}
                />
              </button>
              {style === "tiktok" ? (
                <p className="ii1-pin__search-meta">
                  <span>@{pin.handle}</span>
                  {pin.title ? <span>{pin.title}</span> : null}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      {empty ? (
        <p className="ii1-search__empty">
          {pins.length === 0 && query.trim().length === 0
            ? "No public work yet."
            : "No matches."}
        </p>
      ) : null}

      {openPin ? (
        <div
          className="ii1-pin-expand"
          role="dialog"
          aria-modal="true"
          aria-label={openPin.title || "Work detail"}
          onClick={() => setOpenId(null)}
        >
          <div
            className="ii1-pin-expand__card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="ii1-pin-expand__close"
              aria-label="Close"
              onClick={() => setOpenId(null)}
            >
              ×
            </button>

            <div className="ii1-pin-expand__media">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={openPin.src} alt={openPin.title || ""} />
            </div>

            <div className="ii1-pin-expand__info">
              <p className="ii1-pin-expand__mark">II.I</p>
              <h2 className="ii1-pin-expand__title">{openPin.title || "Process"}</h2>
              {openPin.caption && openPin.caption !== openPin.title ? (
                <p className="ii1-pin-expand__caption">{openPin.caption}</p>
              ) : null}
              <div className="ii1-pin-expand__meta">
                <Link href={`/u/${openPin.handle}`} className="ii1-pin-expand__author">
                  <strong>@{openPin.handle}</strong>
                  {openPin.displayName ? <span>{openPin.displayName}</span> : null}
                </Link>
                {when ? <time dateTime={openPin.createdAt}>{when}</time> : null}
              </div>

              <p className="ii1-pin-expand__fork-note">
                Fork starts your own Time Machine vault from this public design. Accept the parent
                license when required. Echo-linked vaults need Rhino for Open Exact.
              </p>

              <div className="ii1-pin-expand__actions">
                <button
                  type="button"
                  className="ii1-pin-expand__btn ii1-pin-expand__btn--primary ii1-pin-expand__btn--icon"
                  disabled={!openPin.projectId}
                  title={
                    openPin.projectId
                      ? "Create your own vault (license + never hollow)"
                      : "Available on live public Time Machine vaults"
                  }
                  onClick={() => {
                    if (!openPin.projectId) return;
                    setForkPin(openPin);
                  }}
                >
                  <ForkIcon size={16} />
                  <span>Fork</span>
                </button>
                <button
                  type="button"
                  className="ii1-pin-expand__btn ii1-pin-expand__btn--icon"
                  disabled
                  title="Zip rejoins to the parent later"
                >
                  <ZipIcon size={16} />
                  <span>Zip</span>
                </button>
                <Link href={`/u/${openPin.handle}`} className="ii1-pin-expand__btn">
                  View profile
                </Link>
                <Link
                  href={`/u/${openPin.handle}#ii1-post-${openPin.id}`}
                  className="ii1-pin-expand__btn"
                >
                  Open on profile
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {forkPin?.projectId ? (
        <ForkVaultModal
          open
          parentProjectId={forkPin.projectId}
          parentTitle={forkPin.title}
          defaultTitle={forkTitle(forkPin.title)}
          onClose={() => setForkPin(null)}
          onForked={(id, tip) => {
            setForkPin(null);
            setOpenId(null);
            const q = new URLSearchParams({ forked: "1" });
            if (tip) q.set("tip", tip);
            router.push(`/projects/${id}?${q.toString()}#chronicle`);
          }}
        />
      ) : null}
    </section>
  );
}

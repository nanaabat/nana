"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ForkVaultModal } from "@/components/projects/ForkVaultModal";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { II1_ASPECT_RATIO } from "@/lib/morpho/post-formats";

type Props = {
  pins?: Ii1Pin[];
  /** Discover grid: images only, no search field */
  hideSearch?: boolean;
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

function forkTitle(title: string): string {
  const base = title.trim() || "design";
  const named = `Fork of ${base}`;
  return named.length > 80 ? `${named.slice(0, 77)}…` : named;
}

export function Ii1SearchMasonry({ pins = [], hideSearch = false }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [forkPin, setForkPin] = useState<Ii1Pin | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        (p.caption?.toLowerCase().includes(q) ?? false)
    );
  }, [pins, query]);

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
          </article>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="ii1-search__empty">
          {pins.length === 0 ? "No public work yet." : "No matches."}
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
                  className="ii1-pin-expand__btn ii1-pin-expand__btn--primary"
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
                  Fork
                </button>
                <button
                  type="button"
                  className="ii1-pin-expand__btn"
                  disabled
                  title="Zip rejoins to the parent later"
                >
                  Zip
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
          onForked={(id) => {
            setForkPin(null);
            setOpenId(null);
            router.push(`/projects/${id}?forked=1`);
          }}
        />
      ) : null}
    </section>
  );
}

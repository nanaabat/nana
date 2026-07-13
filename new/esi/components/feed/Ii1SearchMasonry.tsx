"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  const [forkBusy, setForkBusy] = useState(false);
  const [forkError, setForkError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        (p.caption ?? "").toLowerCase().includes(q) ||
        p.aspect.includes(q),
    );
  }, [pins, query]);

  const openPin = useMemo(
    () => (openId ? filtered.find((p) => p.id === openId) ?? pins.find((p) => p.id === openId) : null),
    [openId, filtered, pins],
  );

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

  useEffect(() => {
    setForkError(null);
    setForkBusy(false);
  }, [openId]);

  async function forkDesign(pin: Ii1Pin) {
    if (!pin.projectId || forkBusy) return;
    setForkBusy(true);
    setForkError(null);
    try {
      const res = await fetch(`/api/projects/${pin.projectId}/fork`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: forkTitle(pin.title),
          description: `Forked from @${pin.handle} · ${pin.title}`,
          visibility: "private",
          copy_scope: "head",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        project?: { id?: string };
      };
      if (res.status === 401) {
        const next = encodeURIComponent(pathname || "/explore/search");
        router.push(`/login?redirect=${next}`);
        return;
      }
      if (!res.ok) {
        setForkError(data.error ?? "Could not fork this design.");
        return;
      }
      const id = data.project?.id;
      if (!id) {
        setForkError("Fork created, but vault id was missing.");
        return;
      }
      router.push(`/projects/${id}?forked=1`);
    } catch {
      setForkError("Network error. Try again.");
    } finally {
      setForkBusy(false);
    }
  }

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
                Fork starts your own Time Machine vault from this public design, same idea as
                forking a repo on GitHub, for process instead of code.
                {!openPin.projectId
                  ? " Live public vaults show an active Fork control here."
                  : null}
              </p>

              <div className="ii1-pin-expand__actions">
                <button
                  type="button"
                  className="ii1-pin-expand__btn ii1-pin-expand__btn--primary"
                  disabled={forkBusy || !openPin.projectId}
                  title={
                    openPin.projectId
                      ? "Create your own vault from this design (copies OOO History)"
                      : "Available on live public Time Machine vaults"
                  }
                  onClick={() => void forkDesign(openPin)}
                >
                  {forkBusy ? "Forking…" : "Fork"}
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
              {forkError ? <p className="ii1-pin-expand__fork-error">{forkError}</p> : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

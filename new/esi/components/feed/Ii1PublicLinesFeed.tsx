"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiErrorMessage } from "@/lib/api/client-error";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { Ii1LineCard } from "@/components/feed/Ii1LineCard";
import {
  II1_LINE_COMPOSE_PLACEHOLDER,
  II1_LINE_COMPOSE_LABEL,
  II1_LINE_FEED_EMPTY,
  II1_LINE_YOURS_EMPTY,
} from "@/lib/ii1/shipped-lines";
import {
  II1_LADDER_TIP_SCOPE_KEY,
  II1_LINE_NEW_PILL,
  countNewerLines,
  isNearLadderTop,
  parseLadderTipScope,
  shouldSoftMergeLadderTip,
  type LadderTipScope,
} from "@/lib/ii1/line-worlds";
import {
  readYoursPinnedLineId,
  sortLinesWithYoursPin,
  writeYoursPinnedLineId,
} from "@/lib/ii1/yours-pin";
import { readShipLineSeedFromSearch } from "@/lib/ii1/line-work-ref";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Props = {
  viewerHandle?: string | null;
  scope?: "feed" | "mine";
  showComposer?: boolean;
  focusLineId?: string | null;
  openChain?: boolean;
  active?: boolean;
  /** X-style profile header for Yours. */
  profileMode?: boolean;
};

function clearDropQueryParams() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (
    !url.searchParams.has("ship") &&
    !url.searchParams.has("drop") &&
    !url.searchParams.has("seed")
  ) {
    return;
  }
  url.searchParams.delete("ship");
  url.searchParams.delete("drop");
  url.searchParams.delete("seed");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

function readTipScope(): LadderTipScope {
  if (typeof window === "undefined") return "all";
  try {
    return parseLadderTipScope(window.localStorage.getItem(II1_LADDER_TIP_SCOPE_KEY));
  } catch {
    return "all";
  }
}

export function Ii1PublicLinesFeed({
  viewerHandle: _viewerHandle,
  scope = "feed",
  showComposer = false,
  focusLineId = null,
  openChain = false,
  active = true,
  profileMode = false,
}: Props) {
  const [lines, setLines] = useState<Ii1ShippedLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seedBody, setSeedBody] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [archiving, setArchiving] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [pendingNew, setPendingNew] = useState<Ii1ShippedLine[]>([]);
  const [tipScope, setTipScope] = useState<LadderTipScope>("all");
  const [pinnedLineId, setPinnedLineId] = useState<string | null>(null);
  const [meAvatarUrl, setMeAvatarUrl] = useState<string | null>(null);
  const [meDisplayName, setMeDisplayName] = useState<string>("");
  const [meHandle, setMeHandle] = useState<string>("");
  const tipRef = useRef<{ id: string | null; at: string | null }>({ id: null, at: null });
  const listTopRef = useRef<HTMLDivElement | null>(null);
  const pinOwnerKey = (_viewerHandle || lines[0]?.userId || "self").replace(/^@/, "");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const { openShip, seed } = readShipLineSeedFromSearch(window.location.search);
    if (seed) setSeedBody(seed);
    if (openShip) setSheetOpen(true);
    setTipScope(readTipScope());
  }, []);

  useEffect(() => {
    if (scope !== "mine" || !profileMode) return;
    setPinnedLineId(readYoursPinnedLineId(pinOwnerKey));
  }, [scope, profileMode, pinOwnerKey]);

  useEffect(() => {
    if (!profileMode) return;
    if (typeof window === "undefined") return;

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/me", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          avatarUrl?: string | null;
          displayName?: string;
          ownerHandle?: string;
        };
        if (cancelled) return;
        setMeAvatarUrl(typeof data.avatarUrl === "string" ? data.avatarUrl : null);
        setMeDisplayName(typeof data.displayName === "string" ? data.displayName : "");
        setMeHandle(typeof data.ownerHandle === "string" ? data.ownerHandle : "");
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileMode]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q =
        scope === "mine"
          ? "scope=mine&includeInactive=1"
          : "scope=feed";
      const feedRes = await fetch(`/api/ii1/lines?${q}`, {
        credentials: "include",
        cache: "no-store",
      });
      const feedData = await feedRes.json().catch(() => ({}));
      if (!feedRes.ok) throw new Error(apiErrorMessage(feedData, "Could not load Lines"));
      const rows = (feedData as { lines?: Ii1ShippedLine[] }).lines ?? [];
      let merged = rows;
      if (focusLineId && scope === "feed" && !rows.some((r) => r.id === focusLineId)) {
        const oneRes = await fetch(`/api/ii1/lines/${encodeURIComponent(focusLineId)}`, {
          credentials: "include",
          cache: "no-store",
        });
        const oneData = await oneRes.json().catch(() => ({}));
        if (oneRes.ok) {
          const one = (oneData as { line?: Ii1ShippedLine }).line;
          if (one) merged = [one, ...rows];
        }
      }
      setLines(merged);
      tipRef.current = {
        id: merged[0]?.id ?? null,
        at: merged[0]?.createdAt ?? null,
      };
      setPendingNew([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Lines");
      setLines([]);
    } finally {
      setLoading(false);
      setHydrated(true);
    }
  }, [scope, focusLineId]);

  // Hydrate once when mounted (even while CSS-hidden) so dock hops are 0s.
  useEffect(() => {
    if (hydrated) return;
    void load();
  }, [hydrated, load]);

  const absorbPending = useCallback((pending: Ii1ShippedLine[], scrollToTop: boolean) => {
    if (!pending.length) return;
    setLines((prev) => {
      const known = new Set(prev.map((l) => l.id));
      const fresh = pending.filter((l) => !known.has(l.id));
      const merged = [...fresh, ...prev];
      tipRef.current = {
        id: merged[0]?.id ?? null,
        at: merged[0]?.createdAt ?? null,
      };
      return merged;
    });
    setPendingNew([]);
    if (scrollToTop) {
      listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  // X-style: poll for newer Lines while Ladder is active; soft-merge near top.
  useEffect(() => {
    if (!active || scope !== "feed" || !hydrated) return;
    let cancelled = false;
    const tick = async () => {
      const since = tipRef.current.at;
      if (!since) return;
      try {
        const tipQ =
          tipScope === "following"
            ? `scope=friends&since=${encodeURIComponent(since)}&limit=24`
            : `scope=feed&since=${encodeURIComponent(since)}&limit=24`;
        const res = await fetch(`/api/ii1/lines?${tipQ}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) return;
        const rows = (data as { lines?: Ii1ShippedLine[] }).lines ?? [];
        const newer = countNewerLines(rows, tipRef.current.id, tipRef.current.at);
        if (!newer.length) return;
        const nearTop = isNearLadderTop(window.scrollY || document.documentElement.scrollTop || 0);
        if (shouldSoftMergeLadderTip({ nearTop, pendingCount: newer.length })) {
          absorbPending(newer, false);
          return;
        }
        setPendingNew(newer);
      } catch {
        /* quiet */
      }
    };
    const id = window.setInterval(() => void tick(), 28_000);
    void tick();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [active, scope, hydrated, tipScope, absorbPending]);

  useEffect(() => {
    if (!focusLineId || loading || !active) return;
    const el = document.getElementById(`ii1-line-${focusLineId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focusLineId, loading, lines, active]);

  function revealNewLines() {
    absorbPending(pendingNew, true);
  }

  function setTipScopePersist(next: LadderTipScope) {
    setTipScope(next);
    setPendingNew([]);
    try {
      window.localStorage.setItem(II1_LADDER_TIP_SCOPE_KEY, next);
    } catch {
      /* private mode */
    }
  }

  async function archive(id: string) {
    setArchiving(id);
    try {
      const res = await fetch(`/api/ii1/lines/${encodeURIComponent(id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archive: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not archive"));
      if (pinnedLineId === id) {
        writeYoursPinnedLineId(pinOwnerKey, null);
        setPinnedLineId(null);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not archive");
    } finally {
      setArchiving(null);
    }
  }

  function togglePin(id: string) {
    const next = pinnedLineId === id ? null : id;
    writeYoursPinnedLineId(pinOwnerKey, next);
    setPinnedLineId(next);
  }

  const mineRootsRaw = scope === "mine" ? lines.filter((l) => !l.replyToLineId) : lines;
  const mineRoots =
    scope === "mine" && profileMode
      ? sortLinesWithYoursPin(mineRootsRaw, pinnedLineId)
      : mineRootsRaw;
  const activeCount = mineRoots.filter((l) => l.active).length;
  const sealCount = lines.reduce((n, l) => n + (l.replyCount ?? 0), 0);
  const handle = (_viewerHandle || "").replace(/^@/, "");
  const effectiveHandle = (meHandle || handle).replace(/^@/, "");
  const avatarSrc =
    sanitizeAvatarUrl(meAvatarUrl) ?? sanitizeAvatarUrl(mineRoots[0]?.authorAvatarUrl) ?? null;
  const avatarFallback = (meDisplayName || effectiveHandle || "?").slice(0, 1).toUpperCase();
  const profileHref = effectiveHandle ? `/u/${encodeURIComponent(effectiveHandle)}?tab=lines` : "/explore/profile";

  return (
    <div
      className={`ii1-line-feed${
        profileMode ? " ii1-line-feed--ladder-yours" : showComposer ? " ii1-line-feed--yours" : " ii1-line-feed--public"
      }`}
      aria-label={scope === "mine" ? "Your ladder" : "Line feed"}
    >
      <div ref={listTopRef} />

      {profileMode ? (
        <header className="ii1-line-yours">
          <div className="ii1-line-yours__identity">
            <a href={profileHref} className="ii1-line-yours__profile-link" aria-label="Open your profile">
              <span className="ii1-line-yours__avatar" aria-hidden>
                {avatarSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarSrc} alt="" />
                ) : (
                  avatarFallback
                )}
              </span>
              <div className="ii1-line-yours__who">
                <p className="ii1-line-yours__handle">@{effectiveHandle || "you"}</p>
                <p className="ii1-line-yours__tag">Your ladder</p>
              </div>
            </a>
          </div>
          <ul className="ii1-line-yours__stats" aria-label="Your Line stats">
            <li>
              <strong>{mineRoots.length}</strong>
              <span>Lines</span>
            </li>
            <li>
              <strong>{activeCount}</strong>
              <span>Active</span>
            </li>
            <li>
              <strong>{sealCount}</strong>
              <span>Seals</span>
            </li>
          </ul>
          {showComposer ? (
            <div className="ii1-line-yours__compose">
              <p className="ii1-line-yours__compose-lede">{II1_LINE_COMPOSE_LABEL}</p>
              <Ii1ShipLineComposer
                variant="inline"
                seedBody={seedBody}
                placeholder={II1_LINE_COMPOSE_PLACEHOLDER}
                viewerHandle={_viewerHandle}
                onShipped={() => {
                  setSeedBody("");
                  clearDropQueryParams();
                  void load();
                }}
              />
            </div>
          ) : null}
        </header>
      ) : null}

      {showComposer && !profileMode ? (
        <div className="ii1-line-feed__compose">
          <p className="ii1-line-feed__compose-label">{II1_LINE_COMPOSE_LABEL}</p>
          <Ii1ShipLineComposer
            variant="inline"
            seedBody={seedBody}
            placeholder={II1_LINE_COMPOSE_PLACEHOLDER}
            viewerHandle={_viewerHandle}
            onShipped={() => {
              setSeedBody("");
              clearDropQueryParams();
              void load();
            }}
          />
        </div>
      ) : null}

      {scope === "feed" ? (
        <div className="ii1-line-feed__tip-bar" role="group" aria-label="New Lines tip">
          <button
            type="button"
            className={`ii1-line-feed__tip-scope${tipScope === "all" ? " is-on" : ""}`}
            aria-pressed={tipScope === "all"}
            onClick={() => setTipScopePersist("all")}
          >
            All
          </button>
          <button
            type="button"
            className={`ii1-line-feed__tip-scope${tipScope === "following" ? " is-on" : ""}`}
            aria-pressed={tipScope === "following"}
            onClick={() => setTipScopePersist("following")}
          >
            Following
          </button>
          {pendingNew.length > 0 ? (
            <button type="button" className="ii1-line-feed__new-pill" onClick={revealNewLines}>
              {II1_LINE_NEW_PILL(pendingNew.length)}
              {tipScope === "following" ? " · Following" : ""}
            </button>
          ) : null}
        </div>
      ) : null}

      {loading && lines.length === 0 ? <p className="ii1-line-feed__hint">Loading…</p> : null}
      {error ? (
        <p className="ii1-line-feed__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && mineRoots.length === 0 ? (
        <p className="ii1-line-feed__hint">
          {scope === "mine" ? II1_LINE_YOURS_EMPTY : II1_LINE_FEED_EMPTY}
        </p>
      ) : null}

      <ul className={`ii1-line-feed__list${profileMode ? " ii1-line-feed__list--ladder" : ""}`}>
        {mineRoots.map((line, index) => (
          <li
            key={line.id}
            id={`ii1-line-${line.id}`}
            className={`ii1-line-feed__item${focusLineId === line.id ? " is-focused" : ""}${
              profileMode ? " ii1-line-feed__item--rung" : ""
            }${pinnedLineId === line.id && profileMode ? " is-pinned" : ""}`}
            data-rung={profileMode ? index + 1 : undefined}
          >
            {profileMode ? <span className="ii1-line-feed__rung-rail" aria-hidden /> : null}
            <Ii1LineCard
              line={line}
              showMeta={scope === "mine"}
              allowReply
              viewerHandle={_viewerHandle}
              initialChainOpen={openChain && focusLineId === line.id}
              onArchive={scope === "mine" && line.active ? archive : undefined}
              archiving={archiving === line.id}
              onPin={
                scope === "mine" && profileMode && line.active && !line.replyToLineId
                  ? togglePin
                  : undefined
              }
              pinned={pinnedLineId === line.id}
              onChanged={() => void load()}
            />
          </li>
        ))}
      </ul>

      <Ii1ShipLineComposer
        variant="sheet"
        open={sheetOpen}
        seedBody={seedBody}
        viewerHandle={_viewerHandle}
        onClose={() => {
          setSheetOpen(false);
          clearDropQueryParams();
        }}
        onShipped={() => {
          setSeedBody("");
          clearDropQueryParams();
          setSheetOpen(false);
          void load();
        }}
      />
    </div>
  );
}

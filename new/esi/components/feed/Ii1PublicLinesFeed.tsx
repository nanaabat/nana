"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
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
  II1_LINE_YOURS_EMPTY_POSTS,
  II1_LINE_YOURS_EMPTY_REPLIES,
  II1_LINE_YOURS_EMPTY_REPOSTS,
  countNewerLines,
  filterYoursProfileLines,
  isNearLadderTop,
  parseLadderTipScope,
  parseYoursProfileTab,
  shouldSoftMergeLadderTip,
  type LadderTipScope,
  type YoursProfileTabId,
} from "@/lib/ii1/line-worlds";
import {
  readYoursPinnedLineId,
  sortLinesWithYoursPin,
  writeYoursPinnedLineId,
} from "@/lib/ii1/yours-pin";
import { readShipLineSeedFromSearch } from "@/lib/ii1/line-work-ref";
import { lineProfileHref, mainProfileHref } from "@/lib/ii1/line-profile";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { shareLinkOnly } from "@/lib/social/web-share";
import { TimeMachineMark } from "@/components/feed/TimeMachineMark";
import { LineWaterDropIcon } from "@/components/feed/LineWaterDropIcon";


type Props = {
  viewerHandle?: string | null;
  scope?: "feed" | "mine";
  showComposer?: boolean;
  focusLineId?: string | null;
  openChain?: boolean;
  active?: boolean;
  /** X-style profile header for Yours. */
  profileMode?: boolean;
  /** Peer Line profile (?handle=). Own Yours when null/self. */
  lineProfileHandle?: string | null;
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
  lineProfileHandle = null,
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
  const [timeMachineMark, setTimeMachineMark] = useState(false);
  /** Viewer seat mark for Ladder cards (loaded even when not on Yours). */
  const [viewerTimeMachineMark, setViewerTimeMachineMark] = useState(false);
  const [dropPulse, setDropPulse] = useState(false);
  const [dropAnim, setDropAnim] = useState<"drop" | "line" | null>(null);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [profileTab, setProfileTab] = useState<YoursProfileTabId>("posts");
  const [repostLines, setRepostLines] = useState<Ii1ShippedLine[]>([]);
  const [repostsLoading, setRepostsLoading] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [isOwnerProfile, setIsOwnerProfile] = useState(true);
  const tipRef = useRef<{ id: string | null; at: string | null }>({ id: null, at: null });
  const listTopRef = useRef<HTMLDivElement | null>(null);
  const pinOwnerKey = (_viewerHandle || lines[0]?.userId || "self").replace(/^@/, "");

  const targetHandle = (lineProfileHandle || "").replace(/^@/, "").trim();
  const viewerNorm = (_viewerHandle || "").replace(/^@/, "").trim().toLowerCase();
  const targetNorm = targetHandle.toLowerCase();
  // Peer Line Yours: URL handle differs from viewer. Do not wait on /api/me (avoids own-flash).
  const isPeerView =
    profileMode && Boolean(targetNorm) && targetNorm !== viewerNorm;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const { openShip, seed } = readShipLineSeedFromSearch(window.location.search);
    if (seed) setSeedBody(seed);
    if (openShip && !isPeerView) setSheetOpen(true);
    setTipScope(readTipScope());
  }, [isPeerView]);

  useEffect(() => {
    if (scope !== "mine" || !profileMode || isPeerView) return;
    setPinnedLineId(readYoursPinnedLineId(pinOwnerKey));
  }, [scope, profileMode, pinOwnerKey, isPeerView]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    void (async () => {
      try {
        const meRes = await fetch("/api/me", { credentials: "include", cache: "no-store" });
        const meJson = (await meRes.json().catch(() => ({}))) as {
          timeMachineMark?: boolean;
        };
        if (cancelled) return;
        setViewerTimeMachineMark(meJson.timeMachineMark === true);
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!profileMode) return;
    if (typeof window === "undefined") return;

    let cancelled = false;
    void (async () => {
      try {
        if (isPeerView && targetHandle) {
          // Seed peer handle immediately so own Yours never flashes while public profile loads.
          setMeHandle(targetHandle);
          setMeDisplayName(targetHandle);
          setMeAvatarUrl(null);
          setTimeMachineMark(false);
          setFollowers(0);
          setFollowing(0);
          setIsOwnerProfile(false);
          const res = await fetch(`/api/public/profile/${encodeURIComponent(targetHandle)}`, {
            credentials: "include",
            cache: "no-store",
          });
          const json = (await res.json().catch(() => ({}))) as {
            profile?: {
              handle?: string;
              displayName?: string;
              avatarUrl?: string | null;
              timeMachineMark?: boolean;
            };
            public?: {
              handle?: string;
              displayName?: string;
              avatarUrl?: string | null;
              timeMachineMark?: boolean;
            };
            socialCounts?: { followers?: number; following?: number };
          };
          if (cancelled) return;
          const pub = json.profile ?? json.public;
          setMeHandle((pub?.handle || targetHandle).replace(/^@/, ""));
          setMeDisplayName(
            (typeof pub?.displayName === "string" && pub.displayName) || targetHandle,
          );
          setMeAvatarUrl(typeof pub?.avatarUrl === "string" ? pub.avatarUrl : null);
          setTimeMachineMark(pub?.timeMachineMark === true);
          setFollowers(Number(json.socialCounts?.followers ?? 0));
          setFollowing(Number(json.socialCounts?.following ?? 0));
          setIsOwnerProfile(false);
          return;
        }

        const [profileRes, meRes] = await Promise.all([
          fetch("/api/profile", { credentials: "include", cache: "no-store" }),
          fetch("/api/me", { credentials: "include", cache: "no-store" }),
        ]);
        const profileJson = (await profileRes.json().catch(() => ({}))) as {
          public?: {
            handle?: string;
            displayName?: string;
            avatarUrl?: string | null;
            timeMachineMark?: boolean;
          };
          timeMachineMark?: boolean;
        };
        const meJson = (await meRes.json().catch(() => ({}))) as {
          avatarUrl?: string | null;
          displayName?: string;
          handle?: string;
          ownerHandle?: string;
          timeMachineMark?: boolean;
        };
        if (cancelled) return;
        const pub = profileJson.public;
        const handle =
          (typeof pub?.handle === "string" && pub.handle) ||
          (typeof meJson.handle === "string" && meJson.handle) ||
          (typeof meJson.ownerHandle === "string" && meJson.ownerHandle) ||
          "";
        setMeHandle(handle.replace(/^@/, ""));
        setMeDisplayName(
          (typeof pub?.displayName === "string" && pub.displayName) ||
            (typeof meJson.displayName === "string" && meJson.displayName) ||
            "",
        );
        setMeAvatarUrl(
          typeof pub?.avatarUrl === "string"
            ? pub.avatarUrl
            : typeof meJson.avatarUrl === "string"
              ? meJson.avatarUrl
              : null,
        );
        const mark =
          pub?.timeMachineMark === true || meJson.timeMachineMark === true;
        setTimeMachineMark(mark);
        setViewerTimeMachineMark(mark);
        setIsOwnerProfile(true);
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileMode, isPeerView, targetHandle]);

  useEffect(() => {
    if (!profileMode || isPeerView) return;
    const handle = (meHandle || _viewerHandle || "").replace(/^@/, "").trim();
    if (!handle) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/social/${encodeURIComponent(handle)}/counts`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json().catch(() => ({}))) as {
          counts?: { followers?: number; following?: number };
        };
        if (cancelled) return;
        setFollowers(Number(data.counts?.followers ?? 0));
        setFollowing(Number(data.counts?.following ?? 0));
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileMode, isPeerView, meHandle, _viewerHandle]);

  useEffect(() => {
    if (!profileMode || isPeerView || profileTab !== "reposts") return;
    let cancelled = false;
    setRepostsLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/ii1/lines?scope=reposts&limit=40", {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setRepostLines([]);
          return;
        }
        setRepostLines((data as { lines?: Ii1ShippedLine[] }).lines ?? []);
      } catch {
        if (!cancelled) setRepostLines([]);
      } finally {
        if (!cancelled) setRepostsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileMode, isPeerView, profileTab]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isPeerView && targetHandle) {
        const feedRes = await fetch(
          `/api/ii1/lines/by-handle/${encodeURIComponent(targetHandle)}`,
          { credentials: "include", cache: "no-store" },
        );
        const feedData = await feedRes.json().catch(() => ({}));
        if (!feedRes.ok) throw new Error(apiErrorMessage(feedData, "Could not load Lines"));
        const rows = (feedData as { lines?: Ii1ShippedLine[]; isOwner?: boolean }).lines ?? [];
        setIsOwnerProfile(Boolean((feedData as { isOwner?: boolean }).isOwner));
        setLines(rows);
        tipRef.current = {
          id: rows[0]?.id ?? null,
          at: rows[0]?.createdAt ?? null,
        };
        setPendingNew([]);
        return;
      }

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
  }, [scope, focusLineId, isPeerView, targetHandle]);

  // Hydrate once when mounted (even while CSS-hidden) so dock hops are 0s.
  useEffect(() => {
    if (hydrated) return;
    void load();
  }, [hydrated, load]);

  // Peer Line profile swaps must reload even after first hydrate.
  useEffect(() => {
    if (!profileMode) return;
    setHydrated(false);
  }, [profileMode, isPeerView, targetHandle]);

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

  async function shareProfile() {
    const handle = (meHandle || targetHandle || _viewerHandle || "").replace(/^@/, "").trim();
    if (!handle) return;
    const path = lineProfileHref(handle);
    const url =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      const outcome = await shareLinkOnly({
        title: `@${handle} on Line`,
        text: meDisplayName || `@${handle}`,
        url,
      });
      if (outcome === "copied") setShareMsg("Line profile link copied");
      else if (outcome === "unavailable") setShareMsg(url);
      else setShareMsg(null);
    } catch {
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url);
          setShareMsg("Line profile link copied");
          return;
        }
      } catch {
        /* soft-fail */
      }
      setShareMsg(url);
    }
  }

  const minePostsRaw =
    scope === "mine" || isPeerView ? filterYoursProfileLines(lines, "posts") : lines;
  const minePosts =
    (scope === "mine" || isPeerView) && profileMode
      ? sortLinesWithYoursPin(minePostsRaw, isPeerView ? null : pinnedLineId)
      : minePostsRaw;
  const mineReplies =
    scope === "mine" || isPeerView ? filterYoursProfileLines(lines, "replies") : [];
  const quoteReposts =
    scope === "mine" || isPeerView ? filterYoursProfileLines(lines, "reposts") : [];
  const repostById = new Map<string, Ii1ShippedLine>();
  for (const line of [...quoteReposts, ...repostLines]) {
    repostById.set(line.id, line);
  }
  const mineReposts = [...repostById.values()];

  const profileLines =
    profileMode && profileTab === "replies"
      ? mineReplies
      : profileMode && profileTab === "reposts"
        ? mineReposts
        : minePosts;

  const listLines = profileMode ? profileLines : scope === "mine" ? minePosts : lines;
  const handle = (_viewerHandle || "").replace(/^@/, "");
  // Peer view: prefer URL/target handle over any stale own meHandle from a prior mount.
  const effectiveHandle = (
    isPeerView ? targetHandle || meHandle : meHandle || targetHandle || handle
  ).replace(/^@/, "");
  const avatarSrc = isPeerView
    ? sanitizeAvatarUrl(meAvatarUrl)
    : sanitizeAvatarUrl(meAvatarUrl) ?? sanitizeAvatarUrl(minePosts[0]?.authorAvatarUrl) ?? null;
  const avatarFallback = (meDisplayName || effectiveHandle || "?").slice(0, 1).toUpperCase();
  const canCompose = showComposer && !isPeerView && isOwnerProfile;
  const canManage = !isPeerView && isOwnerProfile && scope === "mine";
  // Edit account settings lives on Main profile (not Line Yours).
  const editHref = effectiveHandle
    ? mainProfileHref(effectiveHandle)
    : "/explore/profile";
  const climbCount = listLines.length;
  function pulseDrop() {
    setDropAnim("drop");
    setDropPulse(true);
    window.setTimeout(() => setDropAnim("line"), 420);
    window.setTimeout(() => {
      setDropAnim(null);
      setDropPulse(false);
    }, 1100);
  }

  useEffect(() => {
    function onFreshDrop() {
      pulseDrop();
      void load();
    }
    window.addEventListener("ii1-line-fresh-drop", onFreshDrop);
    return () => window.removeEventListener("ii1-line-fresh-drop", onFreshDrop);
  }, [load]);

  const emptyHint =
    profileMode && profileTab === "replies"
      ? II1_LINE_YOURS_EMPTY_REPLIES
      : profileMode && profileTab === "reposts"
        ? II1_LINE_YOURS_EMPTY_REPOSTS
        : profileMode
          ? II1_LINE_YOURS_EMPTY_POSTS
          : scope === "mine"
            ? II1_LINE_YOURS_EMPTY
            : II1_LINE_FEED_EMPTY;

  return (
    <div
      className={`ii1-line-feed${
        profileMode ? " ii1-line-feed--ladder-yours" : showComposer ? " ii1-line-feed--yours" : " ii1-line-feed--public"
      }${dropPulse ? " is-dropping" : ""}${dropAnim ? ` is-drop-anim-${dropAnim}` : ""}`}
      aria-label={scope === "mine" || isPeerView ? "Line profile" : "Line feed"}
    >
      <div ref={listTopRef} />

      {profileMode ? (
        <header className="ii1-line-yours">
          <div className="ii1-line-yours__drop-zone">
            <div className="ii1-line-yours__identity">
              <div className="ii1-line-yours__profile-link" aria-label="Line profile">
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
                  <p className="ii1-line-yours__name-row">
                    <span className="ii1-line-yours__name">{meDisplayName || effectiveHandle || "you"}</span>
                    {timeMachineMark ? <TimeMachineMark /> : null}
                  </p>
                </div>
              </div>
            </div>
            <ul className="ii1-line-yours__stats" aria-label="Followers and following">
              <li>
                <span className="ii1-line-yours__stat-link">
                  <strong>{followers}</strong>
                  <span>Followers</span>
                </span>
              </li>
              <li>
                <span className="ii1-line-yours__stat-link">
                  <strong>{following}</strong>
                  <span>Following</span>
                </span>
              </li>
            </ul>
            <div className="ii1-line-yours__actions">
              <button
                type="button"
                className="ii1-line-yours__icon-btn"
                aria-label="Share Line profile"
                title="Share Line profile"
                onClick={() => void shareProfile()}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              {canManage ? (
                <Link
                  href={editHref}
                  className="ii1-line-yours__icon-btn ii1-line-yours__icon-btn--primary"
                  aria-label="Edit profile"
                  title="Edit profile"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <path
                      d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>
              ) : null}
            </div>
            {shareMsg ? (
              <p className="ii1-line-yours__share-msg" role="status">
                {shareMsg}
              </p>
            ) : null}
            {canCompose ? (
              <div className="ii1-line-yours__compose ii1-line-yours__compose--teardrop">
                <Ii1ShipLineComposer
                  variant="inline"
                  teardrop
                  seedBody={seedBody}
                  placeholder={II1_LINE_COMPOSE_PLACEHOLDER}
                  viewerHandle={_viewerHandle}
                  onShipped={() => {
                    setSeedBody("");
                    clearDropQueryParams();
                    pulseDrop();
                    void load();
                  }}
                />
              </div>
            ) : null}
          </div>
          {dropAnim ? (
            <div className={`ii1-line-drop-flight is-${dropAnim}`} aria-hidden>
              <span className="ii1-line-drop-flight__drop">
                <LineWaterDropIcon />
              </span>
              <span className="ii1-line-drop-flight__line" />
            </div>
          ) : null}
          <nav className="ii1-line-yours__tabs" aria-label="Line profile tabs">
            {(
              [
                { id: "posts", label: "Posts" },
                { id: "replies", label: "Replies" },
                { id: "reposts", label: "Reposts" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={profileTab === tab.id}
                className={`ii1-line-yours__tab${profileTab === tab.id ? " is-on" : ""}`}
                onClick={() => setProfileTab(parseYoursProfileTab(tab.id))}
              >
                {tab.label}
              </button>
            ))}
          </nav>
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

      {dropAnim && !profileMode ? (
        <div className={`ii1-line-drop-flight ii1-line-drop-flight--ladder is-${dropAnim}`} aria-hidden>
          <span className="ii1-line-drop-flight__drop">
            <LineWaterDropIcon />
          </span>
          <span className="ii1-line-drop-flight__line" />
        </div>
      ) : null}

      {loading && lines.length === 0 ? <p className="ii1-line-feed__hint">Loading…</p> : null}
      {profileMode && profileTab === "reposts" && repostsLoading && listLines.length === 0 ? (
        <p className="ii1-line-feed__hint">Loading…</p>
      ) : null}
      {error ? (
        <p className="ii1-line-feed__error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && !(profileMode && profileTab === "reposts" && repostsLoading) && listLines.length === 0 ? (
        <p className="ii1-line-feed__hint">{emptyHint}</p>
      ) : null}

      <ul
        className={`ii1-line-feed__list${profileMode ? " ii1-line-feed__list--ladder" : ""}`}
        style={profileMode ? { ["--ii1-ladder-rungs" as string]: String(Math.max(1, climbCount)) } : undefined}
      >
        {listLines.map((line, index) => {
          const climbFromGround = climbCount - index;
          return (
          <li
            key={line.id}
            id={`ii1-line-${line.id}`}
            className={`ii1-line-feed__item${focusLineId === line.id ? " is-focused" : ""}${
              profileMode ? " ii1-line-feed__item--rung" : ""
            }${pinnedLineId === line.id && profileMode && profileTab === "posts" ? " is-pinned" : ""}${
              dropPulse && index === 0 ? " is-fresh-drop" : ""
            }`}
            data-rung={profileMode ? climbFromGround : undefined}
          >
            {profileMode ? <span className="ii1-line-feed__rung-rail" aria-hidden /> : null}
            <Ii1LineCard
              line={line}
              showMeta={canManage}
              allowReply
              detailEnabled
              viewerHandle={_viewerHandle}
              viewerTimeMachineMark={viewerTimeMachineMark}
              initialChainOpen={openChain && focusLineId === line.id}
              onArchive={
                canManage && profileTab !== "reposts" && line.active ? archive : undefined
              }
              archiving={archiving === line.id}
              onPin={
                canManage &&
                profileMode &&
                profileTab === "posts" &&
                line.active &&
                !line.replyToLineId
                  ? togglePin
                  : undefined
              }
              pinned={pinnedLineId === line.id}
              onChanged={() => void load()}
            />
          </li>
          );
        })}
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

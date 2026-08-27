"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { requireIi1Account } from "@/lib/ii1/welcome-href";
import { FollowHandleButton } from "@/components/feed/FollowHandleButton";
import { Ii1PostGrid } from "@/components/feed/Ii1PostGrid";
import { Ii1ProfilePostsFeed } from "@/components/feed/Ii1ProfilePostsFeed";
import { Ii1ProfileMessages } from "@/components/feed/Ii1ProfileMessages";
import { Ii1SocialGraph } from "@/components/feed/Ii1SocialGraph";
import { ProfileAvatarCrop } from "@/components/ui/ImageFrameEditor";
import { uploadIi1ProcessMedia } from "@/lib/media/ii1-s3-upload-client";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { II1_DEMO_POSTS } from "@/lib/morpho/moment-to-ii1";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import { II1_CHRONICLE_YEARS } from "@/lib/morpho/ii1-profile-chronicle";
import {
  clampProcessStamps,
  primaryProcessFace,
  showProcessBoard,
  type Ii1Post,
} from "@/lib/morpho/post-formats";
import {
  buildChronicleYear,
  decodePinnedProjectIds,
  demoPinsNeutral,
  encodePinnedProjectIds,
  PIN_GRID_MAX,
  projectsToPins,
  pulseYearOptions,
  yearsFromPulse,
} from "@/lib/morpho/ii1-profile-data";
import { buildPublicPortfolioFeed, isSyntheticProjectMoment, type PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import { enrichProjectsWithVaultDisplayMedia, pickBestVaultLinkedMoment } from "@/lib/morpho/vault-display-media";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import {
  applyRelationLensToPost,
  profileProcessTabVisible,
  resolveViewerAuthorRelation,
} from "@/lib/social/relationship-feed";
import { parseIi1PostHash, syncIi1PostHash } from "@/lib/social/ii1-post-hash";
import { shareLinkOnly } from "@/lib/social/web-share";
import { isIi1ForkDraftMoment, isIi1MediaForkMoment } from "@/lib/ii1/fork-copy";
import { sumInboundVaultForks } from "@/lib/profile/inbound-forks";
import type { SocialCounts, SocialStanceType } from "@/lib/social/relationship-types";
import type { PrivateProfile, ProfileMoment, PublicProfile, PublicPulseSummary } from "@/types/profile";

type Tab = "feed" | "forks" | "drafts" | "process" | "tagged" | "saved" | "pulse" | "pinned";

const profileHeroIconBtn =
  "ii1-profile__btn ii1-profile__btn--circle ii1-profile__btn--icon";

function ProfileHeroPlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ProfileHeroInsightsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 19V5M4 19h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M8 15V9M12 17V7M16 13v-2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ProfileHeroEditIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ProfileHeroShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ProfileTabIcon({ id }: { id: Tab }) {
  const cn = "ii1-profile__tab--icon";
  switch (id) {
    case "feed":
      /* Posts: solid 3×3 grid */
      return (
        <svg className={cn} width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <rect x="3" y="3" width="5" height="5" rx="0.4" />
          <rect x="9.5" y="3" width="5" height="5" rx="0.4" />
          <rect x="16" y="3" width="5" height="5" rx="0.4" />
          <rect x="3" y="9.5" width="5" height="5" rx="0.4" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="0.4" />
          <rect x="16" y="9.5" width="5" height="5" rx="0.4" />
          <rect x="3" y="16" width="5" height="5" rx="0.4" />
          <rect x="9.5" y="16" width="5" height="5" rx="0.4" />
          <rect x="16" y="16" width="5" height="5" rx="0.4" />
        </svg>
      );
    case "process":
      /* Process: filmstrip / seal timeline (not vault) */
      return (
        <svg className={cn} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="3" y="5" width="18" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 5v14M17 5v14" stroke="currentColor" strokeWidth="1.5" />
          <path d="M3 9h4M3 15h4M17 9h4M17 15h4" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M10.2 9.6 15 12l-4.8 2.4V9.6Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="0.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "pinned":
      /* Vault: locked chest / safe (distinct from process filmstrip) */
      return (
        <svg className={cn} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="4" y="8" width="16" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M8 8V6.5a4 4 0 0 1 8 0V8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="12" cy="14" r="1.6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 15.6v1.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "pulse":
      return (
        <svg className={cn} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 15l3-3 2 2 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "forks":
      return (
        <svg className={cn} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="6" cy="6" r="2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="18" cy="6" r="2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="6" cy="18" r="2" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M6 8v8M18 8v1.25A5 5 0 0 1 13 14.25H6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "drafts":
      return (
        <svg className={cn} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M7 4h10l3 3v13H7V4Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M17 4v3h3M9 12h6M9 16h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "tagged":
      return (
        <svg className={cn} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="4" y="4" width="16" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M7.5 17.5c.8-2 2.5-3 4.5-3s3.7 1 4.5 3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "saved":
      return (
        <svg className={cn} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M6 4h12v16l-6-3.5L6 20V4Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    default:
      return null;
  }
}

const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"];

/** Git-fork mark for vault cards and fork tabs. */
function ProfileForkGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="6" cy="6" r="2.25" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="18" cy="6" r="2.25" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="6" cy="18" r="2.25" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M6 8.25v7.5M18 8.25v1.5A5.25 5.25 0 0 1 12.75 15H6"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ProfileVaultGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="8" width="16" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 8V6.5a4 4 0 0 1 8 0V8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="14" r="1.6" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** Process tab: filmstrip cards, not the Posts square grid. */
function ProfileProcessRail({
  posts,
  onOpen,
  empty,
}: {
  posts: Ii1Post[];
  onOpen: (id: string) => void;
  empty: ReactNode;
}) {
  if (posts.length === 0) return <>{empty}</>;
  return (
    <div className="ii1-profile__process-rail" role="list" aria-label="Process">
      {posts.map((post) => {
        const stamps = clampProcessStamps(post.process);
        const faces = stamps
          .map((s) => s.face?.url || primaryProcessFace([s])?.url || "")
          .filter(Boolean)
          .slice(0, 8);
        const lead = post.main.url || faces[0] || "";
        return (
          <button
            key={post.id}
            type="button"
            role="listitem"
            className="ii1-profile__process-card"
            onClick={() => onOpen(post.id)}
            aria-label={post.caption ? `Open process: ${post.caption.slice(0, 80)}` : "Open process"}
          >
            <div className="ii1-profile__process-card__lead">
              {lead ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={lead} alt="" loading="lazy" decoding="async" />
              ) : (
                <span className="ii1-profile__process-card__ph">Process</span>
              )}
            </div>
            <div className="ii1-profile__process-card__body">
              <div className="ii1-profile__process-strip" aria-hidden>
                {faces.length > 0 ? (
                  faces.map((url, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={`${post.id}-s${i}`} src={url} alt="" loading="lazy" decoding="async" />
                  ))
                ) : (
                  <span className="ii1-profile__process-strip__empty">No seals yet</span>
                )}
              </div>
              <p className="ii1-profile__process-card__cap">
                {post.caption?.trim() || "Process board"}
              </p>
              <span className="ii1-profile__process-card__meta">
                {stamps.length} seal{stamps.length === 1 ? "" : "s"}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export type Ii1ProfileViewProps = {
  profile?: PublicProfile;
  privateProfile?: PrivateProfile;
  moments?: ProfileMoment[];
  taggedMoments?: ProfileMoment[];
  publicProjects?: PublicProjectSummary[];
  isOwner?: boolean;
  pulse?: PublicPulseSummary | null;
  pulsePublic?: boolean;
  /** Demo mode when no real account data */
  demo?: boolean;
  initialSavedIds?: string[];
  initialLikedIds?: string[];
  pinnedProjectIds?: string[];
  /** Owner CTA for creating a post (Portfolio vs Explore). */
  createHref?: string;
  /**
   * Profile body layout:
   * - `stacked` — tabs + feed (Portfolio)
   * - `side` — feed + desktop side Pulse/Pins/year rail (Explore split; rail hides on narrow when tabs take over)
   */
  layout?: "side" | "stacked";
  socialCounts?: SocialCounts;
  viewerFollowing?: boolean;
  viewerStance?: SocialStanceType | null;
  /** Signed-in viewer who is not the owner can set edges. */
  canRelate?: boolean;
  /** Viewer is authenticated (messages tab). */
  viewerSignedIn?: boolean;
};

function Heatmap({
  contributions,
  year,
  heatmap,
}: {
  contributions: number;
  year: number;
  heatmap: number[][];
}) {
  return (
    <div className="ii1-heat" aria-label={`${contributions} contributions in ${year}`}>
      <div className="ii1-heat__head">
        <p className="ii1-heat__count">
          <strong>{contributions}</strong> contributions in {year}
        </p>
      </div>
      <div className="ii1-heat__months" aria-hidden>
        {MONTHS.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
      <div className="ii1-heat__grid" role="img" aria-label="Contribution calendar">
        {heatmap.map((week, wi) => (
          <div key={wi} className="ii1-heat__week">
            {week.map((level, di) => (
              <span key={di} className={`ii1-heat__cell ii1-heat__cell--${level}`} title={`Level ${level}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="ii1-heat__legend">
        <span>Less</span>
        <span className="ii1-heat__cell ii1-heat__cell--0" />
        <span className="ii1-heat__cell ii1-heat__cell--1" />
        <span className="ii1-heat__cell ii1-heat__cell--2" />
        <span className="ii1-heat__cell ii1-heat__cell--3" />
        <span className="ii1-heat__cell ii1-heat__cell--4" />
        <span>More</span>
      </div>
    </div>
  );
}

export function Ii1ProfileView({
  profile: initialProfile,
  privateProfile: initialPrivate,
  moments = [],
  taggedMoments = [],
  publicProjects = [],
  isOwner = false,
  pulse = null,
  pulsePublic = false,
  demo = false,
  initialSavedIds = [],
  initialLikedIds = [],
  pinnedProjectIds: initialPinned = [],
  createHref = "/explore/create",
  layout = "stacked",
  socialCounts = { friends: 0, haters: 0, lovers: 0, followers: 0, following: 0 },
  viewerFollowing = false,
  viewerStance = null,
  canRelate = false,
  viewerSignedIn = false,
}: Ii1ProfileViewProps) {
  const isSide = layout === "side";
  const router = useRouter();
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("feed");
  /** Phone / narrow: Vaults as a profile tab. Wide desktop side: vault pins stay in the rail. */
  const [phoneChrome, setPhoneChrome] = useState(false);
  /** Non-owner DM composer (Messages tab stays owner-only). */
  const [dmOpen, setDmOpen] = useState(false);
  const [profile, setProfile] = useState(
    initialProfile ?? {
      handle: "",
      displayName: "",
      tagline: "",
      bio: "",
    },
  );
  const [privateProfile, setPrivateProfile] = useState(initialPrivate);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropExistingUrl, setCropExistingUrl] = useState<string | null>(null);
  /** null = never customized (soft-default all); string[] = explicit pin order (may be empty). */
  const [pinIds, setPinIds] = useState<string[] | null>(() => decodePinnedProjectIds(initialPinned));
  const [customizingPins, setCustomizingPins] = useState(false);
  const initialPinnedKey = initialPinned.join("\0");
  const [profileProjects, setProfileProjects] = useState(publicProjects);
  const [visibilityBusyId, setVisibilityBusyId] = useState<string | null>(null);
  const [coverBusyId, setCoverBusyId] = useState<string | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const coverTargetIdRef = useRef<string | null>(null);
  const [activityLimit, setActivityLimit] = useState(4);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set(initialSavedIds));
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set(initialLikedIds));
  const [repostedIds, setRepostedIds] = useState<Set<string>>(() => new Set());
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [liveCounts, setLiveCounts] = useState(socialCounts);
  const [liveFollowing, setLiveFollowing] = useState(viewerFollowing);

  const enrichedProjects = useMemo(
    () => enrichProjectsWithVaultDisplayMedia(profileProjects, moments),
    [profileProjects, moments],
  );

  const yearOptions = useMemo(() => {
    if (demo) return pulseYearOptions();
    return yearsFromPulse(pulse, moments, enrichedProjects);
  }, [demo, pulse, moments, enrichedProjects]);

  const [year, setYear] = useState(yearOptions[0] ?? new Date().getFullYear());

  useEffect(() => {
    if (initialProfile) setProfile(initialProfile);
  }, [initialProfile]);

  useEffect(() => {
    setPrivateProfile(initialPrivate);
  }, [initialPrivate]);

  useEffect(() => {
    setLiveCounts(socialCounts);
  }, [socialCounts]);

  useEffect(() => {
    setLiveFollowing(viewerFollowing);
  }, [viewerFollowing]);

  useEffect(() => {
    setProfileProjects(publicProjects);
  }, [publicProjects]);

  useEffect(() => {
    setPinIds(decodePinnedProjectIds(initialPinned));
    // initialPinnedKey tracks contents; array identity from SSR props is unstable.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync when pin id list changes
  }, [initialPinnedKey]);

  useEffect(() => {
    if (!yearOptions.includes(year)) setYear(yearOptions[0] ?? year);
  }, [yearOptions, year]);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 1100px)");
    const apply = () => {
      const inPhonePreview = Boolean(document.querySelector(".ii1-app--phone-preview"));
      setPhoneChrome(inPhonePreview || mq.matches);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (tab === "pinned" && isSide && !phoneChrome) setTab("feed");
  }, [tab, isSide, phoneChrome]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("tab");
    if (requested === "saved" && isOwner) setTab("saved");
  }, [isOwner]);

  useEffect(() => {
    if (!viewerSignedIn && !isOwner) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/ii1/repost", { credentials: "include", cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json().catch(() => ({}));
        const ids = Array.isArray(data.reposted) ? data.reposted.map(String) : [];
        if (!cancelled) setRepostedIds(new Set(ids));
      } catch {
        // table may not exist yet
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [viewerSignedIn, isOwner]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (
      tabParam === "drafts" ||
      tabParam === "forks" ||
      tabParam === "feed" ||
      tabParam === "process" ||
      tabParam === "tagged" ||
      tabParam === "saved" ||
      tabParam === "pulse" ||
      tabParam === "pinned"
    ) {
      setTab(tabParam);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    function applyHash() {
      const parsed = parseIi1PostHash(window.location.hash);
      if (!parsed) {
        // Username / bare profile opens: never leave a Posts overlay from a prior deep link.
        setExpandedPostId(null);
        setOpenCommentsPostId(null);
        return;
      }
      setExpandedPostId(parsed.postId);
      setOpenCommentsPostId(parsed.openComments ? parsed.postId : null);
      setTab("feed");
    }

    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  function loginNextWithHash(): string {
    if (typeof window === "undefined") {
      return `/u/${encodeURIComponent(profile.handle)}`;
    }
    return `${window.location.pathname}${window.location.search}${window.location.hash}`;
  }

  function openPostFromGrid(id: string) {
    if (isSyntheticProjectMoment(id)) {
      const projectId = id.replace(/^public-project-/, "").replace(/^project-/, "");
      const pin = projectsToPins(enrichedProjects, [projectId], profile.handle)[0];
      if (pin?.href) {
        router.push(pin.href);
        return;
      }
    }
    setExpandedPostId(id);
    setOpenCommentsPostId(null);
    syncIi1PostHash(id);
  }

  function openDraftFromGrid(id: string) {
    router.push(`/explore/create?draft=${encodeURIComponent(id)}`);
  }

  function closeExpandedPost() {
    setExpandedPostId(null);
    setOpenCommentsPostId(null);
    syncIi1PostHash(null);
  }

  async function shareProfile() {
    if (!profile.handle) return;
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/u/${encodeURIComponent(profile.handle)}`
        : `/u/${encodeURIComponent(profile.handle)}`;
    try {
      const outcome = await shareLinkOnly({
        title: `@${profile.handle} on II.I`,
        text: profile.displayName || `@${profile.handle}`,
        url,
      });
      if (outcome === "copied") {
        setStatusMsg("Profile link copied");
      } else if (outcome === "unavailable") {
        setStatusMsg(url);
      }
    } catch {
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url);
          setStatusMsg("Profile link copied");
          return;
        }
      } catch {
        /* soft-fail */
      }
      setStatusMsg(url);
    }
  }

  const feedMoments = useMemo(() => {
    const publicFeed = buildPublicPortfolioFeed(moments, enrichedProjects);
    if (!isOwner) return publicFeed;
    const draftForks = moments.filter((m) => isIi1ForkDraftMoment(m) && !m.archivedAt);
    const byId = new Map(publicFeed.map((m) => [m.id, m]));
    for (const row of draftForks) {
      if (!byId.has(row.id)) byId.set(row.id, row);
    }
    return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [moments, enrichedProjects, isOwner]);

  const viewerRelation = useMemo(
    () =>
      isOwner || demo
        ? ("none" as const)
        : resolveViewerAuthorRelation({
            following: liveFollowing,
            stance: viewerStance,
          }),
    [isOwner, demo, liveFollowing, viewerStance],
  );

  const showProcessTab = demo || profileProcessTabVisible(viewerRelation, isOwner);
  const showOwnerPrivateTabs = isOwner || demo;

  const posts = useMemo(() => {
    if (demo) {
      return II1_DEMO_POSTS.filter(
        (p) =>
          p.author?.handle === profile.handle ||
          p.id.includes("portfolio") ||
          p.id.includes("atelier"),
      );
    }
    const asFeed: PortfolioFeedMoment[] = feedMoments.map((m) => ({
      ...m,
      author: m.author?.handle
        ? {
            handle: m.author.handle,
            displayName: m.author.displayName || m.author.handle,
            avatarUrl: m.author.avatarUrl,
          }
        : {
            handle: profile.handle,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
          },
      viewerRelation: isOwner ? "none" : viewerRelation,
    }));
    return momentsToIi1Posts(asFeed, { includeDemoWhenEmpty: false, prependDemo: false }).map(
      (post) => applyRelationLensToPost(post, isOwner ? "none" : viewerRelation, { isOwner }),
    );
  }, [demo, feedMoments, profile, isOwner, viewerRelation]);

  const ownPosts = useMemo(
    () =>
      posts.filter(
        (p) =>
          !isIi1MediaForkMoment({ caption: p.caption, forkParentMomentId: p.forkParentMomentId }) &&
          !p.isForkDraft,
      ),
    [posts],
  );

  const forkPosts = useMemo(
    () =>
      posts.filter(
        (p) =>
          isIi1MediaForkMoment({ caption: p.caption, forkParentMomentId: p.forkParentMomentId }) &&
          !p.isForkDraft,
      ),
    [posts],
  );

  const draftForkPosts = useMemo(
    () => posts.filter((p) => p.isForkDraft),
    [posts],
  );

  const processPosts = useMemo(() => {
    if (!showProcessTab) return [];
    if (demo) {
      return ownPosts.filter(
        (p) =>
          showProcessBoard(p.process) ||
          p.id.includes("atelier") ||
          p.id.includes("pavilion"),
      );
    }
    const behindIds = new Set(moments.filter((m) => m.kind === "behind").map((m) => m.id));
    const filtered = ownPosts.filter(
      (p) =>
        showProcessBoard(p.process) ||
        behindIds.has(p.id) ||
        moments.some((m) => m.id === p.id && m.kind === "behind"),
    );
    // Process tab is boards / BTS — never fall back to the full posts grid.
    return filtered;
  }, [demo, ownPosts, moments, showProcessTab]);

  const taggedPosts = useMemo(() => {
    if (demo || taggedMoments.length === 0) return [];
    const asFeed: PortfolioFeedMoment[] = taggedMoments.map((m) => ({
      ...m,
      author: m.author?.handle
        ? {
            handle: m.author.handle,
            displayName: m.author.displayName || m.author.handle,
            avatarUrl: m.author.avatarUrl,
          }
        : {
            handle: profile.handle,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
          },
    }));
    return momentsToIi1Posts(asFeed, { includeDemoWhenEmpty: false, prependDemo: false });
  }, [demo, taggedMoments, profile]);

  useEffect(() => {
    if (tab === "saved" && !showOwnerPrivateTabs) setTab("feed");
    if (tab === "drafts" && !showOwnerPrivateTabs) setTab("feed");
    if (tab === "process" && !showProcessTab) setTab("feed");
  }, [tab, showOwnerPrivateTabs, showProcessTab]);

  const savedPosts = useMemo(
    () => posts.filter((p) => savedIds.has(p.id)),
    [posts, savedIds],
  );

  const pinnedPosts = useMemo(() => {
    const pinnedIds = new Set(
      moments.filter((m) => Boolean(m.pinnedAt)).map((m) => m.id),
    );
    if (pinnedIds.size === 0) return [];
    return ownPosts.filter((p) => pinnedIds.has(p.id));
  }, [moments, ownPosts]);

  const expandedFeedPosts = useMemo(() => {
    const byTab: Record<Tab, Ii1Post[]> = {
      feed: ownPosts,
      forks: forkPosts,
      drafts: draftForkPosts,
      process: processPosts,
      tagged: taggedPosts,
      saved: savedPosts,
      pulse: ownPosts,
      pinned: pinnedPosts,
    };
    const preferred = byTab[tab] ?? ownPosts;
    if (expandedPostId && preferred.some((p) => p.id === expandedPostId)) return preferred;
    const fallback = [
      ownPosts,
      forkPosts,
      processPosts,
      taggedPosts,
      savedPosts,
      pinnedPosts,
      draftForkPosts,
    ].find((list) => expandedPostId && list.some((p) => p.id === expandedPostId));
    return fallback ?? preferred;
  }, [
    tab,
    expandedPostId,
    ownPosts,
    forkPosts,
    draftForkPosts,
    processPosts,
    taggedPosts,
    savedPosts,
    pinnedPosts,
  ]);

  const expandedFeedTitle =
    tab === "forks"
      ? "Forks"
      : tab === "tagged"
        ? "Tagged"
        : tab === "saved"
          ? "Saved"
          : tab === "process"
            ? "Process"
            : tab === "pinned"
              ? "Vault"
              : "Posts";

  const chronicle = useMemo(() => {
    if (demo) {
      return II1_CHRONICLE_YEARS.find((y) => y.year === year) ?? II1_CHRONICLE_YEARS[0];
    }
    return buildChronicleYear({ year, pulse, moments, projects: enrichedProjects });
  }, [demo, year, pulse, moments, enrichedProjects]);

  const pins = useMemo(() => {
    if (demo) return demoPinsNeutral();
    return projectsToPins(enrichedProjects, pinIds, profile.handle);
  }, [demo, enrichedProjects, pinIds, profile.handle]);

  /** Vault tab lists every vault (not the soft-pin subset used on the desktop rail). */
  const vaultList = useMemo(() => {
    if (demo) return demoPinsNeutral();
    return projectsToPins(enrichedProjects, null, profile.handle, { max: 200 });
  }, [demo, enrichedProjects, profile.handle]);

  /** Inbound vault forks: child projects whose fork_parent_id points at this user's vaults. */
  const forksCount = useMemo(() => sumInboundVaultForks(enrichedProjects), [enrichedProjects]);

  async function patchProfileFields(body: Record<string, unknown>) {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || data?.error || "Could not save");
    if (data.public) {
      const next = data.public as PublicProfile;
      setProfile(next);
      setDraft(next);
    }
    return data as { public?: PublicProfile; publicUrl?: string };
  }

  function onAvatarFilePicked(file: File | null) {
    if (!file || !isOwner) return;
    if (file.size > 4 * 1024 * 1024) {
      setEditError("Photo must be under 4 MB.");
      return;
    }
    setEditError(null);
    setCropExistingUrl(null);
    setCropFile(file);
  }

  function openAdjustAvatar() {
    if (!isOwner) return;
    if (!profile.avatarUrl) {
      avatarFileRef.current?.click();
      return;
    }
    setCropFile(null);
    setCropExistingUrl(sanitizeAvatarUrl(profile.avatarUrl) || profile.avatarUrl || null);
  }

  async function saveAvatarDataUrl(dataUrl: string) {
    if (!isOwner) return;
    setCropFile(null);
    setCropExistingUrl(null);
    setSaving(true);
    setEditError(null);
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `avatar-${Date.now()}.jpg`, {
        type: blob.type || "image/jpeg",
      });
      const uploaded = await uploadIi1ProcessMedia(file);
      if (uploaded.mode !== "ref") {
        throw new Error("Could not upload photo. Try again in a moment.");
      }
      const avatarUrl = sanitizeAvatarUrl(uploaded.mediaRef) || uploaded.mediaRef;
      await patchProfileFields({ avatarUrl, avatarObjectPosition: "50% 50%" });
      setStatusMsg("Photo saved");
      router.refresh();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "Could not save photo");
    } finally {
      setSaving(false);
    }
  }

  async function saveProfile() {
    if (!isOwner) return;
    setSaving(true);
    setEditError(null);
    try {
      const data = await patchProfileFields({
        handle: draft.handle.replace(/^@/, ""),
        displayName: draft.displayName.trim(),
        tagline: draft.tagline.trim(),
        bio: draft.bio.trim(),
      });
      setEditing(false);
      setStatusMsg("Profile saved");
      if (typeof data.publicUrl === "string" && data.publicUrl !== `/u/${profile.handle}`) {
        router.push(data.publicUrl);
        router.refresh();
      } else {
        router.refresh();
      }
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function togglePulsePublic() {
    if (!isOwner) return;
    const next = !(privateProfile?.pulsePublic ?? pulsePublic);
    setPrivateProfile((prev) => (prev ? { ...prev, pulsePublic: next } : prev));
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pulsePublic: next }),
      });
      setStatusMsg(next ? "Pulse is public" : "Pulse is private");
      router.refresh();
    } catch {
      setStatusMsg("Could not update pulse");
    }
  }

  async function savePins(nextIds: string[]) {
    const previous = pinIds;
    const next = nextIds.slice(0, PIN_GRID_MAX);
    setPinIds(next);
    if (!isOwner || demo) return;
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinnedProjectIds: encodePinnedProjectIds(next) }),
      });
      if (!res.ok) {
        setPinIds(previous);
        setStatusMsg("Could not save pins");
        return;
      }
      setStatusMsg("Pins updated");
    } catch {
      setPinIds(previous);
      setStatusMsg("Could not save pins");
    }
  }

  async function makeProjectPublic(projectId: string) {
    if (!isOwner || demo) return;
    setVisibilityBusyId(projectId);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: "public" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        project?: { visibility?: string };
      };
      if (!res.ok) throw new Error(data.error || "Could not make public");
      setProfileProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, visibility: "public" as const } : p)),
      );
      setStatusMsg("Fork is public on your profile");
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Could not make public");
    } finally {
      setVisibilityBusyId(null);
    }
  }

  function pickVaultCover(projectId: string) {
    if (!isOwner || demo) return;
    coverTargetIdRef.current = projectId;
    coverFileInputRef.current?.click();
  }

  async function onVaultCoverFileChange(fileList: FileList | null) {
    const projectId = coverTargetIdRef.current;
    const file = fileList?.[0];
    coverTargetIdRef.current = null;
    if (coverFileInputRef.current) coverFileInputRef.current.value = "";
    if (!projectId || !file || !isOwner || demo) return;

    setCoverBusyId(projectId);
    setStatusMsg(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch(`/api/projects/${projectId}/cover`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        project?: {
          coverMediaUrl?: string | null;
          coverMediaKind?: "photo" | "video" | null;
          coverFromMomentId?: string | null;
          displayMediaUrl?: string;
          displayMediaKind?: "photo" | "video";
          displayMediaSource?: "cover" | "moment" | "none";
        };
      };
      if (!res.ok) throw new Error(data.error || "Could not set cover");
      const next = data.project;
      setProfileProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                coverMediaUrl: next?.coverMediaUrl ?? p.coverMediaUrl,
                coverMediaKind: next?.coverMediaKind ?? p.coverMediaKind,
                coverFromMomentId: next?.coverFromMomentId ?? null,
                displayMediaUrl: next?.displayMediaUrl ?? next?.coverMediaUrl ?? p.displayMediaUrl,
                displayMediaKind: next?.displayMediaKind ?? next?.coverMediaKind ?? p.displayMediaKind,
                displayMediaSource: next?.displayMediaSource ?? "cover",
              }
            : p,
        ),
      );
      setStatusMsg("Vault cover updated");
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Could not set cover");
    } finally {
      setCoverBusyId(null);
    }
  }

  async function saveLinkedMomentAsCover(projectId: string) {
    if (!isOwner || demo) return;
    const byProject = moments.filter((m) => m.projectId === projectId && !m.archivedAt);
    const bestId = pickBestVaultLinkedMoment(byProject)?.id;
    if (!bestId) {
      setStatusMsg("No linked post media to save as cover");
      return;
    }

    setCoverBusyId(projectId);
    setStatusMsg(null);
    try {
      const form = new FormData();
      form.set("momentId", bestId);
      const res = await fetch(`/api/projects/${projectId}/cover`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        project?: {
          coverMediaUrl?: string | null;
          coverMediaKind?: "photo" | "video" | null;
          coverFromMomentId?: string | null;
          displayMediaUrl?: string;
          displayMediaKind?: "photo" | "video";
          displayMediaSource?: "cover" | "moment" | "none";
        };
      };
      if (!res.ok) throw new Error(data.error || "Could not set cover");
      const next = data.project;
      setProfileProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                coverMediaUrl: next?.coverMediaUrl ?? p.coverMediaUrl,
                coverMediaKind: next?.coverMediaKind ?? p.coverMediaKind,
                coverFromMomentId: next?.coverFromMomentId ?? bestId,
                displayMediaUrl: next?.displayMediaUrl ?? next?.coverMediaUrl ?? p.displayMediaUrl,
                displayMediaKind: next?.displayMediaKind ?? next?.coverMediaKind ?? p.displayMediaKind,
                displayMediaSource: next?.displayMediaSource ?? "cover",
              }
            : p,
        ),
      );
      setStatusMsg("Post media saved as vault cover");
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Could not set cover");
    } finally {
      setCoverBusyId(null);
    }
  }

  async function clearVaultCover(projectId: string) {
    if (!isOwner || demo) return;
    setCoverBusyId(projectId);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/cover`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not clear cover");
      setProfileProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                coverMediaUrl: null,
                coverMediaKind: null,
                coverFromMomentId: null,
              }
            : p,
        ),
      );
      setStatusMsg("Vault cover cleared");
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Could not clear cover");
    } finally {
      setCoverBusyId(null);
    }
  }

  async function toggleEngagement(kind: "like" | "save", targetId: string, on: boolean) {
    if (!requireIi1Account(viewerSignedIn, loginNextWithHash())) return;
    if (kind === "like") {
      setLikedIds((prev) => {
        const n = new Set(prev);
        if (on) n.add(targetId);
        else n.delete(targetId);
        return n;
      });
    } else {
      setSavedIds((prev) => {
        const n = new Set(prev);
        if (on) n.add(targetId);
        else n.delete(targetId);
        return n;
      });
    }
    try {
      const res = await fetch("/api/ii1/engagement", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, targetId, on }),
      });
      if (res.status === 401) {
        requireIi1Account(false, loginNextWithHash());
        return;
      }
    } catch {
      setStatusMsg("Could not update");
    }
  }

  async function toggleRepost(targetId: string, on: boolean) {
    if (!requireIi1Account(viewerSignedIn, loginNextWithHash())) return;
    const realId = targetId.startsWith("repost:") ? targetId.split(":").slice(2).join(":") : targetId;
    setRepostedIds((prev) => {
      const n = new Set(prev);
      if (on) n.add(realId);
      else n.delete(realId);
      return n;
    });
    try {
      const res = await fetch("/api/ii1/repost", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId: realId, on }),
      });
      if (res.status === 401) {
        requireIi1Account(false, loginNextWithHash());
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg(data?.message || "Could not repost");
        setRepostedIds((prev) => {
          const n = new Set(prev);
          if (on) n.delete(realId);
          else n.add(realId);
          return n;
        });
        return;
      }
      setStatusMsg(on ? "Reposted to your feed" : "Repost removed");
    } catch {
      setStatusMsg("Could not repost");
    }
  }

  function engagementProps(postId: string) {
    const realId = postId.startsWith("repost:") ? postId.split(":").slice(2).join(":") : postId;
    return {
      liked: likedIds.has(postId) || likedIds.has(realId),
      saved: savedIds.has(postId) || savedIds.has(realId),
      reposted: repostedIds.has(realId),
      onLike: (on: boolean) => void toggleEngagement("like", realId, on),
      onSave: (on: boolean) => void toggleEngagement("save", realId, on),
      onRepost: (on: boolean) => void toggleRepost(realId, on),
    };
  }

  const visibleActivity = chronicle.activity.slice(0, activityLimit);

  const yearNav = (variant: "row" | "rail") => (
    <nav
      className={variant === "row" ? "ii1-years ii1-years--row" : "ii1-years ii1-years--rail"}
      aria-label={variant === "row" ? "Year" : "Years"}
    >
      {yearOptions.map((y) => (
        <button
          key={y}
          type="button"
          className={`ii1-years__btn${y === year ? " is-active" : ""}`}
          aria-pressed={y === year}
          onClick={() => {
            setYear(y);
            setActivityLimit(4);
          }}
        >
          {y}
        </button>
      ))}
    </nav>
  );

  const activityBlock = (
    <div className="ii1-chron-act">
      <h3 className="ii1-chron-act__month">{chronicle.activityMonth}</h3>
      <ul className="ii1-chron-act__list">
        {visibleActivity.map((item) => {
          if (item.kind === "commits") {
            return (
              <li key={item.id} className="ii1-chron-act__item">
                <p className="ii1-chron-act__summary">{item.summary}</p>
                <div className="ii1-chron-act__repo">
                  <span>{item.detail}</span>
                  <span className="ii1-chron-act__bar" style={{ width: `${item.bar}%` }} />
                </div>
              </li>
            );
          }
          if (item.kind === "publish") {
            return (
              <li key={item.id} className="ii1-chron-act__item">
                <p className="ii1-chron-act__summary">{item.summary}</p>
                <article className="ii1-chron-act__card">
                  <h4>{item.title}</h4>
                  <p>{item.body}</p>
                  <span className="ii1-chron-act__delta">{item.delta}</span>
                </article>
              </li>
            );
          }
          return (
            <li key={item.id} className="ii1-chron-act__item">
              <p className="ii1-chron-act__summary">{item.summary}</p>
              <div className="ii1-chron-act__badges">
                {item.badges.map((b) =>
                  b === "start a post" && (isOwner || demo) ? (
                    <Link key={b} href={createHref} className="ii1-chron-act__cta">
                      {b}
                    </Link>
                  ) : (
                    <span key={b}>{b}</span>
                  ),
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {activityLimit < chronicle.activity.length ? (
        <button
          type="button"
          className="ii1-chron-act__more"
          onClick={() => setActivityLimit((n) => n + 4)}
        >
          Show more activity
        </button>
      ) : null}
    </div>
  );

  const pinsPicker =
    customizingPins && isOwner ? (
      <div className="ii1-pins__picker">
        {profileProjects.length === 0 ? (
          <p className="ii1-profile__empty">
            Fork a vault or make a project public to pin it here.
          </p>
        ) : (
          profileProjects.map((p) => {
            const checked = pinIds == null ? true : pinIds.includes(p.id);
            const vis = p.visibility ?? "public";
            return (
              <label key={p.id} className="ii1-pins__pick">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    const base =
                      pinIds == null
                        ? profileProjects.map((x) => x.id).slice(0, PIN_GRID_MAX)
                        : [...pinIds];
                    let next = e.target.checked
                      ? [...new Set([...base, p.id])]
                      : base.filter((id) => id !== p.id);
                    if (next.length > PIN_GRID_MAX) next = next.slice(0, PIN_GRID_MAX);
                    void savePins(next);
                  }}
                />
                <span>
                  {p.title}
                  {p.forkParentId ? " · fork" : ""}
                  {vis !== "public" ? ` · ${vis}` : ""}
                </span>
              </label>
            );
          })
        )}
      </div>
    ) : null;

  const pinsGridFor = (
    pinRows: typeof pins,
    emptyOwner: string,
    emptyVisitor: string,
    opts?: { allowUnpin?: boolean },
  ) => (
    <div className="ii1-pins__grid">
      <input
        ref={coverFileInputRef}
        type="file"
        accept="image/*,video/*"
        className="ii1-sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => void onVaultCoverFileChange(e.target.files)}
      />
      {pinRows.map((pin) => {
        const chronographHref = pin.href ?? `/projects/${pin.id}#chronicle`;
        const visLabel =
          pin.visibility === "private"
            ? "Private"
            : pin.visibility === "unlisted"
              ? "Unlisted"
              : "Public";
        const showMakePublic =
          isOwner && pin.isFork && pin.visibility && pin.visibility !== "public";
        const allowUnpin = Boolean(opts?.allowUnpin);
        const mediaUrl = pin.displayMediaUrl
          ? resolveMomentMediaRef(pin.displayMediaUrl) ?? pin.displayMediaUrl
          : "";
        const isVideo = pin.displayMediaKind === "video";
        return (
          <article key={pin.id} className="ii1-pin-card">
            <Link href={chronographHref} className="ii1-pin-card__media" aria-label={`Open ${pin.name}`}>
              {mediaUrl && !isVideo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl} alt="" className="ii1-pin-card__media-el" loading="lazy" decoding="async" />
              ) : mediaUrl && isVideo ? (
                <video
                  className="ii1-pin-card__media-el"
                  src={mediaUrl}
                  muted
                  playsInline
                  loop
                  autoPlay
                  preload="metadata"
                />
              ) : (
                <span className="ii1-pin-card__media-empty" aria-hidden>
                  {pin.isFork ? <ProfileForkGlyph size={22} /> : <ProfileVaultGlyph size={22} />}
                </span>
              )}
              {isVideo && mediaUrl ? (
                <span className="ii1-pin-card__media-play" aria-hidden>
                  ▶
                </span>
              ) : null}
            </Link>
            <div className="ii1-pin-card__top">
              <span className="ii1-pin-card__icon" aria-hidden>
                {pin.isFork ? <ProfileForkGlyph /> : <ProfileVaultGlyph />}
              </span>
              <h3 className="ii1-pin-card__name">
                <Link href={chronographHref} className="ii1-pin-card__link">
                  {pin.name}
                </Link>
              </h3>
              <span className="ii1-pin-card__vis">{visLabel}</span>
              {allowUnpin && isOwner ? (
                <button
                  type="button"
                  className="ii1-pin-card__more"
                  aria-label={`Unpin ${pin.name}`}
                  onClick={() => {
                    const remaining =
                      pinIds != null
                        ? pinIds.filter((id) => id !== pin.id)
                        : profileProjects.filter((p) => p.id !== pin.id).map((p) => p.id);
                    void savePins(remaining);
                  }}
                >
                  ···
                </button>
              ) : (
                <span className="ii1-pin-card__more" aria-hidden />
              )}
            </div>
            <p className="ii1-pin-card__desc">{pin.description}</p>
            <div className="ii1-pin-card__meta">
              <span>
                <i style={{ background: pin.accent }} />
                {pin.kind}
              </span>
              <Link href={chronographHref} className="ii1-pin-card__tm">
                Chronicle
              </Link>
              {isOwner && !demo ? (
                <button
                  type="button"
                  className="ii1-pin-card__cover"
                  disabled={coverBusyId === pin.id}
                  onClick={() => pickVaultCover(pin.id)}
                >
                  {coverBusyId === pin.id
                    ? "Saving…"
                    : pin.displayMediaSource === "cover"
                      ? "Change cover"
                      : "Set cover"}
                </button>
              ) : null}
              {isOwner && !demo && pin.displayMediaSource === "moment" ? (
                <button
                  type="button"
                  className="ii1-pin-card__cover"
                  disabled={coverBusyId === pin.id}
                  onClick={() => void saveLinkedMomentAsCover(pin.id)}
                >
                  Save post as cover
                </button>
              ) : null}
              {isOwner && !demo && pin.displayMediaSource === "cover" ? (
                <button
                  type="button"
                  className="ii1-pin-card__cover ii1-pin-card__cover--clear"
                  disabled={coverBusyId === pin.id}
                  onClick={() => void clearVaultCover(pin.id)}
                >
                  Clear cover
                </button>
              ) : null}
              {showMakePublic ? (
                <button
                  type="button"
                  className="ii1-pin-card__publish"
                  disabled={visibilityBusyId === pin.id}
                  onClick={() => void makeProjectPublic(pin.id)}
                >
                  {visibilityBusyId === pin.id ? "Publishing…" : "Make public"}
                </button>
              ) : null}
            </div>
          </article>
        );
      })}
      {pinRows.length === 0 ? (
        <p className="ii1-profile__empty">{isOwner ? emptyOwner : emptyVisitor}</p>
      ) : null}
    </div>
  );

  const pinsGrid = pinsGridFor(
    pins,
    "No pinned projects yet. Forks you own show here even while private.",
    "No pinned projects yet.",
    { allowUnpin: true },
  );

  const vaultsGrid = pinsGridFor(
    vaultList,
    "No vaults yet. Create a vault from Desk or Chronicle, then it appears here.",
    "No public vaults yet.",
  );

  const pulseToggle = isOwner ? (
    <button type="button" className="ii1-pins__customize" onClick={() => void togglePulsePublic()}>
      {isSide
        ? `Contribution settings · pulse ${(privateProfile?.pulsePublic ?? pulsePublic) ? "on" : "off"}`
        : `Pulse ${(privateProfile?.pulsePublic ?? pulsePublic) ? "on" : "off"}`}
    </button>
  ) : (
    <span className="ii1-heat__settings">Public pulse</span>
  );

  const pinsCustomize = isOwner ? (
    <button
      type="button"
      className="ii1-pins__customize"
      onClick={() => setCustomizingPins((v) => !v)}
    >
      {customizingPins ? "Done" : isSide ? "Customize your pins" : "Customize"}
    </button>
  ) : null;

  /** Phone profile strip includes Vault. Wide desktop side keeps vault pins in the rail. */
  const showPinnedTab = !isSide || phoneChrome;
  const isTight = phoneChrome || !isSide;

  const tabItems: Array<[Tab, string]> = [["feed", "Posts"]];
  if (showProcessTab) tabItems.push(["process", "Process"]);
  if (showPinnedTab) tabItems.push(["pinned", "Vault"]);
  if (showPinnedTab && (pulse || isOwner || demo)) tabItems.push(["pulse", "Pulse"]);
  tabItems.push(["forks", "Forks"], ["tagged", "Tagged"]);
  if (showOwnerPrivateTabs) tabItems.push(["drafts", "Drafts"], ["saved", "Saved"]);

  const tabs = (
    <div className="ii1-profile__tabs-row">
      <div
        className={`ii1-profile__tabs${showPinnedTab ? " ii1-profile__tabs--phone" : ""}`}
        role="tablist"
        aria-label="Profile sections"
      >
        {tabItems.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`ii1-profile__tab${tab === id ? " is-active" : ""}${
              id === "pinned" ? " ii1-profile__tab--pin" : ""
            }`}
            role="tab"
            aria-selected={tab === id}
            aria-label={label}
            onClick={() => {
              setDmOpen(false);
              setTab(id);
            }}
          >
            <ProfileTabIcon id={id} />
            <span className="ii1-profile__tab-label">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const gridBleed =
    isTight && (tab === "feed" || tab === "forks" || tab === "drafts" || tab === "tagged" || tab === "saved");
  const gridWrapClass = `ii1-profile__grid-wrap${gridBleed ? " ii1-profile__grid-wrap--bleed" : ""}`;

  const stream = (
    <div
      className={
        tab === "feed" ||
        tab === "tagged" ||
        tab === "forks" ||
        tab === "drafts" ||
        tab === "saved"
          ? gridWrapClass
          : tab === "pinned" || tab === "process"
            ? "ii1-profile__vault-wrap"
            : isSide
              ? "ii1-profile__ig"
              : "ii1-profile__stream"
      }
    >
      {tab === "feed" ? (
        <>
          <Ii1PostGrid
            posts={ownPosts}
            onOpen={openPostFromGrid}
            showOwnerViews={isOwner || demo}
            empty={
              <p className="ii1-profile__empty">
                No public posts yet.{" "}
                {isOwner ? <Link href={createHref}>Share your first process.</Link> : null}
              </p>
            }
          />
        </>
      ) : null}

      {tab === "pinned" ? (
        <div className="ii1-pins ii1-pins--vault-tab" aria-label="Vault">
          <div className="ii1-pins__head">
            <h2 className="ii1-pins__title">Vault</h2>
            {isOwner ? pinsCustomize : null}
          </div>
          {pinsPicker}
          {vaultsGrid}
        </div>
      ) : null}

      {tab === "forks" ? (
        <Ii1PostGrid
          posts={forkPosts}
          onOpen={openPostFromGrid}
          showOwnerViews={isOwner || demo}
          empty={
            <p className="ii1-profile__empty">
              {isOwner
                ? "Published forks of other posts show here, not in Posts."
                : "No forks yet."}
            </p>
          }
        />
      ) : null}

      {tab === "drafts" && showOwnerPrivateTabs ? (
        <Ii1PostGrid
          posts={draftForkPosts}
          onOpen={openDraftFromGrid}
          empty={
            <p className="ii1-profile__empty">
              Fork drafts stay here until you post. Tap Fork on a post to start one.
            </p>
          }
        />
      ) : null}

      {tab === "tagged" ? (
        <Ii1PostGrid
          posts={taggedPosts}
          onOpen={openPostFromGrid}
          showOwnerViews={isOwner || demo}
          empty={<p className="ii1-profile__empty">No tagged posts yet.</p>}
        />
      ) : null}

      {tab === "process" && showProcessTab ? (
        <ProfileProcessRail
          posts={processPosts}
          onOpen={openPostFromGrid}
          empty={
            <p className="ii1-profile__empty">
              Process boards appear here as seal strips, not the Posts grid. Publish a post with
              multiple process seals, or a behind-the-scenes moment.
            </p>
          }
        />
      ) : null}

      {tab === "saved" && showOwnerPrivateTabs ? (
        <Ii1PostGrid
          posts={savedPosts}
          onOpen={openPostFromGrid}
          empty={
            <p className="ii1-profile__empty">Saved posts appear here. Tap the bookmark on any post.</p>
          }
        />
      ) : null}

      {tab === "pulse" ? (
        <div className="ii1-profile__pulse-tab" aria-label="Pulse">
          <div className="ii1-heat-wrap">
            <div className="ii1-heat__settings-row">
              {yearNav("row")}
              {isOwner ? pulseToggle : null}
            </div>
            <Heatmap
              contributions={chronicle.contributions}
              year={chronicle.year}
              heatmap={chronicle.heatmap}
            />
          </div>
          {activityBlock}
        </div>
      ) : null}

      {dmOpen && !showOwnerPrivateTabs ? (
        <div className="ii1-msgs-popup" role="dialog" aria-modal="true" aria-label="Message">
          <div className="ii1-msgs-popup__panel">
          <div className="ii1-profile__expand-bar">
            <p className="ii1-profile__expand-label">Message @{profile.handle}</p>
            <button type="button" className="ii1-profile__btn" onClick={() => setDmOpen(false)}>
              Close
            </button>
          </div>
          <Ii1ProfileMessages
            peerHandle={profile.handle}
            isOwner={false}
            viewerSignedIn={viewerSignedIn}
          />
          </div>
        </div>
      ) : null}
    </div>
  );

  const showAvatarCrop = Boolean(cropFile || cropExistingUrl);
  const avatarSrc = sanitizeAvatarUrl(profile.avatarUrl);
  const avatarInitials = (profile.displayName || profile.handle || "ES")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <section
      className={`ii1-profile ii1-profile--${isSide ? "side" : "stacked"}${isTight ? " ii1-profile--tight" : ""}`}
      aria-label="Profile"
      data-layout={isSide ? "side" : "stacked"}
    >
      {showAvatarCrop ? (
        <ProfileAvatarCrop
          file={cropFile ?? undefined}
          imageUrl={cropExistingUrl ?? undefined}
          onCancel={() => {
            setCropFile(null);
            setCropExistingUrl(null);
          }}
          onConfirm={(dataUrl) => void saveAvatarDataUrl(dataUrl)}
        />
      ) : null}
      <header className="ii1-profile__hero">
        <div className="ii1-profile__avatar-wrap">
          {isOwner && editing ? (
            <button
              type="button"
              className="ii1-profile__avatar is-editable"
              onClick={openAdjustAvatar}
              disabled={saving}
              aria-label="Change profile photo"
            >
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarSrc}
                  alt=""
                  style={
                    profile.avatarObjectPosition
                      ? { objectPosition: profile.avatarObjectPosition }
                      : undefined
                  }
                />
              ) : (
                <span>{avatarInitials}</span>
              )}
            </button>
          ) : (
            <div className="ii1-profile__avatar" aria-hidden>
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarSrc}
                  alt=""
                  style={
                    profile.avatarObjectPosition
                      ? { objectPosition: profile.avatarObjectPosition }
                      : undefined
                  }
                />
              ) : (
                <span>{avatarInitials}</span>
              )}
            </div>
          )}
          {isOwner && editing ? (
            <>
              <input
                ref={avatarFileRef}
                type="file"
                accept="image/*"
                className="ii1-profile__avatar-input"
                onChange={(e) => onAvatarFilePicked(e.target.files?.[0] ?? null)}
              />
              <div className="ii1-profile__avatar-actions">
                <button type="button" className="ii1-profile__avatar-hint" onClick={openAdjustAvatar}>
                  {profile.avatarUrl ? "Adjust photo" : "Add photo"}
                </button>
                {profile.avatarUrl ? (
                  <button
                    type="button"
                    className="ii1-profile__avatar-hint"
                    onClick={() => avatarFileRef.current?.click()}
                  >
                    Upload new
                  </button>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
        <div className="ii1-profile__identity">
          {editing ? (
            <div className="ii1-profile__edit">
              <label>
                Display name
                <input
                  value={draft.displayName}
                  onChange={(e) => setDraft((d) => ({ ...d, displayName: e.target.value }))}
                />
              </label>
              <label>
                Handle
                <input
                  value={draft.handle}
                  onChange={(e) => setDraft((d) => ({ ...d, handle: e.target.value }))}
                />
              </label>
              <label>
                Tagline
                <input
                  value={draft.tagline}
                  onChange={(e) => setDraft((d) => ({ ...d, tagline: e.target.value }))}
                />
              </label>
              <label>
                Bio
                <textarea
                  rows={3}
                  value={draft.bio}
                  onChange={(e) => setDraft((d) => ({ ...d, bio: e.target.value }))}
                />
              </label>
              {editError ? <p className="ii1-profile__error">{editError}</p> : null}
              <div className="ii1-profile__actions">
                <button
                  type="button"
                  className="ii1-profile__btn ii1-profile__btn--primary"
                  disabled={saving}
                  onClick={() => void saveProfile()}
                >
                  {saving ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  className="ii1-profile__btn"
                  onClick={() => {
                    setDraft(profile);
                    setEditing(false);
                    setEditError(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="ii1-profile__handle-row ii1-profile__handle-row--top">
                <p className="ii1-profile__handle">@{profile.handle}</p>
              </div>
              <div className="ii1-profile__name-row">
                <h1 className="ii1-profile__name">{profile.displayName}</h1>
                {!isOwner && profile.handle ? (
                  <FollowHandleButton
                    handle={profile.handle}
                    initialFollowing={liveFollowing}
                    variant="inline"
                    demo={demo}
                    signedIn={canRelate || demo || viewerSignedIn}
                    loginNext={`/u/${profile.handle}`}
                    onFollowingChange={setLiveFollowing}
                    onCountsChange={setLiveCounts}
                  />
                ) : null}
              </div>
              {profile.tagline ? <p className="ii1-profile__tagline">{profile.tagline}</p> : null}
              {profile.bio ? <p className="ii1-profile__bio">{profile.bio}</p> : null}
              <div className="ii1-profile__metrics">
                {profile.handle ? (
                  <Ii1SocialGraph
                    handle={profile.handle}
                    counts={
                      demo
                        ? { friends: 12, haters: 3, lovers: 8, followers: 23, following: 24 }
                        : liveCounts
                    }
                    isOwner={isOwner}
                    viewerFollowing={liveFollowing}
                    viewerStance={viewerStance}
                    canRelate={canRelate || demo}
                    onFollowingChange={setLiveFollowing}
                    onCountsChange={setLiveCounts}
                    metrics={{
                      forks: demo ? 18 : forksCount,
                      posts: ownPosts.length,
                      vaults: demo ? vaultList.length || 3 : profileProjects.length,
                      contributions: chronicle.contributions,
                      onPosts: () => {
                        setDmOpen(false);
                        setTab("feed");
                      },
                      onVaults: () => {
                        if (!showPinnedTab) return;
                        setDmOpen(false);
                        setTab("pinned");
                      },
                      onContributions: () => {
                        if (!(pulse || isOwner || demo)) return;
                        setDmOpen(false);
                        setTab("pulse");
                      },
                    }}
                  />
                ) : null}
              </div>
              <div className="ii1-profile__actions ii1-profile__actions--icons">
                {isOwner || demo ? (
                  <>
                    <Link
                      href={createHref}
                      className={`${profileHeroIconBtn} ii1-profile__btn--primary`}
                      aria-label="New post"
                      title="New post"
                    >
                      <ProfileHeroPlusIcon />
                    </Link>
                    <Link
                      href="/explore/insights"
                      className={`${profileHeroIconBtn} ii1-profile__btn--icon-surface`}
                      aria-label="Insights"
                      title="Insights"
                    >
                      <ProfileHeroInsightsIcon />
                    </Link>
                    <button
                      type="button"
                      className={`${profileHeroIconBtn} ii1-profile__btn--icon-surface`}
                      aria-label="Edit profile"
                      title="Edit profile"
                      onClick={() => {
                        if (!isOwner && !demo) return;
                        if (!isOwner) {
                          setStatusMsg("Sign in to edit your profile");
                          return;
                        }
                        setDraft(profile);
                        setEditing(true);
                      }}
                    >
                      <ProfileHeroEditIcon />
                    </button>
                    <button
                      type="button"
                      className={`${profileHeroIconBtn} ii1-profile__btn--icon-surface`}
                      aria-label="Share profile"
                      title="Share profile"
                      onClick={() => void shareProfile()}
                    >
                      <ProfileHeroShareIcon />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="ii1-profile__btn ii1-profile__btn--primary"
                      onClick={() => {
                        setTab("feed");
                        setDmOpen(true);
                      }}
                    >
                      Message
                    </button>
                    <Link href="/begin" className="ii1-profile__btn">
                      Begin with Esi
                    </Link>
                  </>
                )}
              </div>
            </>
          )}
          {statusMsg ? <p className="ii1-profile__status">{statusMsg}</p> : null}
        </div>
      </header>

      {isSide ? (
        <>
          {tabs}
          <div className="ii1-profile__split">
            {stream}
            {!phoneChrome ? (
              <aside className="ii1-profile__gh" aria-label="Chronicle">
                <div className="ii1-profile__gh-main">
                  {pinnedPosts.length > 0 ? (
                    <div className="ii1-pins ii1-pins--posts" aria-label="Vault posts">
                      <div className="ii1-pins__head">
                        <h2 className="ii1-pins__title">Vault posts</h2>
                      </div>
                      <Ii1PostGrid posts={pinnedPosts} onOpen={openPostFromGrid} />
                    </div>
                  ) : null}

                  <div className="ii1-pins">
                    <div className="ii1-pins__head">
                      <h2 className="ii1-pins__title">Pinned</h2>
                      {pinsCustomize}
                    </div>
                    {pinsPicker}
                    {pinsGrid}
                  </div>

                  <div className="ii1-heat-wrap">
                    <div className="ii1-heat__settings-row">{pulseToggle}</div>
                    <Heatmap
                      contributions={chronicle.contributions}
                      year={chronicle.year}
                      heatmap={chronicle.heatmap}
                    />
                  </div>

                  {activityBlock}
                </div>
                {yearNav("rail")}
              </aside>
            ) : null}
          </div>
        </>
      ) : (
        <>
          {tabs}
          {stream}
        </>
      )}
      <Ii1ProfilePostsFeed
        open={Boolean(
          expandedPostId && expandedFeedPosts.some((p) => p.id === expandedPostId),
        )}
        posts={expandedFeedPosts}
        seedId={expandedPostId}
        onClose={closeExpandedPost}
        title={expandedFeedTitle}
        handle={profile.handle}
        headerAction={
          !isOwner && profile.handle ? (
            <FollowHandleButton
              handle={profile.handle}
              initialFollowing={liveFollowing}
              variant="inline"
              demo={demo}
              signedIn={canRelate || demo || viewerSignedIn}
              loginNext={`/u/${profile.handle}`}
              onFollowingChange={setLiveFollowing}
              onCountsChange={setLiveCounts}
            />
          ) : null
        }
        engagementProps={engagementProps}
        initialCommentsOpen={Boolean(
          expandedPostId && openCommentsPostId === expandedPostId,
        )}
        viewerSignedIn={viewerSignedIn || isOwner || demo}
        viewerHandle={isOwner ? profile.handle : null}
        profileHandle={profile.handle}
      />
    </section>
  );
}

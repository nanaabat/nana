"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { markVaultOpenedFrom } from "@/lib/navigation/vault-return";
import { readVerseReturn, saveVerseReturn } from "@/lib/projects/verse-return-state";
import { ProjectCard } from "./ProjectCard";
import { PaidPlanMark } from "./PaidPlanMark";
import { VaultFaceMedia } from "./VaultFaceMedia";
import { VaultsFloatingDock, type VaultsDockSurface } from "./VaultsFloatingDock";
import { VaultPhoneChrome } from "./VaultPhoneChrome";
import {
  VerseVaultPost,
  type VerseFeedCard,
  type VerseTraceTarget,
  type VerseVaultHit,
} from "./VerseVaultPost";
import { TracePaperModal } from "./TracePaperModal";
import { partitionVaultMembership } from "@/lib/projects/vault-membership";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import {
  buildVaultsPulseFromBurnDays,
  buildVaultsPulseFromProjects,
  formatMnemPulseHover,
  formatVaultsPulseHover,
  vaultsPulseYearOptions,
  type VaultsPulseCell,
} from "@/lib/projects/vaults-pulse";
import { vaultPrideStreaksFromDays } from "@/lib/projects/vault-pride-streaks";
import { vaultSealCount } from "@/lib/projects/vault-seals";
import {
  VAULT_WORLD_IDS,
  VAULT_WORLD_LABELS,
  type VaultWorldId,
} from "@/lib/projects/vault-engagement";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { isVaultProductHost } from "@/lib/config/public-hosts";
import {
  vaultversePersonHref,
  vaultverseProfileHref,
} from "@/lib/vaultverse/profile-href";
import type { ProjectWithMeta } from "@/types/project";
import type { PlanSlug } from "@/types/user";

type VaultverseMode = "trending" | "pills" | "explore";

type ProfileSeed = {
  handle?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  joinedLabel?: string | null;
};

type VaultverseUser = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  tagline: string;
};

type VaultverseVault = VerseVaultHit & {
  state_count?: number;
  vault_world?: string | null;
};

interface ProjectListProps {
  projects: ProjectWithMeta[];
  canCreateProject: boolean;
  /** Public /vault home opens Verse instead of the signed-in Vaurs desk. */
  initialSurface?: VaultsDockSurface;
  /** Phone vault chrome (verse dock) for guests on /vault and vault.tryesi.com. */
  vaultPhone?: boolean;
  createProjectHref?: string;
  onCreateProject?: () => void;
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
  onCoverChange?: (
    projectId: string,
    coverPreviewUrl: string,
    coverMediaKind?: "image" | "video" | null,
  ) => void;
  profile?: ProfileSeed | null;
  plan?: PlanSlug;
  refreshing?: boolean;
}

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

function VaursShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function VaursEditIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MasonryGrid({
  projects,
  ownedProjects,
  pinIds,
  onPinsChange,
  onCoverChange,
  slim = false,
}: {
  projects: ProjectWithMeta[];
  ownedProjects: ProjectWithMeta[];
  pinIds?: string[] | null;
  onPinsChange?: (next: string[]) => void;
  onCoverChange?: (
    projectId: string,
    coverPreviewUrl: string,
    coverMediaKind?: "image" | "video" | null,
  ) => void;
  slim?: boolean;
}) {
  return (
    <div className={`esi-vault-masonry${slim ? " esi-vault-masonry--slim" : ""}`}>
      {projects.map((p) => (
        <div key={p.id} className="esi-vault-masonry__item">
          <ProjectCard
            project={p}
            pinIds={pinIds}
            ownedProjects={ownedProjects}
            onPinsChange={onPinsChange}
            onCoverChange={onCoverChange}
            stillsOnly={slim}
          />
        </div>
      ))}
    </div>
  );
}

function VaultCardPill({
  href,
  cover,
  coverKind,
  title,
  index,
  focused,
  onFocus,
}: {
  href: string;
  cover?: string | null;
  coverKind?: "image" | "video" | null;
  title: string;
  index: number;
  focused: boolean;
  onFocus: () => void;
}) {
  const h = (index % 4) + 1;
  return (
    <li
      className={`esi-vv-card-pill-item${focused ? " is-open" : ""}`}
      style={{ ["--pill-i" as string]: index }}
    >
      <Link
        href={href}
        className={`esi-vv-card-pill esi-vv-card-pill--h${h}${focused ? " is-on" : ""}`}
        aria-label={title}
        onClick={markVaultOpenedFrom}
        onFocus={onFocus}
        onMouseEnter={onFocus}
      >
        <span className="esi-vv-card-pill__media">
          {cover ? (
            <VaultFaceMedia src={cover} kind={coverKind} />
          ) : (
            <span className="esi-vv-card-pill__empty" />
          )}
        </span>
        <span className="esi-vv-card-pill__title">{title}</span>
      </Link>
    </li>
  );
}

function isPublicVaultHomePath(pathname: string | null | undefined): boolean {
  const path = (pathname || "").replace(/\/+$/, "") || "/";
  return path === "/vault";
}

function defaultSurface(): VaultsDockSurface {
  if (typeof window === "undefined") return "vaurs";
  const fromQuery = new URLSearchParams(window.location.search).get("tab");
  if (fromQuery === "vaultverse" || fromQuery === "verse" || fromQuery === "vaults" || fromQuery === "vaurs") {
    return fromQuery;
  }
  // vault.tryesi.com and the public /vault index open on Verse.
  if (isVaultProductHost(window.location.hostname) || isPublicVaultHomePath(window.location.pathname)) {
    return "verse";
  }
  return "vaurs";
}

export function ProjectList({
  projects,
  canCreateProject,
  initialSurface,
  vaultPhone = false,
  createProjectHref = "/projects/new",
  onCreateProject,
  pinIds = null,
  onPinsChange,
  onCoverChange,
  profile = null,
  plan = "free",
  refreshing = false,
}: ProjectListProps) {
  const router = useRouter();
  const [tab, setTab] = useState<VaultsDockSurface>(initialSurface ?? "vaurs");
  const [vvMode, setVvMode] = useState<VaultverseMode>("trending");
  const [vvWorld, setVvWorld] = useState<VaultWorldId | "all">("all");
  const [query, setQuery] = useState("");
  const [vvUsers, setVvUsers] = useState<VaultverseUser[]>([]);
  const [vvVaults, setVvVaults] = useState<VaultverseVault[]>([]);
  const [versePosts, setVersePosts] = useState<VerseFeedCard[]>([]);
  const [vvLoading, setVvLoading] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const requestVersion = useRef(0);
  const [pillFocus, setPillFocus] = useState<string | null>(null);
  const [pillsReady, setPillsReady] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [pulseHover, setPulseHover] = useState<string | null>(null);
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceTarget, setTraceTarget] = useState<VerseTraceTarget | null>(null);
  const [vaultAppHost, setVaultAppHost] = useState(
    () =>
      vaultPhone ||
      (typeof window !== "undefined" &&
        (isVaultProductHost(window.location.hostname) ||
          isPublicVaultHomePath(window.location.pathname))),
  );

  const restoredVerse = useRef(false);
  const pendingScroll = useRef<number | null>(null);
  const scrollTopRef = useRef(0);
  const returnRef = useRef({ tab, versePosts, nextOffset, query, vvMode, vvWorld });
  returnRef.current = { tab, versePosts, nextOffset, query, vvMode, vvWorld };

  useEffect(() => {
    setVaultAppHost(
      isVaultProductHost(window.location.hostname) ||
        isPublicVaultHomePath(window.location.pathname),
    );
    const surface = defaultSurface();
    setTab(surface);
    const back = readVerseReturn<VerseFeedCard, VaultverseMode, VaultWorldId | "all">(surface);
    if (back) {
      if (surface === "verse" && back.posts.length) {
        restoredVerse.current = true;
        setVersePosts(back.posts);
        setNextOffset(back.nextOffset);
      }
      if (surface === "vaultverse") {
        setQuery(back.query || "");
        setVvMode(back.mode);
        setVvWorld(back.world);
      }
      pendingScroll.current = back.scrollTop || 0;
    }
    const syncTab = () => setTab(defaultSurface());
    window.addEventListener("popstate", syncTab);

    const scroller = document.querySelector(".esi-workspace__content");
    const onScroll = () => {
      scrollTopRef.current = scroller?.scrollTop || window.scrollY || 0;
    };
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    const persist = () => {
      const s = returnRef.current;
      if (s.tab !== "verse" && s.tab !== "vaultverse") return;
      saveVerseReturn({
        tab: s.tab,
        posts: s.tab === "verse" ? s.versePosts : [],
        nextOffset: s.nextOffset,
        query: s.query,
        mode: s.vvMode,
        world: s.vvWorld,
        scrollTop: scrollTopRef.current,
      });
    };
    window.addEventListener("pagehide", persist);
    return () => {
      persist();
      window.removeEventListener("popstate", syncTab);
      window.removeEventListener("pagehide", persist);
      scroller?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useLayoutEffect(() => {
    const top = pendingScroll.current;
    if (top == null) return;
    if (tab === "verse" && versePosts.length === 0) return;
    if (tab === "vaultverse" && (vvLoading || (vvVaults.length === 0 && vvUsers.length === 0))) return;
    pendingScroll.current = null;
    const restore = () => {
      const scroller = document.querySelector(".esi-workspace__content");
      if (scroller && scroller.scrollHeight > scroller.clientHeight) scroller.scrollTop = top;
      else window.scrollTo({ top });
      scrollTopRef.current = top;
    };
    restore();
    requestAnimationFrame(restore);
  }, [tab, versePosts.length, vvLoading, vvVaults.length, vvUsers.length]);

  const { owned, shared } = partitionVaultMembership(projects);
  const hasRoles = projects.some((p) => p.membership_role);
  const ownedList = hasRoles ? owned : projects;
  const sharedList = hasRoles ? shared : [];

  const handle = String(profile?.handle || ownedList[0]?.owner_slug || "").replace(/^@/, "");
  const displayName = String(profile?.displayName || handle || "You").trim() || "You";
  const initial = (displayName[0] || "V").toUpperCase();
  const traceTotal = useMemo(
    () =>
      ownedList.reduce((n, p) => n + Math.max(0, Number(p.trace_count ?? 0) || 0), 0),
    [ownedList],
  );
  const [mnemUsed, setMnemUsed] = useState<number | null>(null);
  const [burnDays, setBurnDays] = useState<{ date: string; count: number }[]>([]);
  const [pride, setPride] = useState({ currentStreakDays: 0, longestStreakDays: 0, activeDays: 0 });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/account/mnems", { credentials: "same-origin" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          mnems?: { totalUsed?: number; burnDays?: { date: string; count: number }[] };
          streaks?: { currentStreakDays?: number; longestStreakDays?: number; activeDays?: number };
        };
        if (cancelled) return;
        if (typeof json.mnems?.totalUsed === "number") setMnemUsed(json.mnems.totalUsed);
        const days = Array.isArray(json.mnems?.burnDays) ? json.mnems!.burnDays! : [];
        setBurnDays(days.map((d) => ({ date: d.date, count: d.count })));
        if (json.streaks) {
          setPride({
            currentStreakDays: Number(json.streaks.currentStreakDays) || 0,
            longestStreakDays: Number(json.streaks.longestStreakDays) || 0,
            activeDays: Number(json.streaks.activeDays) || 0,
          });
        } else {
          setPride(vaultPrideStreaksFromDays(days));
        }
      } catch {
        /* profile still works without Mnems */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const sealDayFallback = useMemo(() => {
    const byDay = new Map<string, number>();
    let sealTotal = 0;
    for (const p of ownedList) {
      sealTotal += vaultSealCount(p);
      for (const entry of p.seal_days ?? []) {
        if (!entry?.date || entry.count <= 0) continue;
        byDay.set(entry.date, (byDay.get(entry.date) ?? 0) + entry.count);
      }
    }
    return {
      days: [...byDay.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count })),
      sealTotal,
    };
  }, [ownedList]);

  const usingSealEstimate = mnemUsed === null && sealDayFallback.days.length > 0;
  const pulseDays = usingSealEstimate ? sealDayFallback.days : burnDays;

  const pulseYears = useMemo(() => vaultsPulseYearOptions(ownedList), [ownedList]);
  const [pulseYear, setPulseYear] = useState(() => pulseYears[0] ?? new Date().getFullYear());

  useEffect(() => {
    if (!pulseYears.includes(pulseYear)) setPulseYear(pulseYears[0] ?? pulseYear);
  }, [pulseYears, pulseYear]);

  const pulse = useMemo(() => {
    if (usingSealEstimate) {
      return buildVaultsPulseFromProjects(ownedList, new Date(), pulseYear);
    }
    return buildVaultsPulseFromBurnDays(pulseDays, new Date(), pulseYear);
  }, [usingSealEstimate, ownedList, pulseDays, pulseYear]);

  const meuDisplay = useMemo(() => {
    if (mnemUsed !== null) {
      const yearPrefix = `${pulseYear}-`;
      return {
        value: burnDays.reduce(
          (sum, day) => sum + (day.date.startsWith(yearPrefix) ? day.count : 0),
          0,
        ),
        estimated: false,
      };
    }
    if (usingSealEstimate) {
      return { value: sealDayFallback.sealTotal, estimated: true };
    }
    return { value: 0, estimated: false };
  }, [burnDays, mnemUsed, pulseYear, sealDayFallback.sealTotal, usingSealEstimate]);

  const displayPride = useMemo(() => {
    if (!usingSealEstimate) return pride;
    return vaultPrideStreaksFromDays(sealDayFallback.days);
  }, [usingSealEstimate, pride, sealDayFallback.days]);

  const titleLabel = handle ? `@${handle}` : displayName;

  const copyShareLink = useCallback(async () => {
    if (typeof window === "undefined") return;
    const url = handle
      ? vaultverseProfileHref(handle)
      : `${window.location.origin}/projects`;
    const meuLabel = meuDisplay.value.toLocaleString("en-US");
    const prideLine = [
      titleLabel,
      `${meuLabel}${meuDisplay.estimated ? " est." : ""} MEU`,
      `longest streak ${displayPride.longestStreakDays}d`,
      `best streak ${displayPride.activeDays}d`,
      displayPride.currentStreakDays > 0 ? `on a run ${displayPride.currentStreakDays}d` : null,
      `${traceTotal} Trace${traceTotal === 1 ? "" : "s"}`,
      url,
    ]
      .filter(Boolean)
      .join(" · ");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(prideLine);
      } else {
        const ta = document.createElement("textarea");
        ta.value = prideLine;
        ta.setAttribute("readonly", "");
        ta.style.position = "absolute";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1800);
    } catch {
      setShareCopied(false);
    }
  }, [
    displayPride.activeDays,
    displayPride.currentStreakDays,
    displayPride.longestStreakDays,
    handle,
    meuDisplay.estimated,
    meuDisplay.value,
    titleLabel,
    traceTotal,
  ]);

  const pulseHoverLabel = useCallback(
    (cell: VaultsPulseCell) =>
      usingSealEstimate ? formatVaultsPulseHover(cell) : formatMnemPulseHover(cell),
    [usingSealEstimate],
  );

  const onPulseCellEnter = useCallback(
    (cell: VaultsPulseCell) => {
      setPulseHover(pulseHoverLabel(cell));
    },
    [pulseHoverLabel],
  );

  const onPulseCellLeave = useCallback(() => {
    setPulseHover(null);
  }, []);

  const selectTab = useCallback((next: VaultsDockSurface) => {
    pendingScroll.current = null;
    setTab(next);
    if (typeof window === "undefined") return;
    document.querySelector(".esi-workspace__content")?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  }, []);

  const goNewVault = useCallback(() => {
    if (!canCreateProject) return;
    if (onCreateProject) {
      onCreateProject();
      return;
    }
    router.push(createProjectHref);
  }, [canCreateProject, createProjectHref, onCreateProject, router]);

  const openTracePaper = useCallback((target: VerseTraceTarget | null = null) => {
    setTraceTarget(target);
    setTraceOpen(true);
    if (tab !== "verse" && !target) {
      selectTab("verse");
    }
  }, [selectTab, tab]);

  const profileAvatar = sanitizeAvatarUrl(profile?.avatarUrl) ?? profile?.avatarUrl ?? null;
  const loadVaultverse = useCallback(
    async (
      q: string,
      feedMode?: "verse" | "trending" | "explore" | "pills",
      world: VaultWorldId | "all" = "all",
      offset = 0,
    ) => {
      const version = ++requestVersion.current;
      setVvLoading(true);
      setFeedError(null);
      try {
        const params = new URLSearchParams();
        if (feedMode === "verse") {
          params.set("mode", "verse");
          params.set("offset", String(offset));
        } else if (q.trim()) {
          params.set("q", q.trim());
          params.set("mode", "search");
        } else {
          params.set("mode", feedMode || "trending");
        }
        if (world !== "all" && feedMode !== "verse") params.set("world", world);
        const res = await fetch(`/api/vaultverse/search?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        if (version !== requestVersion.current) return;
        if (!res.ok) throw new Error("Could not load this feed. Please try again.");
        const data = (await res.json()) as {
          users?: VaultverseUser[];
          vaults?: VaultverseVault[];
          posts?: VerseFeedCard[];
          nextOffset?: number | null;
        };
        if (version !== requestVersion.current) return;
        if (feedMode === "verse") {
          setVersePosts(prev => offset === 0 ? data.posts ?? [] :
            [...prev, ...(data.posts ?? []).filter(p => !prev.some(old => old.id === p.id))]);
          setNextOffset(data.nextOffset ?? null);
          setVvUsers([]);
          setVvVaults([]);
        } else {
          setVvUsers(data.users ?? []);
          setVvVaults(data.vaults ?? []);
        }
      } catch {
        if (version === requestVersion.current) setFeedError("Could not load this feed. Please try again.");
      } finally {
        if (version === requestVersion.current) setVvLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    requestVersion.current += 1;
    setFeedError(null);
    if (tab === "verse") {
      if (restoredVerse.current) {
        restoredVerse.current = false;
        return;
      }
      void loadVaultverse("", "verse");
      return;
    }
    if (tab !== "vaultverse") return;
    setVvUsers([]);
    setVvVaults([]);
    setVvLoading(true);
    const t = window.setTimeout(() => {
      void loadVaultverse(query, query.trim() ? undefined : vvMode, vvWorld);
    }, query.trim() ? 220 : 0);
    return () => { window.clearTimeout(t); requestVersion.current += 1; };
  }, [tab, query, vvWorld, vvMode, loadVaultverse]);

  useEffect(() => {
    if (tab !== "vaultverse") {
      setPillsReady(false);
      return;
    }
    setPillsReady(false);
    const t = window.setTimeout(() => setPillsReady(true), 40);
    return () => window.clearTimeout(t);
  }, [vvMode, tab, vvVaults, vvWorld, query]);

  const pills = useMemo(() => vvVaults.slice(0, 64), [vvVaults]);

  const hero = (
    <header className="esi-vaults-hero esi-vaults-hero--cursor esi-vaults-hero--inline esi-vaults-hero--vaurs">
      <div className="esi-vaults-hero__row">
        <span className="esi-vaults-hero__avatar" aria-hidden>
          {profileAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profileAvatar} alt="" />
          ) : (
            initial
          )}
        </span>
        <div className="esi-vaults-hero__id">
          <div className="esi-vaults-hero__name-row">
            <h2 id="esi-vaults-heading" className="esi-vaults-hero__name">
              <span>{titleLabel}</span>
              <PaidPlanMark plan={plan} className="esi-vaults-hero__mark" />
            </h2>
          </div>
          <ul className="esi-vaults-hero__stats esi-vaults-hero__stats--pride" aria-label="Studio pride stats">
            <li title="Longest consecutive active days">
              <strong>{displayPride.longestStreakDays}</strong>
              <span>longest</span>
            </li>
            <li title="Days with activity">
              <strong>{displayPride.activeDays}</strong>
              <span>days</span>
            </li>
            <li
              className={displayPride.currentStreakDays <= 0 ? "is-quiet" : undefined}
              title="Consecutive active days ending today or yesterday"
            >
              <strong>{displayPride.currentStreakDays}</strong>
              <span>on a run</span>
            </li>
            <li title="Traces on your vaults">
              <strong>{traceTotal.toLocaleString("en-US")}</strong>
              <span>trace</span>
            </li>
          </ul>
          {profile?.joinedLabel ? (
            <p className="esi-vaults-hero__joined">{profile.joinedLabel}</p>
          ) : null}
        </div>
      </div>
      <div className="esi-vaults-hero__actions" role="group" aria-label="Profile actions">
        <button
          type="button"
          className="esi-vaults-hero__btn esi-vaults-hero__btn--icon"
          onClick={() => void copyShareLink()}
          aria-label={shareCopied ? "Copied" : "Share"}
          title={shareCopied ? "Copied" : "Copy your MEU and streak line"}
        >
          <VaursShareIcon />
        </button>
        <Link
          href="/account/profile"
          className="esi-vaults-hero__btn esi-vaults-hero__btn--icon"
          aria-label="Edit profile"
          title="Edit profile"
        >
          <VaursEditIcon />
        </Link>
        <button
          type="button"
          className="esi-vaults-hero__btn esi-vaults-hero__btn--plus esi-vaults-hero__btn--icon"
          onClick={goNewVault}
          disabled={!canCreateProject}
          aria-label="New vault"
          title={canCreateProject ? "New vault" : "Vault limit reached"}
        >
          +
        </button>
      </div>
    </header>
  );

  return (
    <section
      className={`esi-project-list esi-project-list--docked esi-vault-phone${
        vaultAppHost ? " esi-vault-phone--app" : ""
      }`}
      aria-label="Vault experience"
    >
      {vaultAppHost ? (
        <header className="esi-vault-app-bar">
            <button
              type="button"
              className="esi-vault-app-bar__menu"
              aria-label="Open menu"
              onClick={() => {
                window.dispatchEvent(new Event("esi-vault-open-rail"));
              }}
            >
              <span aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 7.5h14M5 12h14M5 16.5h14"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </button>
            <p className="esi-vault-app-bar__brand">esi</p>
            <button
              type="button"
              className="esi-vault-app-bar__new"
              aria-label="New vault"
              title={canCreateProject ? "New vault" : "Vault limit reached"}
              disabled={!canCreateProject}
              onClick={goNewVault}
            >
              +
            </button>
        </header>
      ) : null}
      <VaultPhoneChrome enabled={vaultAppHost}>
        <VaultsFloatingDock
          surface={tab}
          onSurface={selectTab}
          onNewTrace={() => openTracePaper(null)}
          avatarUrl={profileAvatar}
          avatarInitial={initial}
        />
      </VaultPhoneChrome>

      {refreshing ? (
        <p className="esi-vaults-tabs__quiet esi-vaults-tabs__quiet--float">Updating…</p>
      ) : null}

      {feedError && (tab === "verse" || tab === "vaultverse") ? (
        <div className="esi-feed-message" role="alert"><p>{feedError}</p>
          <button type="button" onClick={() => void loadVaultverse(query, tab === "verse" ? "verse" : vvMode, vvWorld)}>Try again</button>
        </div>
      ) : null}
      {tab === "vaurs" ? (
        <div className="esi-vaurs esi-vault-phone__panel">
          {hero}
          <div className="esi-vaurs-pulse" aria-label={`MEU days ${pulse.year}`}>
            <div className="esi-vaurs-pulse__head">
              <p className="esi-vaurs-pulse__count">
                <strong>{meuDisplay.value.toLocaleString("en-US")}</strong>
                {meuDisplay.estimated ? " est. MEU" : " MEU"}
                <span className="esi-vaurs-pulse__sep">·</span>
                <strong>{pulse.contributions}</strong> days in {pulse.year}
              </p>
              <nav className="esi-vaurs-pulse__years" aria-label="Pulse year">
                {pulseYears.map((y) => (
                  <button
                    key={y}
                    type="button"
                    className={`esi-vaurs-pulse__year${y === pulseYear ? " is-active" : ""}`}
                    aria-pressed={y === pulseYear}
                    onClick={() => setPulseYear(y)}
                  >
                    {y}
                  </button>
                ))}
              </nav>
            </div>
            <div className="esi-vaurs-pulse__months" aria-hidden>
              {MONTHS.map((m, i) => (
                <span key={`${m}-${i}`}>{m}</span>
              ))}
            </div>
            <div
              className="esi-vaurs-pulse__grid"
              role="img"
              aria-label={usingSealEstimate ? "Seal activity calendar" : "MEU burn calendar"}
              onMouseLeave={onPulseCellLeave}
            >
              {pulse.cells.map((week, wi) => (
                <div key={wi} className="esi-vaurs-pulse__week">
                  {week.map((cell) => (
                    <button
                      key={cell.date}
                      type="button"
                      className={`esi-vaurs-pulse__cell esi-vaurs-pulse__cell--${cell.level}${
                        cell.inYear ? "" : " is-pad"
                      }`}
                      title={pulseHoverLabel(cell)}
                      aria-label={pulseHoverLabel(cell)}
                      onMouseEnter={() => onPulseCellEnter(cell)}
                      onFocus={() => onPulseCellEnter(cell)}
                      onBlur={onPulseCellLeave}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div className="esi-vaurs-pulse__meta">
              <div className="esi-vaurs-pulse__legend">
                <span>Less</span>
                <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--0" />
                <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--1" />
                <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--2" />
                <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--3" />
                <span className="esi-vaurs-pulse__cell esi-vaurs-pulse__cell--4" />
                <span>More</span>
              </div>
              <p className={`esi-vaurs-pulse__tip${pulseHover ? " is-on" : ""}`} aria-live="polite">
                {pulseHover ||
                  (usingSealEstimate ? "Tap a day · Seals estimate past MEU" : "Tap a day for MEU")}
              </p>
            </div>
          </div>
          <p className="esi-vaurs-models__label">Your vault feed</p>
          <p className="esi-vaurs-models__hint">Stills and video only. Tap a face to open; + to edit.</p>
          {ownedList.length === 0 ? (
            <div className="esi-vv-card-pills__empty">
              <p>Create a vault, then add its still face.</p>
              {canCreateProject ? (
                <button type="button" className="esi-vaults-hero__btn" onClick={goNewVault}>
                  New vault
                </button>
              ) : null}
            </div>
          ) : (
            <MasonryGrid
              projects={ownedList}
              ownedProjects={ownedList}
              pinIds={pinIds}
              onPinsChange={onPinsChange}
              onCoverChange={onCoverChange}
              slim
            />
          )}
        </div>
      ) : null}

      {tab === "vaults" ? (
        <div className="esi-vault-phone__panel esi-vault-library">
          {!canCreateProject && (
            <p className="esi-project-list__limit mt-2 text-sm text-[var(--esi-text-muted)]">
              You&apos;ve reached your vault limit. Upgrade to add more.
            </p>
          )}
          {projects.length === 0 ? (
            <div className="esi-project-list__empty mt-6 rounded-xl border border-dashed border-[var(--esi-border)] bg-[var(--esi-surface)] p-8 text-center">
              <p className="text-[var(--esi-text-muted)]">Your vaults live here. Create one and add a main picture to begin.</p>
              {canCreateProject ? (
                <button type="button" className="esi-vaults-hero__btn mt-4" onClick={goNewVault}>
                  New vault
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <h2 id="esi-vaults-heading" className="sr-only">
                Your vaults
              </h2>
              <MasonryGrid
                projects={ownedList}
                ownedProjects={ownedList}
                pinIds={pinIds}
                onPinsChange={onPinsChange}
                onCoverChange={onCoverChange}
                slim
              />
              {sharedList.length > 0 ? (
                <>
                  <p className="esi-vaults-section-label">Shared with you</p>
                  <MasonryGrid
                    projects={sharedList}
                    ownedProjects={ownedList}
                    pinIds={pinIds}
                    onPinsChange={onPinsChange}
                    onCoverChange={onCoverChange}
                    slim
                  />
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {tab === "vaultverse" ? (
        <div className="esi-vaultverse esi-vaultverse--worlds esi-vaultverse--vous esi-vault-phone__panel">
          <header className="esi-vaultverse__head esi-vaultverse__head--quiet">
            <h2 id="esi-vaults-heading" className="sr-only">
              Vous
            </h2>
            <label className="esi-vaultverse__search">
              <span className="sr-only">Search Vous</span>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.trim()) setVvMode("explore");
                }}
                placeholder="Search people or vaults"
                className="esi-vaultverse__input"
              />
            </label>
            <div className="esi-vaultverse__pile" role="tablist" aria-label="Vous">
              <button
                type="button"
                role="tab"
                aria-selected={vvMode === "trending" && vvWorld === "all" && !query.trim()}
                className={`esi-vaultverse__chip${
                  vvMode === "trending" && vvWorld === "all" && !query.trim() ? " is-on is-lit" : ""
                }`}
                onClick={() => {
                  setQuery("");
                  setVvMode("trending");
                  setVvWorld("all");
                }}
              >
                Trending
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={vvMode === "explore" && vvWorld === "all" && !query.trim()}
                className={`esi-vaultverse__chip${
                  vvMode === "explore" && vvWorld === "all" && !query.trim() ? " is-on" : ""
                }`}
                onClick={() => {
                  setQuery("");
                  setVvMode("explore");
                  setVvWorld("all");
                }}
              >
                Explore
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={vvMode === "pills" && vvWorld === "all" && !query.trim()}
                className={`esi-vaultverse__chip${
                  vvMode === "pills" && vvWorld === "all" && !query.trim() ? " is-on" : ""
                }`}
                onClick={() => {
                  setQuery("");
                  setVvMode("pills");
                  setVvWorld("all");
                }}
              >
                Pills
              </button>
              {VAULT_WORLD_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={vvWorld === id && !query.trim()}
                  className={`esi-vaultverse__chip${vvWorld === id && !query.trim() ? " is-on" : ""}`}
                  onClick={() => {
                    setQuery("");
                    setVvWorld(id);
                    if (vvMode !== "trending" && vvMode !== "explore") setVvMode("trending");
                  }}
                >
                  {VAULT_WORLD_LABELS[id]}
                </button>
              ))}
            </div>
          </header>

          {vvLoading && pills.length === 0 ? (
            <div className="esi-verse__skeleton esi-verse__skeleton--vv" aria-busy="true" aria-label="Loading">
              <span className="esi-verse__skeleton-card" />
              <span className="esi-verse__skeleton-card" />
            </div>
          ) : null}

          {pills.length > 0 ? (
            <div
              className={`esi-vv-card-pills${pillsReady ? " is-ready" : ""}${
                pillFocus ? " has-focus" : ""
              }${vvMode === "trending" ? " is-trending" : ""}`}
              aria-label="Vous vaults"
            >
              <ul className="esi-vv-card-pills__masonry">
                {pills.map((v, i) => (
                  <VaultCardPill
                    key={v.id}
                    index={i}
                    focused={pillFocus === v.id}
                    onFocus={() => setPillFocus(v.id)}
                    href={publicVaultDetailsHref({
                      handle: v.owner_handle,
                      vaultId: v.id,
                      slug: v.slug,
                      visibility: "public",
                    })}
                    cover={v.cover_preview_url}
                    coverKind={v.cover_media_kind}
                    title={v.title}
                  />
                ))}
              </ul>
            </div>
          ) : !vvLoading && !feedError ? (
            <p className="esi-vv-card-pills__empty">
              {query.trim()
                ? "No vaults match that search yet."
                : vvWorld !== "all" ? `No public vaults in ${VAULT_WORLD_LABELS[vvWorld]} yet.`
                : vvMode === "pills" ? "No public vault pictures yet." : "No public vaults yet."}
            </p>
          ) : null}

          {(query.trim() || vvMode === "explore") && vvUsers.length > 0 ? (
            <>
              <p className="esi-vaults-section-label">People</p>
              <ul className="esi-vaultverse__people">
                {vvUsers.map((u) => {
                  const av = sanitizeAvatarUrl(u.avatarUrl);
                  return (
                    <li key={u.userId}>
                      <Link
                        href={vaultversePersonHref(
                          u.handle,
                          typeof window !== "undefined" ? window.location.hostname : null,
                        )}
                        className="esi-vaultverse__person"
                      >
                        <span className="esi-vaultverse__person-av" aria-hidden>
                          {av ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={av} alt="" />
                          ) : (
                            (u.displayName || u.handle || "?").slice(0, 1).toUpperCase()
                          )}
                        </span>
                        <span>
                          <strong>{u.displayName || u.handle}</strong>
                          <span className="esi-vaultverse__person-handle">@{u.handle}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}

      {tab === "verse" ? (
        <div className="esi-verse esi-vault-phone__panel">
          <h2 id="esi-vaults-heading" className="sr-only">
            Verse
          </h2>
          {vvLoading && versePosts.length === 0 ? (
            <div className="esi-verse__skeleton" aria-busy="true" aria-label="Loading feed">
              <span className="esi-verse__skeleton-card" />
              <span className="esi-verse__skeleton-card" />
            </div>
          ) : null}
          {versePosts.length > 0 ? (
            <div className="esi-verse__feed" aria-label="Verse feed" onClickCapture={markVaultOpenedFrom}>
              {versePosts.map((post, i) => (
                <div
                  key={post.id}
                  className="esi-verse__feed-item"
                  style={{ ["--verse-i" as string]: i }}
                >
                  <VerseVaultPost post={post} onOpenTrace={(t) => openTracePaper(t)} />
                </div>
              ))}
            </div>
          ) : !vvLoading && !feedError ? <p className="esi-feed-message">No public vault posts yet. Public vaults from everyone will appear here.</p> : null}
          {nextOffset !== null ? <button type="button" className="esi-feed-more" disabled={vvLoading}
            onClick={() => void loadVaultverse("", "verse", "all", nextOffset)}>{vvLoading ? "Loading…" : "More public vaults"}</button> : null}
        </div>
      ) : null}

      <TracePaperModal
        open={traceOpen}
        onClose={() => {
          setTraceOpen(false);
          setTraceTarget(null);
        }}
        target={traceTarget}
        candidates={versePosts}
        onPosted={() => {
          if (tab === "verse") void loadVaultverse("", "verse");
        }}
      />
    </section>
  );
}

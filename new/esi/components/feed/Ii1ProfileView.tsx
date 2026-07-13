"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { Ii1SocialGraph } from "@/components/feed/Ii1SocialGraph";
import { II1_DEMO_POSTS } from "@/lib/morpho/moment-to-ii1";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import { II1_CHRONICLE_YEARS } from "@/lib/morpho/ii1-profile-chronicle";
import {
  buildChronicleYear,
  demoPinsNeutral,
  projectsToPins,
  yearsFromPulse,
} from "@/lib/morpho/ii1-profile-data";
import { buildPublicPortfolioFeed, type PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import { II1_BRAND } from "@/lib/morpho/post-formats";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import type { SocialCounts, SocialStanceType } from "@/lib/social/relationship-types";
import type { PrivateProfile, ProfileMoment, PublicProfile, PublicPulseSummary } from "@/types/profile";

type Tab = "feed" | "process" | "saved";

const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"];

export type Ii1ProfileViewProps = {
  profile?: PublicProfile;
  privateProfile?: PrivateProfile;
  moments?: ProfileMoment[];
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
   * - `stacked` — Pulse + Pins panels under hero, then feed (Portfolio)
   * - `side` — feed + side Pulse/Pins/year rail (Explore GitHub-style split)
   */
  layout?: "side" | "stacked";
  socialCounts?: SocialCounts;
  viewerFollowing?: boolean;
  viewerStance?: SocialStanceType | null;
  /** Signed-in viewer who is not the owner can set edges. */
  canRelate?: boolean;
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
  socialCounts = { friends: 0, haters: 0, lovers: 0, following: 0 },
  viewerFollowing = false,
  viewerStance = null,
  canRelate = false,
}: Ii1ProfileViewProps) {
  const isSide = layout === "side";
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("feed");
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
  const [pinIds, setPinIds] = useState<string[]>(initialPinned);
  const [customizingPins, setCustomizingPins] = useState(false);
  const [activityLimit, setActivityLimit] = useState(4);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set(initialSavedIds));
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set(initialLikedIds));
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const yearOptions = useMemo(() => {
    if (demo) return II1_CHRONICLE_YEARS.map((y) => y.year);
    return yearsFromPulse(pulse, moments, publicProjects);
  }, [demo, pulse, moments, publicProjects]);

  const [year, setYear] = useState(yearOptions[0] ?? new Date().getFullYear());

  useEffect(() => {
    if (initialProfile) setProfile(initialProfile);
  }, [initialProfile]);

  useEffect(() => {
    setPrivateProfile(initialPrivate);
  }, [initialPrivate]);

  useEffect(() => {
    if (!yearOptions.includes(year)) setYear(yearOptions[0] ?? year);
  }, [yearOptions, year]);

  const feedMoments = useMemo(
    () => buildPublicPortfolioFeed(moments, publicProjects),
    [moments, publicProjects],
  );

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
      author: {
        handle: profile.handle,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
      },
    }));
    return momentsToIi1Posts(asFeed, { includeDemoWhenEmpty: false, prependDemo: false });
  }, [demo, feedMoments, profile]);

  const processPosts = useMemo(() => {
    if (demo) return posts;
    const behindIds = new Set(moments.filter((m) => m.kind === "behind").map((m) => m.id));
    const filtered = posts.filter((p) => behindIds.has(p.id) || p.process.length > 1);
    return filtered.length > 0 ? filtered : posts;
  }, [demo, posts, moments]);

  const savedPosts = useMemo(
    () => posts.filter((p) => savedIds.has(p.id)),
    [posts, savedIds],
  );

  const chronicle = useMemo(() => {
    if (demo) {
      return II1_CHRONICLE_YEARS.find((y) => y.year === year) ?? II1_CHRONICLE_YEARS[0];
    }
    return buildChronicleYear({ year, pulse, moments, projects: publicProjects });
  }, [demo, year, pulse, moments, publicProjects]);

  const pins = useMemo(() => {
    if (demo) return demoPinsNeutral();
    return projectsToPins(publicProjects, pinIds);
  }, [demo, publicProjects, pinIds]);

  async function saveProfile() {
    if (!isOwner) return;
    setSaving(true);
    setEditError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: draft.handle.replace(/^@/, ""),
          displayName: draft.displayName.trim(),
          tagline: draft.tagline.trim(),
          bio: draft.bio.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || data?.error || "Could not save");
      if (data.public) setProfile(data.public as PublicProfile);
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
    setPinIds(nextIds);
    if (!isOwner || demo) return;
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinnedProjectIds: nextIds }),
      });
      setStatusMsg("Pins updated");
    } catch {
      setStatusMsg("Could not save pins");
    }
  }

  async function toggleEngagement(kind: "like" | "save", targetId: string, on: boolean) {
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
        setStatusMsg("Sign in to like and save");
        router.push(`/login?next=/u/${profile.handle}`);
      }
    } catch {
      setStatusMsg("Could not update");
    }
  }

  const visibleActivity = chronicle.activity.slice(0, activityLimit);

  const yearNav = (variant: "row" | "rail") => (
    <nav
      className={variant === "row" ? "ii1-years ii1-years--row" : "ii1-years ii1-years--rail"}
      aria-label={variant === "row" ? "Year" : "Year time machine"}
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
        {publicProjects.length === 0 ? (
          <p className="ii1-profile__empty">Make a project public to pin it.</p>
        ) : (
          publicProjects.map((p) => {
            const checked = pinIds.length === 0 ? true : pinIds.includes(p.id);
            return (
              <label key={p.id} className="ii1-pins__pick">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    const base =
                      pinIds.length === 0 ? publicProjects.map((x) => x.id) : [...pinIds];
                    const next = e.target.checked
                      ? [...new Set([...base, p.id])]
                      : base.filter((id) => id !== p.id);
                    void savePins(next);
                  }}
                />
                <span>{p.title}</span>
              </label>
            );
          })
        )}
      </div>
    ) : null;

  const pinsGrid = (
    <div className="ii1-pins__grid">
      {pins.map((pin) => (
        <article key={pin.id} className="ii1-pin-card">
          <div className="ii1-pin-card__top">
            <span className="ii1-pin-card__icon" aria-hidden>
              ▤
            </span>
            <h3 className="ii1-pin-card__name">{pin.name}</h3>
            <span className="ii1-pin-card__vis">Public</span>
            {isOwner ? (
              <button
                type="button"
                className="ii1-pin-card__more"
                aria-label={`Unpin ${pin.name}`}
                onClick={() => {
                  const remaining =
                    pinIds.length > 0
                      ? pinIds.filter((id) => id !== pin.id)
                      : publicProjects.filter((p) => p.id !== pin.id).map((p) => p.id);
                  void savePins(remaining);
                }}
              >
                ···
              </button>
            ) : (
              <span className="ii1-pin-card__more" aria-hidden>
                ···
              </span>
            )}
          </div>
          <p className="ii1-pin-card__desc">{pin.description}</p>
          <div className="ii1-pin-card__meta">
            <span>
              <i style={{ background: pin.accent }} />
              {pin.kind}
            </span>
            <span>★ {pin.meta}</span>
          </div>
        </article>
      ))}
      {pins.length === 0 ? <p className="ii1-profile__empty">No pinned projects yet.</p> : null}
    </div>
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

  const tabs = (
    <div className="ii1-profile__tabs" role="tablist" aria-label="Profile sections">
      {(
        [
          ["feed", "Feed"],
          ["process", "Process"],
          ["saved", "Saved"],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={`ii1-profile__tab${tab === id ? " is-active" : ""}`}
          role="tab"
          aria-selected={tab === id}
          onClick={() => setTab(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const stream = (
    <div className={isSide ? "ii1-profile__ig" : "ii1-profile__stream"} role="list">
      {tab === "feed" &&
        posts.map((post) => (
          <div key={post.id} id={`ii1-post-${post.id}`}>
            <Ii1PostCard
              post={post}
              feedContext="profile"
              profileHandle={profile.handle}
              liked={likedIds.has(post.id)}
              saved={savedIds.has(post.id)}
              onLike={(on) => void toggleEngagement("like", post.id, on)}
              onSave={(on) => void toggleEngagement("save", post.id, on)}
            />
          </div>
        ))}
      {tab === "process" &&
        (processPosts.length > 0 ? (
          processPosts.map((post) => (
            <div key={post.id}>
              <Ii1PostCard
                post={post}
                feedContext="profile"
                profileHandle={profile.handle}
                liked={likedIds.has(post.id)}
                saved={savedIds.has(post.id)}
                onLike={(on) => void toggleEngagement("like", post.id, on)}
                onSave={(on) => void toggleEngagement("save", post.id, on)}
              />
            </div>
          ))
        ) : (
          <p className="ii1-profile__empty">
            Process boards appear here. Publish behind-the-scenes moments.
          </p>
        ))}
      {tab === "saved" &&
        (savedPosts.length > 0 ? (
          savedPosts.map((post) => (
            <div key={post.id}>
              <Ii1PostCard
                post={post}
                feedContext="profile"
                profileHandle={profile.handle}
                liked={likedIds.has(post.id)}
                saved
                onLike={(on) => void toggleEngagement("like", post.id, on)}
                onSave={(on) => void toggleEngagement("save", post.id, on)}
              />
            </div>
          ))
        ) : (
          <p className="ii1-profile__empty">Saved posts appear here. Tap the bookmark on any post.</p>
        ))}
      {tab === "feed" && posts.length === 0 ? (
        <p className="ii1-profile__empty">
          No public posts yet.{" "}
          {isOwner ? <Link href={createHref}>Share your first process.</Link> : null}
        </p>
      ) : null}
    </div>
  );

  return (
    <section
      className={`ii1-profile ii1-profile--${isSide ? "side" : "stacked"}`}
      aria-label="Profile"
      data-layout={isSide ? "side" : "stacked"}
    >
      <header className="ii1-profile__hero">
        <div className="ii1-profile__avatar" aria-hidden>
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" />
          ) : (
            <span>{profile.displayName.slice(0, 2).toUpperCase()}</span>
          )}
        </div>
        <div className="ii1-profile__identity">
          <p className="ii1-profile__mark">{II1_BRAND.mark}</p>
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
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="ii1-profile__name">{profile.displayName}</h1>
              <p className="ii1-profile__handle">@{profile.handle}</p>
              <p className="ii1-profile__tagline">{profile.tagline}</p>
              <p className="ii1-profile__bio">{profile.bio}</p>
              <div className="ii1-profile__stats">
                <span>
                  <strong>{posts.length}</strong> posts
                </span>
                <span>
                  <strong>{publicProjects.length || pins.length}</strong> pinned
                </span>
                <span>
                  <strong>{chronicle.contributions}</strong> contributions
                </span>
              </div>
              {profile.handle ? (
                <Ii1SocialGraph
                  handle={profile.handle}
                  counts={
                    demo
                      ? { friends: 12, haters: 3, lovers: 8, following: 24 }
                      : socialCounts
                  }
                  isOwner={isOwner}
                  viewerFollowing={viewerFollowing}
                  viewerStance={viewerStance}
                  canRelate={canRelate || demo}
                />
              ) : null}
              <div className="ii1-profile__actions">
                {isOwner || demo ? (
                  <>
                    <Link href={createHref} className="ii1-profile__btn ii1-profile__btn--primary">
                      New post
                    </Link>
                    <button
                      type="button"
                      className="ii1-profile__btn"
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
                      Edit profile
                    </button>
                  </>
                ) : (
                  <Link href="/begin" className="ii1-profile__btn ii1-profile__btn--primary">
                    Begin with Esi
                  </Link>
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
            <aside className="ii1-profile__gh" aria-label="Chronicle time machine">
              <div className="ii1-profile__gh-main">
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
          </div>
        </>
      ) : (
        <>
          <div className="ii1-profile__instruments">
            <section className="ii1-profile__panel ii1-profile__panel--pulse" aria-label="Pulse">
              <header className="ii1-profile__panel-head">
                <div className="ii1-profile__panel-titles">
                  <h2 className="ii1-profile__panel-title">Pulse</h2>
                  <p className="ii1-profile__panel-lede">Your year on the timeline</p>
                </div>
                <div className="ii1-profile__panel-tools">
                  {yearNav("row")}
                  {pulseToggle}
                </div>
              </header>
              <Heatmap
                contributions={chronicle.contributions}
                year={chronicle.year}
                heatmap={chronicle.heatmap}
              />
              {activityBlock}
            </section>

            <section className="ii1-profile__panel ii1-profile__panel--pins" aria-label="Pinned">
              <header className="ii1-profile__panel-head">
                <div className="ii1-profile__panel-titles">
                  <h2 className="ii1-profile__panel-title">Pinned</h2>
                  <p className="ii1-profile__panel-lede">Featured vaults and projects</p>
                </div>
                {pinsCustomize}
              </header>
              {pinsPicker}
              {pinsGrid}
            </section>
          </div>
          {tabs}
          {stream}
        </>
      )}
    </section>
  );
}

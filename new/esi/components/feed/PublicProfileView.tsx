import Link from "next/link";
import { MomentsFeed } from "@/components/feed/MomentsFeed";
import type { ProfileMoment, PublicProfile } from "@/types/profile";

type PublicProjectSummary = {
  id: string;
  title: string;
  slug: string;
  state_count: number;
  last_state_at: string | null;
};

type PublicProfileViewProps = {
  profile: PublicProfile;
  moments: ProfileMoment[];
  publicProjects: PublicProjectSummary[];
  isOwner?: boolean;
  vaultLinkOverride?: string;
};

export function PublicProfileView({
  profile,
  moments,
  publicProjects,
  isOwner = false,
  vaultLinkOverride,
}: PublicProfileViewProps) {
  const initials = profile.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const projectMoments: ProfileMoment[] = publicProjects.map((p) => ({
    id: `public-project-${p.id}`,
    kind: "project",
    visibility: "public",
    caption:
      p.state_count > 0
        ? `${p.state_count} ${p.state_count === 1 ? "moment" : "moments"} on the timeline`
        : "Public vault — timeline starting",
    createdAt: p.last_state_at ?? new Date().toISOString(),
    projectId: p.id,
    projectTitle: p.title,
    stateCount: p.state_count,
  }));

  const feedMoments = [...moments, ...projectMoments].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  return (
    <div className="esi-public-profile">
      <div className="esi-public-profile__ambient" aria-hidden />

      <header className="esi-public-profile__header">
        <Link href="/" className="esi-public-profile__brand">
          Esi
        </Link>
        {isOwner ? (
          <Link href="/studio" className="esi-public-profile__owner-link">
            Time machine
          </Link>
        ) : (
          <Link href="/begin" className="esi-public-profile__owner-link">
            Begin with Esi
          </Link>
        )}
        <Link href="/explore" className="esi-public-profile__explore-link">
          Browse designers
        </Link>
      </header>

      <main className="esi-public-profile__main">
        <section className="esi-public-profile__chronicle-rail" aria-label="Chronicle">
          <p className="esi-public-profile__chronicle-eyebrow">Chronicle</p>
          <div className="esi-public-profile__chronicle-track">
            {["SKETCH", "BUILD", "REFINE", "LAUNCH", "SHARE"].map((phase) => (
              <span
                key={phase}
                className={`esi-public-profile__chronicle-phase${phase === "SHARE" ? " is-live" : ""}`}
              >
                {phase}
              </span>
            ))}
          </div>
          <p className="esi-public-profile__chronicle-caption">
            Public timeline · portfolio moments and vaults shared on Esi
          </p>
        </section>

        <section className="esi-public-profile__hero">
          <div className="esi-feed__avatar esi-public-profile__avatar">
            {profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatarUrl} alt="" className="esi-feed__avatar-img" />
            ) : (
              <span className="esi-feed__avatar-fallback">{initials}</span>
            )}
          </div>
          <div>
            <h1 className="esi-public-profile__handle">@{profile.handle}</h1>
            <p className="esi-public-profile__name">{profile.displayName}</p>
            <p className="esi-public-profile__tagline">{profile.tagline}</p>
            <p className="esi-public-profile__bio">{profile.bio}</p>
            <p className="esi-public-profile__powered">
              Powered by <span>aba</span>
            </p>
          </div>
        </section>

        <section aria-labelledby="public-feed-heading">
          <h2 id="public-feed-heading" className="esi-public-profile__feed-title">
            Portfolio feed
          </h2>
          <MomentsFeed
            moments={feedMoments}
            emptyTitle="No public moments yet"
            emptyBody="When this designer posts photos, clips, or public vault updates, they appear here."
            vaultLinkOverride={vaultLinkOverride}
          />
        </section>
      </main>
    </div>
  );
}

"use client";

import Link from "next/link";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { II1_DEMO_POSTS } from "@/lib/morpho/moment-to-ii1";
import { II1_DEMO_PROFILES } from "@/lib/morpho/ii1-profiles";
import { II1_BRAND } from "@/lib/morpho/post-formats";

export function Ii1ProfileView() {
  const profile = II1_DEMO_PROFILES.find((p) => p.handle === "nanaabat") ?? II1_DEMO_PROFILES[0];
  const feed = II1_DEMO_POSTS.filter(
    (p) => p.author?.handle === profile.handle || p.id.includes("portfolio") || p.id.includes("atelier"),
  );

  return (
    <section className="ii1-profile" aria-label="Profile">
      <header className="ii1-profile__hero">
        <div className="ii1-profile__avatar" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={profile.avatarUrl} alt="" />
        </div>
        <div className="ii1-profile__identity">
          <p className="ii1-profile__mark">{II1_BRAND.mark}</p>
          <h1 className="ii1-profile__name">{profile.displayName}</h1>
          <p className="ii1-profile__handle">@{profile.handle}</p>
          <p className="ii1-profile__tagline">{profile.tagline}</p>
          <p className="ii1-profile__bio">{profile.bio}</p>
          <div className="ii1-profile__stats">
            <span>
              <strong>{feed.length}</strong> posts
            </span>
            <span>
              <strong>40</strong> pages
            </span>
            <span>
              <strong>12</strong> process
            </span>
          </div>
          <div className="ii1-profile__actions">
            <Link href="/explore/create" className="ii1-profile__btn ii1-profile__btn--primary">
              New post
            </Link>
            <button type="button" className="ii1-profile__btn">
              Edit profile
            </button>
          </div>
        </div>
      </header>

      <div className="ii1-profile__tabs" role="tablist" aria-label="Profile sections">
        <button type="button" className="ii1-profile__tab is-active" role="tab" aria-selected>
          Feed
        </button>
        <button type="button" className="ii1-profile__tab" role="tab" aria-selected={false}>
          Process
        </button>
        <button type="button" className="ii1-profile__tab" role="tab" aria-selected={false}>
          Saved
        </button>
      </div>

      <div className="ii1-profile__feed" role="list">
        {feed.map((post) => (
          <div key={post.id} id={`ii1-post-${post.id}`}>
            <Ii1PostCard post={post} feedContext="profile" profileHandle={profile.handle} />
          </div>
        ))}
      </div>
    </section>
  );
}

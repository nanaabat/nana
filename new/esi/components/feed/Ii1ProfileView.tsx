"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Ii1PostCard } from "@/components/feed/Ii1PostCard";
import { II1_DEMO_POSTS } from "@/lib/morpho/moment-to-ii1";
import { II1_DEMO_PROFILES } from "@/lib/morpho/ii1-profiles";
import {
  II1_CHRONICLE_YEARS,
  II1_PINNED_PROJECTS,
  type Ii1ChronicleYear,
} from "@/lib/morpho/ii1-profile-chronicle";
import { II1_BRAND } from "@/lib/morpho/post-formats";

type Tab = "feed" | "process" | "saved";

const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"];

function Heatmap({ year }: { year: Ii1ChronicleYear }) {
  return (
    <div className="ii1-heat" aria-label={`${year.contributions} contributions in ${year.year}`}>
      <div className="ii1-heat__head">
        <p className="ii1-heat__count">
          <strong>{year.contributions}</strong> contributions in {year.year}
        </p>
        <span className="ii1-heat__settings">Contribution settings ▾</span>
      </div>
      <div className="ii1-heat__months" aria-hidden>
        {MONTHS.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
      <div className="ii1-heat__grid" role="img" aria-label="Contribution calendar">
        {year.heatmap.map((week, wi) => (
          <div key={wi} className="ii1-heat__week">
            {week.map((level, di) => (
              <span
                key={di}
                className={`ii1-heat__cell ii1-heat__cell--${level}`}
                title={`Level ${level}`}
              />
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

function ChronicleActivity({ year }: { year: Ii1ChronicleYear }) {
  return (
    <div className="ii1-chron-act">
      <h3 className="ii1-chron-act__month">{year.activityMonth}</h3>
      <ul className="ii1-chron-act__list">
        {year.activity.map((item) => {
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
                {item.badges.map((b) => (
                  <span key={b}>{b}</span>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" className="ii1-chron-act__more">
        Show more activity
      </button>
    </div>
  );
}

export function Ii1ProfileView() {
  const profile = II1_DEMO_PROFILES.find((p) => p.handle === "nanaabat") ?? II1_DEMO_PROFILES[0];
  const feed = II1_DEMO_POSTS.filter(
    (p) => p.author?.handle === profile.handle || p.id.includes("portfolio") || p.id.includes("atelier"),
  );
  const [tab, setTab] = useState<Tab>("feed");
  const [year, setYear] = useState(II1_CHRONICLE_YEARS[0].year);

  const chronicle = useMemo(
    () => II1_CHRONICLE_YEARS.find((y) => y.year === year) ?? II1_CHRONICLE_YEARS[0],
    [year],
  );

  return (
    <section className="ii1-profile" aria-label="Profile">
      <header className="ii1-profile__hero">
        <div className="ii1-profile__avatar" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={profile.avatarUrl} alt="" />
        </div>
        <div className="ii1-profile__identity">
          <p className="ii1-profile__mark">{II1_BRAND.mark} · Instagram × GitHub</p>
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
              <strong>{chronicle.contributions}</strong> contributions
            </span>
            <span>
              <strong>{II1_PINNED_PROJECTS.length}</strong> pinned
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

      <div className="ii1-profile__split">
        {/* Instagram side — posts */}
        <div className="ii1-profile__ig" role="list">
          {tab === "feed" ? (
            feed.map((post) => (
              <div key={post.id} id={`ii1-post-${post.id}`}>
                <Ii1PostCard post={post} feedContext="profile" profileHandle={profile.handle} />
              </div>
            ))
          ) : (
            <p className="ii1-profile__empty">
              {tab === "process"
                ? "Process boards you save land here — scrub stamps like a time machine."
                : "Saved posts appear here."}
            </p>
          )}
        </div>

        {/* GitHub side — pins + heatmap + activity + year time machine */}
        <aside className="ii1-profile__gh" aria-label="Chronicle time machine">
          <div className="ii1-profile__gh-main">
            <div className="ii1-pins">
              <div className="ii1-pins__head">
                <h2 className="ii1-pins__title">Pinned</h2>
                <button type="button" className="ii1-pins__customize">
                  Customize your pins
                </button>
              </div>
              <div className="ii1-pins__grid">
                {II1_PINNED_PROJECTS.map((pin) => (
                  <article key={pin.id} className="ii1-pin-card">
                    <div className="ii1-pin-card__top">
                      <span className="ii1-pin-card__icon" aria-hidden>
                        ▤
                      </span>
                      <h3 className="ii1-pin-card__name">{pin.name}</h3>
                      <span className="ii1-pin-card__vis">Public</span>
                      <button type="button" className="ii1-pin-card__more" aria-label="More">
                        ···
                      </button>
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
              </div>
            </div>

            <Heatmap year={chronicle} />
            <ChronicleActivity year={chronicle} />
          </div>

          <nav className="ii1-years" aria-label="Year time machine">
            {II1_CHRONICLE_YEARS.map((y) => (
              <button
                key={y.year}
                type="button"
                className={`ii1-years__btn${y.year === year ? " is-active" : ""}`}
                aria-pressed={y.year === year}
                onClick={() => setYear(y.year)}
              >
                {y.year}
              </button>
            ))}
          </nav>
        </aside>
      </div>
    </section>
  );
}

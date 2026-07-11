"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CareersHeroVisual } from "@/components/careers/CareersHeroVisual";
import { FounderQuoteCard } from "@/components/careers/FounderQuoteCard";
import {
  careersFounderStory,
  careersHero,
  careersLocations,
  careersRoles,
  careersTeams,
  type CareersLocation,
  type CareersTeam,
} from "@/lib/careers/careers-content";
import { filterCareersRoles, formatRoleMeta } from "@/lib/careers/careers";

export function CareersIndexClient() {
  const [team, setTeam] = useState<CareersTeam | "All teams">("All teams");
  const [location, setLocation] = useState<CareersLocation | "All locations">("All locations");

  const roles = useMemo(() => filterCareersRoles(team, location), [team, location]);
  const teaser = careersFounderStory.teaser;

  return (
    <>
      <div className="esi-careers-hero-grid">
        <div className="esi-careers-hero-grid__copy">
          <h1 className="esi-careers-hero-grid__line">{careersHero.line}</h1>
          <p className="esi-careers-hero-grid__body">{careersHero.headline}</p>
          <p className="esi-careers-hero-grid__body">{careersHero.body}</p>
          <p className="esi-careers-hero-grid__body">{careersHero.closing}</p>
          <p className="esi-careers-hero-grid__invite">{careersHero.invite}</p>
          <a href="#open-roles" className="esi-careers-hero-grid__cta">
            Open roles
            <span aria-hidden> →</span>
          </a>
        </div>
        <CareersHeroVisual />
      </div>

      <section
        id="open-roles"
        className="esi-careers-roles"
        aria-labelledby="careers-roles-heading"
      >
        <div className="esi-careers-roles__toolbar">
          <h2 id="careers-roles-heading" className="esi-careers-roles__title">
            Open roles
          </h2>
          <div className="esi-careers-roles__filters">
            <label className="esi-careers-filter">
              <span className="esi-careers-filter__label">Team</span>
              <select
                className="esi-careers-filter__select"
                value={team}
                onChange={(e) => setTeam(e.target.value as CareersTeam | "All teams")}
              >
                {careersTeams.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="esi-careers-filter">
              <span className="esi-careers-filter__label">Location</span>
              <select
                className="esi-careers-filter__select"
                value={location}
                onChange={(e) =>
                  setLocation(e.target.value as CareersLocation | "All locations")
                }
              >
                {careersLocations.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <ul className="esi-careers-roles__list">
          {roles.map((role) => (
            <li key={role.slug}>
              <Link href={`/careers/${role.slug}`} className="esi-careers-role-row">
                <span className="esi-careers-role-row__copy">
                  <span className="esi-careers-role-row__title">{role.title}</span>
                  <span className="esi-careers-role-row__meta">{formatRoleMeta(role)}</span>
                </span>
                <span className="esi-careers-role-row__apply">
                  Apply
                  <span aria-hidden> →</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {roles.length === 0 ? (
          <p className="esi-careers-roles__empty">No roles match these filters yet.</p>
        ) : null}

        <p className="esi-careers-roles__count" aria-live="polite">
          {roles.length} of {careersRoles.length} roles
        </p>
      </section>

      <section
        id="founder-story"
        className="esi-careers-founder-teaser"
        aria-labelledby="careers-founder-heading"
      >
        <div className="esi-careers-hero-grid">
          <div className="esi-careers-hero-grid__copy">
            <p className="esi-careers-founder-teaser__kicker">{careersFounderStory.title}</p>
            <h2 id="careers-founder-heading" className="esi-careers-hero-grid__line">
              {teaser.line}
            </h2>
            <p className="esi-careers-hero-grid__body">{teaser.body}</p>
            <p className="esi-careers-hero-grid__invite">{teaser.invite}</p>
            <Link href={careersFounderStory.href} className="esi-careers-hero-grid__cta">
              {teaser.cta}
              <span aria-hidden> →</span>
            </Link>
          </div>
          <Link
            href={careersFounderStory.href}
            className="esi-founder-quote-card__link"
            aria-label="Read the full founder story"
          >
            <FounderQuoteCard
              quotes={careersFounderStory.careersQuotes}
              caption={teaser.visualCaption}
              variant="careers"
            />
          </Link>
        </div>
      </section>
    </>
  );
}

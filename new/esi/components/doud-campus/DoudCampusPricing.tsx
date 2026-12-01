"use client";

import { useState } from "react";
import Link from "next/link";
import {
  DOUD_CAMPUS_INCLUDES_LABEL,
  DOUD_CAMPUS_INDIVIDUAL_SHOWS,
  DOUD_CAMPUS_INVITE_ONLY,
  DOUD_CAMPUS_PRO_PLUS_FEATURES,
  DOUD_CAMPUS_STUDENT_ACCESS,
  DOUD_CAMPUS_STUDENT_CHECKOUTS,
  DOUD_CAMPUS_STUDENT_SUBTITLE,
  DOUD_CAMPUS_STUDENT_VERIFICATION,
  DOUD_CAMPUS_ULTRA_FEATURES,
  coreDoudFeatures,
  DOUD_CAMPUS_FIRST_MONTH_FREE,
  DOUD_CAMPUS_PRICE_LINE,
  doudCampusIncludes,
  doudCampusOwnCheckoutPath,
  type DoudCampusCheckoutId,
} from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_PAYMENT_HOLD, doudCampusCollectPayment } from "@/lib/doud-campus/cohort-terms";
import {
  TEAMS_BETA_CORE_MONTHLY_USD,
  TEAMS_CORE_MONTHLY_USD,
  TEAMS_PREMIUM_MONTHLY_USD,
} from "@/lib/pricing/teams-plans";
import { CONTACT_SALES_PATH, type PricingTierId } from "@/lib/pricing/tiers";
import { buildWaitlistPath } from "@/lib/pricing/waitlist-content";

function money(amount: number): string {
  const cents = Math.round(amount * 100);
  return cents % 100 === 0 ? `$${amount}` : `$${amount.toFixed(2)}`;
}

const FREE_LINES = ["Vault Verse", "II.I socials", "A public account and Desk", "No credit card"] as const;

const PUBLIC_TEAM_SHOWS = [
  {
    id: "teams-core",
    label: "Core",
    subtitle: "For a small crew",
    usd: TEAMS_CORE_MONTHLY_USD,
    multiple: "2x",
  },
  {
    id: "teams-beta-core",
    label: "Core Pro",
    subtitle: "For heavier shared work",
    usd: TEAMS_BETA_CORE_MONTHLY_USD,
    multiple: "5x",
  },
  {
    id: "teams-premium",
    label: "Core Plus",
    subtitle: "For large and long-running work",
    usd: TEAMS_PREMIUM_MONTHLY_USD,
    multiple: "20x",
  },
] as const;

function individualWaitlistId(id: (typeof DOUD_CAMPUS_INDIVIDUAL_SHOWS)[number]["id"]): PricingTierId {
  return id === "ultra" ? "plus" : id;
}

export function DoudCampusPricing({
  initialStudentId = "month",
  initialIndividualId = "pro-beta",
  surface = "campus",
  isLoggedIn = false,
}: {
  initialStudentId?: DoudCampusCheckoutId;
  initialIndividualId?: (typeof DOUD_CAMPUS_INDIVIDUAL_SHOWS)[number]["id"];
  surface?: "campus" | "public";
  isLoggedIn?: boolean;
} = {}) {
  const [studentId, setStudentId] = useState<DoudCampusCheckoutId>(initialStudentId);
  const [individualId, setIndividualId] = useState<(typeof DOUD_CAMPUS_INDIVIDUAL_SHOWS)[number]["id"]>(
    initialIndividualId,
  );
  const [teamId, setTeamId] = useState<(typeof PUBLIC_TEAM_SHOWS)[number]["id"]>("teams-core");
  const team = PUBLIC_TEAM_SHOWS.find((plan) => plan.id === teamId) ?? PUBLIC_TEAM_SHOWS[0];
  const freeHref = isLoggedIn ? "/workspace" : "/begin";
  const isPublic = surface === "public";

  const student = DOUD_CAMPUS_STUDENT_CHECKOUTS.find((plan) => plan.id === studentId) ?? DOUD_CAMPUS_STUDENT_CHECKOUTS[0];
  const individual =
    DOUD_CAMPUS_INDIVIDUAL_SHOWS.find((plan) => plan.id === individualId) ?? DOUD_CAMPUS_INDIVIDUAL_SHOWS[0];

  return (
    <div className="esi-beta-program esi-beta-program--campus esi-doud-campus-pricing">
      {isPublic ? null : <p className="esi-beta-program__kicker">Doud Campus</p>}
      <h1 className="esi-careers-hero-grid__line">
        Pick a <span className="esi-doud-campus__mark">plan</span>.
      </h1>

      <div className="esi-doud-campus-pricing__grid">
        <article className="esi-doud-campus-pricing__card is-working" aria-labelledby="campus-student-plan">
          <p className="esi-doud-campus-pricing__beta">Beta</p>
          <h2 id="campus-student-plan">Student</h2>
          <p className="esi-doud-campus-pricing__renew">{DOUD_CAMPUS_STUDENT_SUBTITLE}</p>
          {DOUD_CAMPUS_STUDENT_CHECKOUTS.length > 1 ? (
            <div className="esi-doud-campus-pricing__switch" role="group" aria-label="Student price">
              {DOUD_CAMPUS_STUDENT_CHECKOUTS.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  className={`esi-doud-campus-pricing__choice${student.id === plan.id ? " is-on" : ""}`}
                  aria-pressed={student.id === plan.id}
                  onClick={() => setStudentId(plan.id)}
                >
                  {plan.label}
                </button>
              ))}
            </div>
          ) : null}
          <p className="esi-doud-campus-pricing__note">{DOUD_CAMPUS_STUDENT_ACCESS}</p>
          <p className={`esi-doud-campus-pricing__amount${student.id === "month" ? " is-highlight" : ""}`}>
            {DOUD_CAMPUS_FIRST_MONTH_FREE ? "$0" : money(student.usd)}
            <span>{DOUD_CAMPUS_FIRST_MONTH_FREE ? "first month" : student.period}</span>
          </p>
          <p className="esi-doud-campus-pricing__note">{DOUD_CAMPUS_PRICE_LINE}</p>
          <ul>
            {coreDoudFeatures.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="esi-doud-campus-pricing__note esi-doud-campus-pricing__note--label">{DOUD_CAMPUS_INCLUDES_LABEL}</p>
          <ul>
            {doudCampusIncludes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="esi-doud-campus-pricing__note">{DOUD_CAMPUS_STUDENT_VERIFICATION}</p>
          {doudCampusCollectPayment() ? (
            <Link href={doudCampusOwnCheckoutPath(student.id)} className="esi-doud-campus__doud">
              {DOUD_CAMPUS_FIRST_MONTH_FREE ? "Continue to checkout · first month free" : student.cta}
            </Link>
          ) : (
            <p className="doud-campus-hold">{DOUD_CAMPUS_PAYMENT_HOLD}</p>
          )}
        </article>

        <article className="esi-doud-campus-pricing__card" aria-labelledby="campus-individual-plan">
          <p className="esi-doud-campus-pricing__beta">Beta</p>
          <h2 id="campus-individual-plan">{individual.label}</h2>
          <p className="esi-doud-campus-pricing__renew">{individual.subtitle}</p>
          <div className="esi-doud-campus-pricing__switch" role="group" aria-label="Individual price">
            {DOUD_CAMPUS_INDIVIDUAL_SHOWS.map((plan) => (
              <button
                key={plan.id}
                type="button"
                className={`esi-doud-campus-pricing__quiet${individual.id === plan.id ? " is-shown" : ""}`}
                aria-pressed={individual.id === plan.id}
                onClick={() => setIndividualId(plan.id)}
              >
                {plan.label}
              </button>
            ))}
          </div>
          {"startingLabel" in individual ? (
            <p className="esi-doud-campus-pricing__renew">{individual.startingLabel}</p>
          ) : null}
          <p className="esi-doud-campus-pricing__amount is-quiet">
            {money(individual.usd)}
            <span>{individual.period}</span>
          </p>
          {"startingNote" in individual ? (
            <p className="esi-doud-campus-pricing__renew">{individual.startingNote}</p>
          ) : null}
          {individual.id === "pro-beta" ? (
            <ul>
              {coreDoudFeatures.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          {individual.id !== "pro-beta" && "includesLabel" in individual ? (
            <>
              <p className="esi-doud-campus-pricing__note esi-doud-campus-pricing__note--label">
                {individual.includesLabel}
              </p>
              <ul>
                {(individual.id === "pro-plus" ? DOUD_CAMPUS_PRO_PLUS_FEATURES : DOUD_CAMPUS_ULTRA_FEATURES).map(
                  (line) => (
                    <li key={line}>{line}</li>
                  ),
                )}
              </ul>
            </>
          ) : null}
          <p className="esi-doud-campus-pricing__renew">{DOUD_CAMPUS_INVITE_ONLY}</p>
          <button type="button" className="esi-doud-campus-pricing__closed" disabled>
            {DOUD_CAMPUS_INVITE_ONLY}
          </button>
          {isPublic ? (
            <p className="esi-doud-campus-pricing__renew">
              <Link href={buildWaitlistPath(individualWaitlistId(individual.id))}>No code? Join waitlist</Link>
            </p>
          ) : null}
        </article>

        {isPublic ? (
          <>
            <article className="esi-doud-campus-pricing__card" aria-labelledby="public-free-plan">
              <p className="esi-doud-campus-pricing__beta">Free</p>
              <h2 id="public-free-plan">Free</h2>
              <p className="esi-doud-campus-pricing__renew">For a public account</p>
              <ul>
                {FREE_LINES.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <Link href={freeHref} className="esi-doud-campus__doud">
                Continue
              </Link>
            </article>

            <article className="esi-doud-campus-pricing__card" aria-labelledby="public-team-plan">
              <p className="esi-doud-campus-pricing__beta">Beta</p>
              <h2 id="public-team-plan">{team.label}</h2>
              <p className="esi-doud-campus-pricing__renew">{team.subtitle}</p>
              <div className="esi-doud-campus-pricing__switch" role="group" aria-label="Team price">
                {PUBLIC_TEAM_SHOWS.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    className={`esi-doud-campus-pricing__quiet${team.id === plan.id ? " is-shown" : ""}`}
                    aria-pressed={team.id === plan.id}
                    onClick={() => setTeamId(plan.id)}
                  >
                    {plan.label}
                  </button>
                ))}
              </div>
              <p className="esi-doud-campus-pricing__amount is-quiet">
                {money(team.usd)}
                <span>per user / month</span>
              </p>
              <ul>
                <li>{team.multiple} Doud usage</li>
                <li>{team.multiple} project memory</li>
              </ul>
              <p className="esi-doud-campus-pricing__renew">{DOUD_CAMPUS_INVITE_ONLY}</p>
              <button type="button" className="esi-doud-campus-pricing__closed" disabled>
                {DOUD_CAMPUS_INVITE_ONLY}
              </button>
              <p className="esi-doud-campus-pricing__renew">
                <Link href={buildWaitlistPath(team.id)}>No code? Join waitlist</Link>
              </p>
            </article>

            <article className="esi-doud-campus-pricing__card" aria-labelledby="public-enterprise-plan">
              <p className="esi-doud-campus-pricing__beta">Enterprise</p>
              <h2 id="public-enterprise-plan">Enterprise</h2>
              <p className="esi-doud-campus-pricing__renew">For a school or a company</p>
              <p className="esi-doud-campus-pricing__note">A shared plan. We will talk through it.</p>
              <Link href={CONTACT_SALES_PATH} className="esi-doud-campus__doud">
                Contact sales
              </Link>
            </article>
          </>
        ) : null}
      </div>

      {isPublic ? null : (
        <p className="esi-doud-campus-pricing__back">
          <Link href="/doudcampus">Back to the welcome</Link>
        </p>
      )}
    </div>
  );
}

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
  doudCampusIncludes,
  doudCampusOwnCheckoutPath,
  type DoudCampusCheckoutId,
} from "@/lib/doud-campus/program";

function money(amount: number): string {
  const cents = Math.round(amount * 100);
  return cents % 100 === 0 ? `$${amount}` : `$${amount.toFixed(2)}`;
}

export function DoudCampusPricing({
  initialStudentId = "month",
  initialIndividualId = "pro-beta",
}: {
  initialStudentId?: DoudCampusCheckoutId;
  initialIndividualId?: (typeof DOUD_CAMPUS_INDIVIDUAL_SHOWS)[number]["id"];
} = {}) {
  const [studentId, setStudentId] = useState<DoudCampusCheckoutId>(initialStudentId);
  const [individualId, setIndividualId] = useState<(typeof DOUD_CAMPUS_INDIVIDUAL_SHOWS)[number]["id"]>(
    initialIndividualId,
  );

  const student = DOUD_CAMPUS_STUDENT_CHECKOUTS.find((plan) => plan.id === studentId) ?? DOUD_CAMPUS_STUDENT_CHECKOUTS[0];
  const individual =
    DOUD_CAMPUS_INDIVIDUAL_SHOWS.find((plan) => plan.id === individualId) ?? DOUD_CAMPUS_INDIVIDUAL_SHOWS[0];

  return (
    <div className="esi-beta-program esi-beta-program--campus esi-doud-campus-pricing">
      <p className="esi-beta-program__kicker">Doud Campus</p>
      <h1 className="esi-careers-hero-grid__line">
        Pick a <span className="esi-doud-campus__mark">plan</span>.
      </h1>

      <div className="esi-doud-campus-pricing__grid">
        <article className="esi-doud-campus-pricing__card is-working" aria-labelledby="campus-student-plan">
          <p className="esi-doud-campus-pricing__beta">Beta</p>
          <h2 id="campus-student-plan">Student</h2>
          <p className="esi-doud-campus-pricing__renew">{DOUD_CAMPUS_STUDENT_SUBTITLE}</p>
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
          <p className="esi-doud-campus-pricing__note">{DOUD_CAMPUS_STUDENT_ACCESS}</p>
          <p className={`esi-doud-campus-pricing__amount${student.id === "month" ? " is-highlight" : ""}`}>
            {money(student.usd)}
            <span>{student.period}</span>
          </p>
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
          <Link href={doudCampusOwnCheckoutPath(student.id)} className="esi-doud-campus__doud">
            {student.cta}
          </Link>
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
        </article>
      </div>

      <p className="esi-doud-campus-pricing__back">
        <Link href="/doudcampus">Back to the welcome</Link>
      </p>
    </div>
  );
}

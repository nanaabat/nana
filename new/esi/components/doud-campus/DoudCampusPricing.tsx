"use client";

import { useState } from "react";
import Link from "next/link";
import { individualPlans } from "@/lib/pricing/individual-plans";
import {
  DOUD_CAMPUS_INDIVIDUAL_SHOWS,
  DOUD_CAMPUS_STUDENT_CHECKOUTS,
  DOUD_CAMPUS_SUPPORT_EMAIL,
  type DoudCampusCheckoutId,
} from "@/lib/doud-campus/program";

function money(amount: number): string {
  const cents = Math.round(amount * 100);
  return cents % 100 === 0 ? `$${amount}` : `$${amount.toFixed(2)}`;
}

function storageLabel(bytes: number): string {
  const tb = bytes / 1024 ** 4;
  if (tb >= 1) return `${tb} TB storage`;
  const gb = bytes / 1024 ** 3;
  return `${gb} GB storage`;
}

const STUDENT_FEATURES = [
  "Doud, a voice sketch buddy and versioning layer",
  "Rhino and Illustrator first",
  "Cross-school crews, live twice a week",
];

export function DoudCampusPricing() {
  const [studentId, setStudentId] = useState<DoudCampusCheckoutId>("month");
  const [individualId, setIndividualId] = useState<(typeof DOUD_CAMPUS_INDIVIDUAL_SHOWS)[number]["id"]>(
    "pro-beta",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const student = DOUD_CAMPUS_STUDENT_CHECKOUTS.find((plan) => plan.id === studentId) ?? DOUD_CAMPUS_STUDENT_CHECKOUTS[0];
  const individual =
    DOUD_CAMPUS_INDIVIDUAL_SHOWS.find((plan) => plan.id === individualId) ?? DOUD_CAMPUS_INDIVIDUAL_SHOWS[0];
  const proBeta = individualPlans["pro-beta"];
  const proPlus = individualPlans["pro-plus"];

  async function continueStudent() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/doud-campus/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: student.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.url !== "string") {
        setError(typeof data.error === "string" ? data.error : "Could not start payment.");
        setBusy(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Could not start payment.");
      setBusy(false);
    }
  }

  return (
    <div className="esi-beta-program esi-beta-program--campus esi-doud-campus-pricing">
      <p className="esi-beta-program__kicker">Doud Campus</p>
      <h1 className="esi-careers-hero-grid__line">
        Pick a <span className="esi-doud-campus__mark">plan</span>.
      </h1>
      <p className="esi-careers-hero-grid__body">
        Student is the plan that opens checkout. Price, period, renewal, and how to cancel are on the card
        before you pay. Aba, Inc dba Esi.
      </p>

      <div className="esi-doud-campus-pricing__grid">
        <article className="esi-doud-campus-pricing__card is-working" aria-labelledby="campus-student-plan">
          <p className="esi-doud-campus-pricing__beta">Beta</p>
          <h2 id="campus-student-plan">Student</h2>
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
          <p className={`esi-doud-campus-pricing__amount${student.id === "month" ? " is-highlight" : ""}`}>
            {money(student.usd)}
            <span>{student.period}</span>
          </p>
          {student.id === "term" && "compareUsd" in student ? (
            <p className="esi-doud-campus-pricing__compare">
              3 months at $11.11 is {money(student.compareUsd)}. This price is {money(student.usd)} paid in full.
            </p>
          ) : null}
          {student.id === "year" && "saveUsd" in student && "compareUsd" in student ? (
            <p className="esi-doud-campus-pricing__compare">
              {money(student.usd)} billed yearly. Save {money(student.saveUsd)} compared with {money(student.compareUsd)}.
            </p>
          ) : null}
          <ul>
            {STUDENT_FEATURES.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="esi-doud-campus-pricing__renew">{student.renewal}</p>
          <p className="esi-doud-campus-pricing__renew">
            Cancel in the Stripe Customer Portal, or{" "}
            <a href={`mailto:${DOUD_CAMPUS_SUPPORT_EMAIL}`}>Email me</a>. Canceling stops the next renewal.
          </p>
          <button type="button" className="esi-doud-campus__doud" disabled={busy} onClick={() => void continueStudent()}>
            {busy ? "Opening checkout..." : "Continue"}
          </button>
        </article>

        <article className="esi-doud-campus-pricing__card" aria-labelledby="campus-individual-plan">
          <p className="esi-doud-campus-pricing__beta">Beta</p>
          <h2 id="campus-individual-plan">Individual</h2>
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
          <p className="esi-doud-campus-pricing__amount is-quiet">
            {money(individual.usd)}
            <span>{"starting" in individual && individual.starting ? "starting price" : "per month"}</span>
          </p>
          {individual.id === "pro-beta" ? (
            <ul>
              <li>All models (Echo, ORWD, Mist, Inum, Trace)</li>
              <li>
                {proBeta.usageCaps?.monthly_suggest_calls} suggests / {proBeta.usageCaps?.monthly_land_count} lands a
                month
              </li>
              <li>Up to {proBeta.vaults} vaults</li>
              <li>{storageLabel(proBeta.storageBytes)}</li>
              <li>Invite code required</li>
            </ul>
          ) : null}
          {individual.id === "pro-plus" ? (
            <ul>
              <li>All models (Echo, ORWD, Mist, Inum, Trace)</li>
              <li>
                {proPlus.usageCaps?.monthly_suggest_calls} suggests / {proPlus.usageCaps?.monthly_land_count} lands a
                month
              </li>
              <li>Up to {proPlus.vaults} vaults</li>
              <li>{storageLabel(proPlus.storageBytes)}</li>
              <li>Invite code required</li>
            </ul>
          ) : null}
          {individual.id === "ultra" ? (
            <ul>
              <li>Starting price for Ultra Beta.</li>
              <li>This column does not open checkout.</li>
            </ul>
          ) : null}
          <button type="button" className="esi-doud-campus-pricing__closed" disabled>
            Not open
          </button>
        </article>
      </div>

      {error ? (
        <p className="esi-doud-campus__error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="esi-doud-campus-pricing__back">
        <Link href="/doudcampus">Back to the welcome</Link>
      </p>
    </div>
  );
}

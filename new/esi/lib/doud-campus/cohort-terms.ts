/**
 * Fall 2027 and Spring 2028.
 * Anything Praise has not set is the literal placeholder "TBD".
 * Do not fill these with guessed calendar days.
 */
export const DOUD_CAMPUS_COHORTS = [
  {
    id: "fall-2027",
    label: "Fall 2027",
    applicationsOpen: "TBD",
    termStarts: "TBD",
    liveHours: "Two live hours a week",
    meetingDays: "Tuesday and Thursday, or Monday and Wednesday",
    breaks: "TBD",
    termEnds: "TBD",
  },
  {
    id: "spring-2028",
    label: "Spring 2028",
    applicationsOpen: "TBD",
    termStarts: "TBD",
    liveHours: "Two live hours a week",
    meetingDays: "Tuesday and Thursday, or Monday and Wednesday",
    breaks: "TBD",
    termEnds: "TBD",
  },
] as const;

export type DoudCampusCohortId = (typeof DOUD_CAMPUS_COHORTS)[number]["id"];

export const DOUD_CAMPUS_DEFAULT_COHORT: DoudCampusCohortId = "fall-2027";

export function doudCampusCohort(id: string | null | undefined) {
  return DOUD_CAMPUS_COHORTS.find((term) => term.id === id) ?? null;
}

/** Dates still missing. Shown in the PR, not invented here. */
export const DOUD_CAMPUS_DATES_NEEDED = [
  "Fall 2027: applications open",
  "Fall 2027: term starts",
  "Fall 2027: break weeks",
  "Fall 2027: term ends",
  "Spring 2028: applications open",
  "Spring 2028: term starts",
  "Spring 2028: break weeks",
  "Spring 2028: term ends",
] as const;

export const DOUD_CAMPUS_BREAKS_NOTE =
  "Break weeks for Fall 2027 and Spring 2028 are TBD. We will name the weeks before each term starts.";

/** Application does not charge. Stripe checkout code stays in the repo. */
export function doudCampusCollectPayment(): boolean {
  return false;
}

export const DOUD_CAMPUS_PAYMENT_HOLD =
  "No payment now. We'll confirm before anything is charged.";

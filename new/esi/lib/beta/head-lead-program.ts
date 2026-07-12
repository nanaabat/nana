/** Public Head Beta Lead program (6-month campaign). */

/** Soft default only: real pay is admin-set per agreement (cents on the lead). */
export const HEAD_LEAD_PAY_PER_RECRUIT = 5;
/** @deprecated Prefer per-lead pay_cents_per_recruit; kept for finance seed math. */
export const HEAD_LEAD_PAY_PER_HOUR = HEAD_LEAD_PAY_PER_RECRUIT;
export const HEAD_LEAD_POD_SIZE = 100;
export const HEAD_LEAD_PAY_AT_FULL_POD = HEAD_LEAD_PAY_PER_RECRUIT * HEAD_LEAD_POD_SIZE;
export const MEMBER_PRICE = 20;
export const ESI_SHARE = MEMBER_PRICE - HEAD_LEAD_PAY_PER_RECRUIT;

/** Max contracted Head Leads (HBL-01 … HBL-10). */
export const HEAD_LEAD_SEATS = 10;
/** Invite codes seeded per accepted lead (one per pod seat). */
export const HEAD_LEAD_CODE_BATCH_SIZE = HEAD_LEAD_POD_SIZE;
export const HEAD_LEAD_COHORT_PREFIX = "HBL";

export function formatHeadLeadCohort(index: number): string {
  return `${HEAD_LEAD_COHORT_PREFIX}-${String(index).padStart(2, "0")}`;
}

export function listHeadLeadCohortIds(seats = HEAD_LEAD_SEATS): string[] {
  return Array.from({ length: seats }, (_, i) => formatHeadLeadCohort(i + 1));
}

export const headLeadProgram = {
  slug: "head-beta-lead",
  title: "Head Beta Lead",
  season: "2026",
  duration: "6 months",
  seats: 10,
  tagline: "Train a pod of testers as an independent contractor. Help end lost designs and restarts.",
  heroLine: "Contractor pay for leading a tester pod.",
  body: "Head Beta Leads recruit studios, coach a pod, and help ship collaboration that remembers. Pay is per tester under your signed agreement, not guaranteed income.",
  closing: "Only 10 seats. Apply, screen, sign the contract, then we provision your portal.",
  invite: "Book a screening call and apply below.",
  applySubject: "Head Beta Lead application: Esi",
  rolePanel: {
    kicker: "The role",
    title: "Own a pod.",
    sub: "Recruit. Coach. Ship feedback.",
    lines: [
      { label: "You bring", value: "Studios & designers" },
      { label: "You coach", value: "Up to 100 testers" },
      { label: "You earn", value: "Per tester you manage" },
      { label: "We build", value: "Durable design memory" },
    ],
  },
  sellPoints: [
    {
      title: "Own a pod",
      body: "Onboard and coach the people you bring: office hours and feedback that ships.",
    },
    {
      title: "Get paid for the pod you run",
      body: "Agreed monthly rate per tester you recruit and manage. Manage fewer → earn less. Rate is in your contract.",
    },
    {
      title: "Send invites one by one",
      body: "When someone is ready, email them an invite from your portal. No bulk code dump.",
    },
  ],
} as const;

/** Public commitment copy: no hardcoded dollar; rate is set in the agreement. */
export const headLeadCommitment = {
  payPerRecruit: HEAD_LEAD_PAY_PER_RECRUIT,
  payPerHour: HEAD_LEAD_PAY_PER_HOUR,
  memberPrice: MEMBER_PRICE,
  esiShare: ESI_SHARE,
  fullPodPay: HEAD_LEAD_PAY_AT_FULL_POD,
  podSize: HEAD_LEAD_POD_SIZE,
  payForTimeLabel: "Pay / managed tester",
  payForTimeBlurb:
    "You earn an agreed monthly amount for each tester you recruit and manage, only after you sign. Example rates shown in recruiting materials are illustrations; your rate is in the contract you sign. Pay is not guaranteed income.",
  hours: {
    trainingWeek: {
      label: "Training week",
      range: "Part-time",
      total: "~1 week",
      note: "Product, pitch, portal, shadow calls.",
    },
    ongoing: {
      label: "Running your pod",
      range: "Part-time",
      total: "pace set with you",
      note: "Recruit, onboard, office hours, feedback.",
    },
  },
  rules: [
    "Coach the people you bring. No multi-level downlines.",
    "Pay follows testers you recruit and manage; rate set in your agreement.",
    "Contract first; portal and codes after you sign.",
  ],
} as const;

/** Launch ramp: short public version. */
export const headLeadSchedule = {
  phase0: {
    id: "hire",
    title: "Apply & screen",
    who: "You + founder",
    goal: "Fit check",
    items: ["Apply with a screening slot", "We send the payment agreement / contract", "You sign → we provision"],
  },
  phase1: {
    id: "train",
    title: "Train",
    who: "Founder + leads",
    goal: "Ready to coach",
    days: [
      {
        day: "Training week",
        hours: "part-time",
        agenda: [
          "Product + pitch",
          "Portal: send invites, track your pod",
          "Shadow a kickoff",
        ],
      },
    ],
  },
  phase2: {
    id: "run",
    title: "Run your pod",
    who: "You",
    goal: "Grow testers you coach",
    items: [
      "Send invites one at a time",
      "Earn per tester you manage",
      "Coach your pod",
    ],
  },
} as const;

export const headLeadAccountLimits = [
  {
    title: "Paid beta seat",
    body: "Invite-gated Studio, Echo (beta), lounge, and cohort calls.",
  },
  {
    title: "Lead pod",
    body: "Coach up to 100 testers you bring. No multi-level downlines.",
  },
  {
    title: "Support",
    body: "Pod lead first; product bugs to lounge / founder.",
  },
] as const;

/** Internal / post-commitment only. */
export const headLeadPayTable = [
  { recruits: 25, pay: 25 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 50, pay: 50 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 75, pay: 75 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 100, pay: 100 * HEAD_LEAD_PAY_PER_RECRUIT },
] as const;

/** Public Head Beta Lead program (6-month campaign). */

export const HEAD_LEAD_PAY_PER_RECRUIT = 2.5;
export const HEAD_LEAD_POD_SIZE = 100;
export const HEAD_LEAD_PAY_AT_FULL_POD = HEAD_LEAD_PAY_PER_RECRUIT * HEAD_LEAD_POD_SIZE;
export const MEMBER_PRICE = 20;
export const ESI_SHARE = MEMBER_PRICE - HEAD_LEAD_PAY_PER_RECRUIT;

export const headLeadProgram = {
  slug: "head-beta-lead",
  title: "Head Beta Lead",
  season: "2026",
  duration: "6 months",
  seats: 10,
  tagline:
    "Grow the community that ends lost designs and restarts — collaboration across design, for everyone.",
  heroLine: "Help end the cycle of lost designs, restarts, and broken collaboration.",
  body: "Head Beta Leads are the field team for Esi. The pain is familiar: you lose a design when software crashes, restart from scratch, overwrite the good version, and collaboration across tools and people stays manual and hard. The goal is the opposite — never lose your work again, experiment experiment experiment, and build the best collaborative software for design. You bring designers and studios with different experiences into the product, coach a pod of up to 100 paying members, and help turn early users into a real community that takes that first step.",
  closing:
    "You get a pod to own, a paid role for the people you bring in, and a seat in shaping software that saves people 10× the grind of manual collaboration. Every member you onboard is another experience on board — another step toward design memory that does not disappear. Training week gets you ready. Then you run.",
  invite: "Only 10 seats. Apply while the cohort is open.",
  applyEmail: "admin@tryesi.com",
  applySubject: "Head Beta Lead application: Esi",
  rolePanel: {
    kicker: "The role",
    title: "Never lose work again",
    sub: "Experiment. Experiment. Experiment.",
    lines: [
      { label: "What you bring", value: "different studios" },
      { label: "What we build", value: "best collab software" },
      { label: "Vs manual handoff", value: "10× less grind" },
      { label: "When it crashes", value: "the line stays" },
    ],
  },
  sellPoints: [
    {
      title: "Own a pod",
      body: "You are the face of Esi for up to 100 paying members: onboarding, office hours, and the feedback that ships into the product — so people stop losing work and starting over.",
    },
    {
      title: "Bring different experiences aboard",
      body: "Studios, schools, and solo designers each break collaboration differently. You recruit that range so we can make software that actually holds under real work.",
    },
    {
      title: "Ship memory people can trust",
      body: "No overwrite panic. No crash restart. Scrub back to any version and keep experimenting — that is the story we are proving with this community.",
    },
    {
      title: "Get paid for results",
      body: "You earn for the people you bring and keep active. We walk through pay and contract on the screening call.",
    },
  ],
} as const;

/** Public commitment copy: no payment math, no cut-of-$20 language. */
export const headLeadCommitment = {
  payPerRecruit: HEAD_LEAD_PAY_PER_RECRUIT,
  memberPrice: MEMBER_PRICE,
  esiShare: ESI_SHARE,
  fullPodPay: HEAD_LEAD_PAY_AT_FULL_POD,
  podSize: HEAD_LEAD_POD_SIZE,
  hours: {
    trainingWeek: {
      label: "Training week",
      range: "4-6 hrs / day",
      total: "~25-35 hrs",
      note: "Product, pitch, lounge, calendar, shadow founder calls.",
    },
    ongoing: {
      label: "While you run your pod",
      range: "Part-time, steady",
      total: "pace set with you",
      note: "Recruiting, onboarding, pod office hours, standups, feedback digests.",
    },
  },
  rules: [
    "You own a pod and coach the members you bring in.",
    "You earn only on people you personally bring and keep active. No multi-level downlines.",
    "Enterprise intros you originate may include a finder fee if we close.",
    "You represent Esi honestly: beta product, fair use, and support through your pod first.",
    "You get paid for results. Details are shared when you are ready to start.",
  ],
} as const;

/** Launch ramp into the 6-month program. */
export const headLeadSchedule = {
  phase0: {
    id: "hire",
    title: "Days 1-2: Join",
    who: "Founder",
    goal: "Bring on all 10 Head Leads",
    items: [
      "Apply on this page and short screening call",
      "Contract + calendar invite same day",
      "Receive your invite cohort codes",
    ],
  },
  phase1: {
    id: "train",
    title: "Days 3-9: Train",
    who: "Founder + 10 leads",
    goal: "Every lead can pitch, onboard, and run a pod",
    days: [
      {
        day: "Day 3 (Mon)",
        hours: "5 hrs",
        agenda: [
          "Standup + contracts confirmed",
          "Product walkthrough (Echo, Studio, billing)",
          "Invite codes, lounge, how attribution works",
          "Pitch practice + homework: 40 warm contacts",
        ],
      },
      {
        day: "Day 4 (Tue)",
        hours: "5 hrs",
        agenda: [
          "Live demo practice",
          "Waitlist share loop",
          "Shadow a founder cohort kickoff",
          "Draft first outreach messages",
        ],
      },
      {
        day: "Day 5 (Wed)",
        hours: "4 hrs",
        agenda: [
          "Founder AMA (leads as hosts-in-training)",
          "Feedback digest template",
          "What members get: account limits and fair use",
          "Soft warm outreach starts",
        ],
      },
      {
        day: "Day 6 (Thu)",
        hours: "5 hrs",
        agenda: [
          "Pod office hours roleplay",
          "Enterprise intro rules (you intro, founder closes)",
          "Calendar ownership",
          "Certification checklist",
        ],
      },
      {
        day: "Day 7-9",
        hours: "3-4 hrs / day",
        agenda: [
          "Finish certification",
          "Warm list ready",
          "Go-live confirmed for week 2",
        ],
      },
    ],
  },
  phase2: {
    id: "run",
    title: "Run your pod",
    who: "10 leads",
    goal: "Grow the community toward 1,000 paid seats — one step closer to design memory for everyone",
    items: [
      "Daily standup with the founder (short)",
      "Recruit and onboard toward ~100 active members per lead",
      "Host pod office hours; file weekly feedback",
      "Help paid members grow the public waitlist",
      "Coach members so they collaborate easily and never lose the design",
    ],
  },
} as const;

export const headLeadAccountLimits = [
  {
    title: "Paid beta seat",
    body: "Invite-gated access to Studio, Echo for Rhino (beta), lounge, and founder cohort calls.",
  },
  {
    title: "Fair use",
    body: "Beta capacity is shared. Abuse, scraping, or resale of access can suspend a seat. See /legal/usage-limits.",
  },
  {
    title: "Lead pod",
    body: "Each Head Lead coaches up to 100 attributed paying members. No multi-level downlines.",
  },
  {
    title: "Support path",
    body: "Members ask the pod lead first. Product bugs go to lounge / founder. Enterprise demos stay on the founder calendar.",
  },
] as const;

/** Internal / post-commitment only (not shown on the public page). */
export const headLeadPayTable = [
  { recruits: 25, pay: 25 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 50, pay: 50 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 75, pay: 75 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 100, pay: 100 * HEAD_LEAD_PAY_PER_RECRUIT },
] as const;

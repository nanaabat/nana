/** Public Head Beta Lead program — 6-month campaign. */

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
  tagline: "Lead the Esi beta from the inside. Build a pod. Shape the product.",
  heroLine: "Ten people. Six months. Build Esi with the people who will use it.",
  body: "Head Beta Leads are the field team for Esi’s paid beta. You bring designers and studios into the product, coach a pod of up to 100 members, and sit close to the founder as we turn early users into a real community — and a waitlist that proves demand.",
  closing:
    "This is a six-month contractor role with real ownership of a pod, not a side gig and not a full-time job offer. Compensation is shared after you commit. If you can show up for the training week and the months that follow, we want to meet you.",
  invite: "Only 10 seats. Applications close when the cohort is full.",
  applyEmail: "admin@tryesi.com",
  applySubject: "Head Beta Lead application — Esi",
  sellPoints: [
    {
      title: "Own a pod",
      body: "You are the face of Esi for up to 100 paying members — onboarding, office hours, and the feedback that ships.",
    },
    {
      title: "Build with the founder",
      body: "Daily standups, cohort calls, and AMAs. You are not a ticket in a queue — you help run the program.",
    },
    {
      title: "Grow the waitlist",
      body: "Paid members mint invites. Your pod becomes the engine that pushes the public waitlist toward one million.",
    },
    {
      title: "Paid for results",
      body: "You are compensated for the people you bring and keep active. Exact terms are in the contract after you commit — not on this page.",
    },
  ],
} as const;

/** Public commitment copy — no payment math, no “cut of $20” language. */
export const headLeadCommitment = {
  payPerRecruit: HEAD_LEAD_PAY_PER_RECRUIT,
  memberPrice: MEMBER_PRICE,
  esiShare: ESI_SHARE,
  fullPodPay: HEAD_LEAD_PAY_AT_FULL_POD,
  podSize: HEAD_LEAD_POD_SIZE,
  hours: {
    trainingWeek: {
      label: "Training week",
      range: "4–6 hrs / day",
      total: "~25–35 hrs",
      note: "Product, pitch, lounge, calendar, shadow founder calls.",
    },
    ongoing: {
      label: "Ongoing (6 months)",
      range: "Part-time, steady",
      total: "cap discussed in contract",
      note: "Recruiting, onboarding, pod office hours, standups, feedback digests.",
    },
  },
  rules: [
    "Six-month contractor engagement — not employment, not a one-week sprint.",
    "You earn only on people you personally bring and keep active. No multi-level downlines.",
    "Compensation details are shared after you commit and sign — not published on this page.",
    "Enterprise intros you originate may include a finder fee if we close — terms in the contract.",
    "You represent Esi honestly: beta product, fair use, and support through your pod first.",
  ],
} as const;

/** Launch ramp into the 6-month program. */
export const headLeadSchedule = {
  phase0: {
    id: "hire",
    title: "Days 1–2 — Join",
    who: "Founder",
    goal: "Contract all 10 Head Leads",
    items: [
      "Apply and short screening call",
      "Contract + calendar invite same day",
      "Receive your invite cohort codes",
    ],
  },
  phase1: {
    id: "train",
    title: "Days 3–9 — Train",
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
          "What members get — account limits & fair use",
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
        day: "Day 7–9",
        hours: "3–4 hrs / day",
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
    title: "Months 1–6 — Run your pod",
    who: "10 leads",
    goal: "Grow and coach toward 1,000 paid seats + waitlist momentum",
    items: [
      "Daily standup with the founder (short)",
      "Recruit and onboard toward ~100 active members per lead",
      "Host pod office hours; file weekly feedback",
      "Help paid members grow the public waitlist",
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

/** Internal / post-commitment only — not shown on the public page. */
export const headLeadPayTable = [
  { recruits: 25, pay: 25 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 50, pay: 50 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 75, pay: 75 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 100, pay: 100 * HEAD_LEAD_PAY_PER_RECRUIT },
] as const;

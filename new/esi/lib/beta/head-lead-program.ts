/** Public Head Beta Lead program — July 2026 campaign. */

export const HEAD_LEAD_PAY_PER_RECRUIT = 2.5;
export const HEAD_LEAD_POD_SIZE = 100;
export const HEAD_LEAD_PAY_AT_FULL_POD = HEAD_LEAD_PAY_PER_RECRUIT * HEAD_LEAD_POD_SIZE; // $250
export const MEMBER_PRICE = 20;
export const ESI_SHARE = MEMBER_PRICE - HEAD_LEAD_PAY_PER_RECRUIT; // $17.50

export const headLeadProgram = {
  slug: "head-beta-lead",
  title: "Head Beta Lead",
  season: "July 2026",
  seats: 10,
  tagline: "Train with us. Own a pod of 100. Earn a cut of every $20 seat you bring.",
  heroLine: "Ten people. One month. Build the Esi beta from the inside.",
  body: "Head Beta Leads are contractors for the July paid beta. You recruit and onboard paying members, coach a pod of up to 100, and earn $2.50 from every active $20 subscription attributed to your invite code. The 1,000 paid betas then drive the public waitlist toward 1M.",
  closing:
    "This is a short, intense sprint — not a full-time job offer. Read the hours and pay before you apply. If you can commit, we want to meet you in the next 48 hours.",
  invite: "Applications close when 10 leads are contracted.",
  applyEmail: "admin@tryesi.com",
  applySubject: "Head Beta Lead application — July 2026",
} as const;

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
    recruitSprint: {
      label: "Recruit & coach weeks",
      range: "6–8 hrs / day",
      total: "cap 40–50 hrs / week",
      note: "Recruiting, onboarding, pod office hours, daily standup, feedback digests.",
    },
  },
  rules: [
    "One-level only: you earn on people you personally bring — not on other leads’ recruits.",
    "Pay = active attributed recruits × $2.50 / month, only while their subscription is active.",
    "Your own $20 seat does not pay you a self-cut.",
    "Payout timing: as-you-go (monthly) or held until your pod of 100 is complete — set in your contract.",
    "Enterprise intros: 5% of first invoice if you intro and we close.",
    "Contractor status: you are not an employee; no benefits; you handle your own taxes.",
    "Hours are expected for coaching quality; pay is results-based (active seats), not hourly wage.",
  ],
} as const;

/** Compressed launch: hire in 2 days → train 1 week → recruit the following week. */
export const headLeadSchedule = {
  phase0: {
    id: "hire",
    title: "Days 1–2 — Hire",
    who: "Founder",
    goal: "Contract all 10 Head Leads",
    items: [
      "Publish /beta-leads and share with shortlist",
      "30-min screening calls (batch)",
      "Send contract + calendar invite same day",
      "Issue lead invite cohort codes (HBL-01 … HBL-10)",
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
          "09:00 Standup + contracts confirmed",
          "09:30 Product walkthrough (Echo, Studio, billing)",
          "11:30 Invite codes, attribution sheet, lounge",
          "14:00 Pitch script + objection handling",
          "16:00 Homework: list 40 warm contacts",
        ],
      },
      {
        day: "Day 4 (Tue)",
        hours: "5 hrs",
        agenda: [
          "09:00 Standup",
          "09:30 Live demo practice (pairs)",
          "11:30 Waitlist viral loop + share links",
          "14:00 Shadow founder cohort kickoff",
          "16:00 Homework: draft first 10 outreach messages",
        ],
      },
      {
        day: "Day 5 (Wed)",
        hours: "4 hrs",
        agenda: [
          "09:00 Standup",
          "09:30 Founder AMA (leads as hosts-in-training)",
          "11:00 Feedback form + weekly digest template",
          "13:00 Account limits & fair use (what members get)",
          "15:00 Soft outreach starts (warm only)",
        ],
      },
      {
        day: "Day 6 (Thu)",
        hours: "5 hrs",
        agenda: [
          "09:00 Standup",
          "09:30 Practice pod office hours (roleplay)",
          "11:30 Enterprise intro rules (you intro, founder closes)",
          "14:00 Calendar ownership: pod slots + RSVPs",
          "16:00 Certification checklist (must pass to recruit)",
        ],
      },
      {
        day: "Day 7–9 (Fri–Sun)",
        hours: "3–4 hrs / day",
        agenda: [
          "Async: finish certification checklist",
          "Optional office hours with founder",
          "Warm list ready: 40+ contacts per lead",
          "Monday go-live confirmed",
        ],
      },
    ],
  },
  phase2: {
    id: "recruit",
    title: "Week 2+ — Recruit",
    who: "10 leads",
    goal: "Fill pods toward 1,000 paid seats",
    items: [
      "Daily 09:00 ET standup (20 min) — required",
      "Recruit + onboard toward ~100 seats / lead",
      "Host pod office hours; file weekly feedback digest",
      "Mint waitlist invites through paid members → 1M path",
    ],
  },
} as const;

/** What each paid beta account can use — leads must explain this. */
export const headLeadAccountLimits = [
  {
    title: "Paid beta seat",
    body: "$20 / month. Invite-gated. Access to Studio, Echo for Rhino (beta), lounge, and founder cohort calls.",
  },
  {
    title: "Fair use",
    body: "Beta capacity is shared. Heavy abuse, scraping, or resale of access can suspend the seat. See /legal/usage-limits.",
  },
  {
    title: "Lead pod cap",
    body: "Each Head Lead targets up to 100 attributed paying seats. Codes are tracked; no multi-level downlines.",
  },
  {
    title: "Support path",
    body: "Members ask the pod lead first. Leads escalate product bugs to lounge / founder. Enterprise demos go to the founder calendar only.",
  },
] as const;

export const headLeadPayTable = [
  { recruits: 25, pay: 25 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 50, pay: 50 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 75, pay: 75 * HEAD_LEAD_PAY_PER_RECRUIT },
  { recruits: 100, pay: 100 * HEAD_LEAD_PAY_PER_RECRUIT },
] as const;

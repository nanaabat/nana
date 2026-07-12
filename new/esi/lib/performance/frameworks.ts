/**
 * Esi Performance frameworks — laws, checklists, bands.
 *
 * Inspired by (not copied from) how large companies evaluate people:
 * - Google: OKRs + calibration + impact over activity
 * - Meta: written narratives + peer signal + stack-rank discipline historically
 * - Amazon: Leadership Principles as a shared rubric + narrative packets
 * - Tesla: first-principles outputs, hard shipping targets, urgency
 *
 * Esi adapts those patterns to five lenses: employees, testers (+ future discount),
 * founders, advisors, and a VC diligence checklist.
 */

export type PerformanceSubjectKind =
  | "employee"
  | "tester"
  | "founder"
  | "advisor"
  | "vc_lens";

export type PerformanceBand =
  | "needs_focus"
  | "developing"
  | "strong"
  | "exceptional";

export type ChecklistItemDef = {
  id: string;
  label: string;
  detail: string;
  required?: boolean;
};

export type PerformanceLaw = {
  id: string;
  title: string;
  sourceHint: string;
  body: string;
};

export type SubjectFramework = {
  kind: PerformanceSubjectKind;
  label: string;
  blurb: string;
  laws: PerformanceLaw[];
  checklist: ChecklistItemDef[];
  submissionPrompts: { id: string; label: string; hint: string }[];
};

/** Future paid-product discount ladder for beta testers (entitlement, not live Stripe coupons yet). */
export type TesterDiscountTier = {
  band: PerformanceBand;
  discountPercent: number;
  label: string;
  rule: string;
};

export const TESTER_DISCOUNT_LADDER: TesterDiscountTier[] = [
  {
    band: "needs_focus",
    discountPercent: 0,
    label: "No early offer yet",
    rule: "Silent / unlinked / no meaningful reports this cycle.",
  },
  {
    band: "developing",
    discountPercent: 5,
    label: "Early access · 5%",
    rule: "Prompted or light reporting; showed up on testing hours.",
  },
  {
    band: "strong",
    discountPercent: 15,
    label: "Builder rate · 15%",
    rule: "Regular reports, testing windows kept, usable product signal.",
  },
  {
    band: "exceptional",
    discountPercent: 25,
    label: "Founding tester · 25%",
    rule: "High-signal bugs/UX, sustained hours, community help — written confirmation before GA.",
  },
];

export const PERFORMANCE_LAWS_GLOBAL: PerformanceLaw[] = [
  {
    id: "impact-over-activity",
    title: "Impact over activity",
    sourceHint: "Google / Meta",
    body: "Count outcomes that changed the product or company — not meetings attended or tickets touched without signal.",
  },
  {
    id: "written-evidence",
    title: "Written evidence",
    sourceHint: "Amazon narratives",
    body: "Every cycle needs a short written packet: what shipped, what failed, what you will do next. Calibrate from text + data, not vibes alone.",
  },
  {
    id: "calibrate",
    title: "Calibrate before labels stick",
    sourceHint: "Google / Meta",
    body: "Bands are provisional until a second reader (founder or peer admin) checks for inflation and unfairness.",
  },
  {
    id: "first-principles-outputs",
    title: "First-principles outputs",
    sourceHint: "Tesla",
    body: "Prefer hard artifacts: shipped code, reproducible bugs, signed agreements, closed raises — over status theater.",
  },
  {
    id: "no-surprise-rewards",
    title: "No surprise rewards",
    sourceHint: "Esi",
    body: "Tester discounts and employee outcomes must map to a published ladder. If we change the ladder, we version it and tell people.",
  },
];

export const SUBJECT_FRAMEWORKS: Record<PerformanceSubjectKind, SubjectFramework> = {
  employee: {
    kind: "employee",
    label: "Employees & contractors",
    blurb: "OKR + principle rubric + written narrative. Links to People directory.",
    laws: [
      {
        id: "emp-okr",
        title: "Objectives are few and owned",
        sourceHint: "Google OKRs",
        body: "1–3 objectives per cycle. Key results must be measurable without a meeting.",
      },
      {
        id: "emp-scope",
        title: "Scope matches level",
        sourceHint: "Meta leveling",
        body: "Judge relative to role: IC craft depth vs lead coordination. Do not punish ICs for missing org-wide KPIs they do not own.",
      },
    ],
    checklist: [
      {
        id: "goals_set",
        label: "Cycle goals agreed",
        detail: "Objectives written and acknowledged by manager.",
        required: true,
      },
      {
        id: "mid_check",
        label: "Mid-cycle check-in",
        detail: "At least one documented progress conversation.",
      },
      {
        id: "self_narrative",
        label: "Self narrative submitted",
        detail: "What shipped / blocked / next — written packet.",
        required: true,
      },
      {
        id: "manager_narrative",
        label: "Manager narrative",
        detail: "Manager packet with evidence links.",
        required: true,
      },
      {
        id: "calibrated",
        label: "Calibrated",
        detail: "Second reader agreed on band.",
        required: true,
      },
    ],
    submissionPrompts: [
      {
        id: "shipped",
        label: "What shipped",
        hint: "Links to PRs, designs, launches.",
      },
      {
        id: "missed",
        label: "What missed",
        hint: "Honest misses — no blame theater.",
      },
      {
        id: "next",
        label: "Next cycle bet",
        hint: "One clear bet.",
      },
    ],
  },
  tester: {
    kind: "tester",
    label: "Testers",
    blurb:
      "Engagement + report quality + hours → performance band → future discount entitlement.",
    laws: [
      {
        id: "tester-signal",
        title: "Signal beats presence",
        sourceHint: "Amazon / Esi",
        body: "A reproducible bug or crisp UX write-up beats silent Zoom attendance.",
      },
      {
        id: "tester-ladder",
        title: "Discount follows the ladder",
        sourceHint: "Esi",
        body: "Bands map to TESTER_DISCOUNT_LADDER. Entitlements are recorded; Stripe coupons apply only when we launch GA offers in writing.",
      },
    ],
    checklist: [
      {
        id: "windows_kept",
        label: "Testing windows on file & kept",
        detail: "Recurring hours exist; mark-done rate healthy.",
        required: true,
      },
      {
        id: "reports_filed",
        label: "Reports filed this cycle",
        detail: "At least one actionable issue or check-in.",
        required: true,
      },
      {
        id: "reproducible",
        label: "Reports are reproducible",
        detail: "Steps / product / severity present.",
      },
      {
        id: "discount_explained",
        label: "Discount band explained to tester",
        detail: "They know how this cycle affects future pricing offers.",
      },
    ],
    submissionPrompts: [
      {
        id: "best_catch",
        label: "Best catch this cycle",
        hint: "Link to issue id.",
      },
      {
        id: "product_love",
        label: "What you love most",
        hint: "Surfaces that keep you.",
      },
    ],
  },
  founder: {
    kind: "founder",
    label: "Founders",
    blurb: "Company OKRs, runway discipline, shipping cadence, fundraising readiness.",
    laws: [
      {
        id: "fnd-runway",
        title: "Runway is a first-class KR",
        sourceHint: "Tesla urgency + finance",
        body: "Burn and cash decisions show up in the same packet as product.",
      },
      {
        id: "fnd-ship",
        title: "Ship cadence is public to the team",
        sourceHint: "Meta / Google",
        body: "What landed this cycle is listed — no private mythology.",
      },
    ],
    checklist: [
      {
        id: "company_okrs",
        label: "Company OKRs current",
        detail: "Posted and dated.",
        required: true,
      },
      {
        id: "finance_glance",
        label: "Finance glance reviewed",
        detail: "Burn / runway / open dues in Admin Finance.",
        required: true,
      },
      {
        id: "ship_log",
        label: "Ship log written",
        detail: "Changelog or internal ship list.",
        required: true,
      },
      {
        id: "hiring_truth",
        label: "Hiring / advisor truth",
        detail: "Open roles and advisor load honest.",
      },
    ],
    submissionPrompts: [
      {
        id: "north_star",
        label: "North-star metric move",
        hint: "What moved and why.",
      },
      {
        id: "risk",
        label: "Top risk",
        hint: "One sentence.",
      },
    ],
  },
  advisor: {
    kind: "advisor",
    label: "Advisors",
    blurb: "Advice → action, intros, hours, COI. Relationship lives on People (advisor).",
    laws: [
      {
        id: "adv-action",
        title: "Advice must convert",
        sourceHint: "Amazon ownership",
        body: "Score advisors on decisions unblocked and intros closed — not calendar density.",
      },
    ],
    checklist: [
      {
        id: "scope_letter",
        label: "Scope / equity letter on file",
        detail: "Legal + People aware.",
        required: true,
      },
      {
        id: "hours_logged",
        label: "Hours or sessions logged",
        detail: "Light touch is fine if outcomes are clear.",
      },
      {
        id: "intro_outcomes",
        label: "Intro outcomes recorded",
        detail: "Who met whom; status.",
      },
      {
        id: "coi",
        label: "Conflicts disclosed",
        detail: "Competing products / funds.",
        required: true,
      },
    ],
    submissionPrompts: [
      {
        id: "unblocked",
        label: "What you unblocked",
        hint: "Decision or intro.",
      },
    ],
  },
  vc_lens: {
    kind: "vc_lens",
    label: "VC lens",
    blurb: "What diligence looks for — map evidence from Finance, Growth, Testers, Legal.",
    laws: [
      {
        id: "vc-retention",
        title: "Retention > vanity growth",
        sourceHint: "Investor diligence",
        body: "Show who stays and why (tester engaged band, paid beta MRR quality).",
      },
      {
        id: "vc-team",
        title: "Team can execute",
        sourceHint: "Investor diligence",
        body: "Founder packet + employee calibration prove the org can ship under constraint.",
      },
    ],
    checklist: [
      {
        id: "problem_proof",
        label: "Problem proof",
        detail: "User pain evidenced (issues, interviews).",
        required: true,
      },
      {
        id: "usage_proof",
        label: "Usage proof",
        detail: "Engagement / MRR / active testers.",
        required: true,
      },
      {
        id: "unit_econ",
        label: "Unit economics sketch",
        detail: "Even rough — burn vs contribution.",
        required: true,
      },
      {
        id: "moat_note",
        label: "Moat / why now",
        detail: "One page.",
      },
      {
        id: "ask_use",
        label: "Ask & use of funds",
        detail: "Aligned with Finance seed gap.",
        required: true,
      },
    ],
    submissionPrompts: [
      {
        id: "investor_one_pager",
        label: "Investor one-pager link",
        hint: "Internal doc URL.",
      },
    ],
  },
};

export function bandLabel(band: PerformanceBand): string {
  switch (band) {
    case "needs_focus":
      return "Needs focus";
    case "developing":
      return "Developing";
    case "strong":
      return "Strong";
    case "exceptional":
      return "Exceptional";
  }
}

export function discountForBand(band: PerformanceBand): TesterDiscountTier {
  return (
    TESTER_DISCOUNT_LADDER.find((t) => t.band === band) ?? TESTER_DISCOUNT_LADDER[0]!
  );
}

/**
 * Derive a tester band from engagement-style signals (admin can override).
 * Inputs are intentionally coarse so we can feed TesterEngagement later.
 */
export function deriveTesterBand(input: {
  careStage?: string | null;
  reportsThisWeek?: number;
  hoursLoggedMinutes7d?: number;
  openCount?: number;
}): PerformanceBand {
  const stage = (input.careStage ?? "").toLowerCase();
  const reports = input.reportsThisWeek ?? 0;
  const hours = (input.hoursLoggedMinutes7d ?? 0) / 60;
  const open = input.openCount ?? 0;

  if (stage === "engaged" && (reports >= 2 || hours >= 2 || open >= 3)) {
    return "exceptional";
  }
  if (stage === "engaged" || (stage === "reporting" && reports >= 1)) {
    return "strong";
  }
  if (stage === "reporting" || stage === "prompted" || hours >= 1) {
    return "developing";
  }
  return "needs_focus";
}

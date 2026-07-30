/**
 * Esi Performance operating system: laws, packets, calibration, reward ladder.
 * Rubrics and copy are Esi-owned. Ladder version lives in git + entitlements.
 * User-facing copy uses no em dashes.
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

/** Which Esi practice backs this law (shown in Admin; never external brands). */
export type PerformanceLaw = {
  id: string;
  title: string;
  /** Short tag for the workflow that enforces it. */
  practice: string;
  body: string;
};

export type SubjectFramework = {
  kind: PerformanceSubjectKind;
  label: string;
  blurb: string;
  laws: PerformanceLaw[];
  checklist: ChecklistItemDef[];
  submissionPrompts: { id: string; label: string; hint: string; required?: boolean }[];
};

/** Published reward ladder for testers. Bump this when rules change. */
export const TESTER_DISCOUNT_LADDER_VERSION = "2026-07-v1";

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
    rule: "High-signal bugs/UX, sustained hours, community help. Written confirmation before GA.",
  },
];

/**
 * Esi Laws: company-wide doctrine (necessary only).
 * Enforced via packets, second-reader calibration, and the published ladder.
 */
export const PERFORMANCE_LAWS_GLOBAL: PerformanceLaw[] = [
  {
    id: "great-product",
    title: "We are here to build a great product",
    practice: "Product",
    body: "Everything else is secondary. Busywork, meeting theater, and ticket churn do not count as progress.",
  },
  {
    id: "simple-not-complex",
    title: "We prefer the simple, not the complex",
    practice: "Focus",
    body: "Few meaningful bets. Say no to good ideas so the important ones ship.",
  },
  {
    id: "own-the-core",
    title: "We own the core",
    practice: "Ownership",
    body: "One person is answerable for each bet. We do not orphan work or hide behind committees.",
  },
  {
    id: "stewards-and-rest",
    title: "We work as stewards",
    practice: "Vocation",
    body: "Finish what you own. Excellence is vocation, not status. Rest and honest capacity are part of the work. Hero hours are not a performance band.",
  },
  {
    id: "truth-in-writing",
    title: "We tell the truth in writing",
    practice: "Cycle packet",
    body: "Every cycle has a short packet: what shipped, what failed, what is next. Calibrate from text and artifacts, not vibes.",
  },
  {
    id: "impact-not-activity",
    title: "We judge impact, not activity",
    practice: "Hard artifacts",
    body: "Hard artifacts win: shipped code, reproducible bugs, signed agreements, closed raises. Status theater loses.",
  },
  {
    id: "neighbors-and-rewards",
    title: "We treat people as neighbors",
    practice: "Calibration + ladder",
    body: `Bands stay provisional until a second reader checks for inflation and unfairness. No hidden scores, no pile-ons. Rewards follow the published ladder (${TESTER_DISCOUNT_LADDER_VERSION}). No surprises.`,
  },
  {
    id: "admit-and-follow",
    title: "We admit when we are wrong and follow where fruit moves",
    practice: "Humility",
    body: "Kill stuck bets without drama. Double down where users, truth, and open doors show life. Courage to change is required.",
  },
];

export const ESI_LAW_IDS = PERFORMANCE_LAWS_GLOBAL.map((l) => l.id);

export const SUBJECT_FRAMEWORKS: Record<PerformanceSubjectKind, SubjectFramework> = {
  employee: {
    kind: "employee",
    label: "Employees & contractors",
    blurb:
      "Few owned objectives, written packet, ownership, capacity honesty, then second-reader calibration. Links to People directory.",
    laws: [
      {
        id: "emp-objectives",
        title: "Objectives are few and owned",
        practice: "Focus",
        body: "1-3 objectives per cycle. Key results must be measurable without a meeting.",
      },
      {
        id: "emp-scope",
        title: "Scope matches level",
        practice: "Role lens",
        body: "Judge relative to role: IC craft depth vs lead coordination. Do not punish ICs for missing org-wide KPIs they do not own.",
      },
      {
        id: "emp-neighbor",
        title: "Neighbor standard",
        practice: "People",
        body: "Treat peers as you would want to be reviewed. No pile-ons, no hidden scores.",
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
        id: "ownership_named",
        label: "Ownership named",
        detail: "You are the answerable owner for your bets this cycle.",
        required: true,
      },
      {
        id: "mid_check",
        label: "Mid-cycle check-in",
        detail: "At least one documented progress conversation.",
      },
      {
        id: "capacity_honest",
        label: "Capacity honesty noted",
        detail: "Load and limits named. Hero hours are not the goal.",
      },
      {
        id: "self_narrative",
        label: "Self narrative submitted",
        detail: "What shipped / blocked / next in the written packet.",
        required: true,
      },
      {
        id: "manager_narrative",
        label: "Manager narrative",
        detail: "Manager packet with evidence links.",
        required: true,
      },
      {
        id: "neighbor_note",
        label: "Neighbor feedback considered",
        detail: "Optional peer note reviewed when present.",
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
        hint: "Links to PRs, designs, launches. Outcomes, not activity lists.",
        required: true,
      },
      {
        id: "owned",
        label: "What I own",
        hint: "Bets where you are the answerable person.",
        required: true,
      },
      {
        id: "said_no",
        label: "What we said no to",
        hint: "Good ideas deferred so the important few ship.",
        required: true,
      },
      {
        id: "missed",
        label: "What missed",
        hint: "Honest misses. No blame theater.",
        required: true,
      },
      {
        id: "next",
        label: "Next cycle bet",
        hint: "One clear bet.",
        required: true,
      },
    ],
  },
  tester: {
    kind: "tester",
    label: "Testers",
    blurb:
      "Engagement + report quality + hours to provisional band, then calibration, then published discount entitlement.",
    laws: [
      {
        id: "tester-signal",
        title: "Signal beats presence",
        practice: "Reports",
        body: "A reproducible bug or crisp UX write-up beats silent Zoom attendance.",
      },
      {
        id: "tester-ladder",
        title: "Discount follows the ladder",
        practice: `Ladder ${TESTER_DISCOUNT_LADDER_VERSION}`,
        body: "Bands map to the published tester ladder. Entitlements are recorded; pricing offers apply only when we confirm them in writing.",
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
        hint: "Link to issue id. Hard artifact.",
        required: true,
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
    blurb:
      "Company objectives, runway glance, public ship log, focus list, servant leadership. Same packet discipline as everyone else.",
    laws: [
      {
        id: "fnd-runway",
        title: "Runway is a first-class result",
        practice: "Finance",
        body: "Burn and cash decisions show up in the same packet as product.",
      },
      {
        id: "fnd-ship",
        title: "Ship cadence is public to the team",
        practice: "Ship log",
        body: "What landed this cycle is listed. No private mythology.",
      },
      {
        id: "fnd-serve",
        title: "Unblock the team",
        practice: "Servant leadership",
        body: "Founders exist to clear paths for others, not to hoard credit.",
      },
    ],
    checklist: [
      {
        id: "company_objectives",
        label: "Company objectives current",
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
      {
        id: "capacity_honest",
        label: "Capacity honesty noted",
        detail: "Founder load and limits named.",
      },
    ],
    submissionPrompts: [
      {
        id: "north_star",
        label: "North-star metric move",
        hint: "What moved and why. Outcome, not activity.",
        required: true,
      },
      {
        id: "said_no",
        label: "What we said no to",
        hint: "Good ideas deferred so the few bets ship.",
        required: true,
      },
      {
        id: "unblocked",
        label: "Who I unblocked",
        hint: "People or decisions you cleared this cycle.",
        required: true,
      },
      {
        id: "doors",
        label: "Doors opened / closed",
        hint: "Where fruit moved, and what you killed.",
        required: true,
      },
      {
        id: "risk",
        label: "Top risk",
        hint: "One sentence.",
        required: true,
      },
    ],
  },
  advisor: {
    kind: "advisor",
    label: "Advisors",
    blurb: "Advice to action, intros, hours, COI, honest counsel. Relationship lives on People (advisor).",
    laws: [
      {
        id: "adv-action",
        title: "Advice must convert",
        practice: "Outcomes",
        body: "Score advisors on decisions unblocked and intros closed, not calendar density.",
      },
      {
        id: "adv-truth",
        title: "Speak hard truth kindly",
        practice: "Neighbor",
        body: "Counsel that protects the company beats flattery.",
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
        hint: "Decision or intro. Hard outcome.",
        required: true,
      },
      {
        id: "hard_truth",
        label: "Hard truth you spoke",
        hint: "Counsel that mattered, even if uncomfortable.",
        required: true,
      },
    ],
  },
  vc_lens: {
    kind: "vc_lens",
    label: "VC lens",
    blurb: "Diligence checklist mapped to Finance, Growth, Testers, Legal evidence. Stewardship of capital included.",
    laws: [
      {
        id: "vc-retention",
        title: "Retention over vanity growth",
        practice: "Evidence",
        body: "Show who stays and why (tester engaged band, paid beta MRR quality).",
      },
      {
        id: "vc-team",
        title: "Team can execute",
        practice: "Calibration",
        body: "Founder packet + employee calibration prove the org can ship under constraint.",
      },
      {
        id: "vc-steward",
        title: "Steward the ask",
        practice: "Capital",
        body: "Use of funds and honest misses belong in the same packet.",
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
        detail: "Even rough: burn vs contribution.",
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
        required: true,
      },
      {
        id: "honest_miss",
        label: "Honest miss this cycle",
        hint: "What did not work, and what changed.",
        required: true,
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

export type PacketValidationIssue = { code: string; message: string };

/** Enforce written evidence + calibration before a band sticks or rewards record. */
export function validateReviewPacket(input: {
  kind: PerformanceSubjectKind;
  submission?: Record<string, string> | null;
  checklist?: Record<string, boolean> | null;
  calibrated?: boolean;
  calibratedBy?: string | null;
  actorEmail?: string | null;
  recordTesterDiscount?: boolean;
}): PacketValidationIssue[] {
  const fw = SUBJECT_FRAMEWORKS[input.kind];
  const issues: PacketValidationIssue[] = [];
  const submission = input.submission ?? {};
  const checklist = input.checklist ?? {};
  const locking = Boolean(input.calibrated) || Boolean(input.recordTesterDiscount);

  if (!locking) return issues;

  for (const prompt of fw.submissionPrompts) {
    if (!prompt.required) continue;
    if (!(submission[prompt.id] ?? "").trim()) {
      issues.push({
        code: "missing_written_evidence",
        message: `Written packet incomplete: "${prompt.label}" is required before calibration.`,
      });
    }
  }

  for (const item of fw.checklist) {
    if (!item.required || item.id === "calibrated") continue;
    if (!checklist[item.id]) {
      issues.push({
        code: "checklist_incomplete",
        message: `Checklist incomplete: "${item.label}" is required before calibration.`,
      });
    }
  }

  if (input.calibrated) {
    const by = (input.calibratedBy ?? "").trim().toLowerCase();
    if (!by || !by.includes("@")) {
      issues.push({
        code: "calibrator_required",
        message: "Second reader email is required before a band sticks.",
      });
    } else if (
      input.actorEmail &&
      by === input.actorEmail.trim().toLowerCase()
    ) {
      issues.push({
        code: "calibrator_must_differ",
        message: "Second reader must be a different admin than the packet author.",
      });
    }
  }

  if (input.recordTesterDiscount && !input.calibrated) {
    issues.push({
      code: "discount_needs_calibration",
      message: "Discount entitlements only record after second-reader calibration.",
    });
  }

  return issues;
}

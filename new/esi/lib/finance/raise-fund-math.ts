/**
 * Raise fund math — numbers funds actually run in IC memos.
 * Sources cited in docs/FUNDRAISE_SEATTLE_FACT_MATH.md (as_of 2026-08).
 * This module is calculation + structured facts. It does not invent traction.
 */

const usd = (dollars: number) => Math.round(dollars * 100);

export type MarketComp = {
  id: string;
  name: string;
  metric: string;
  value_usd: number;
  as_of: string;
  source: string;
  why_it_matters: string;
};

export type SeattleFirm = {
  id: string;
  name: string;
  hq: string;
  fund_facts: string;
  typical_check_low_usd: number;
  typical_check_high_usd: number;
  can_lead_1b: boolean;
  what_they_underwrite: string[];
  esi_argument: string;
  role_in_1b_process: "pass_or_seed_only" | "co_invest" | "warm_network" | "strategic";
};

export type ImpliedArrRow = {
  multiple_ev_sales: number;
  arr_needed_for_10b_usd: number;
  note: string;
};

/** Primary ambition ask. */
export const ASK_USD = 1_000_000_000;
export const POST_MONEY_USD = 10_000_000_000;
export const EQUITY_PCT = (ASK_USD / POST_MONEY_USD) * 100; // 10

/** Working fallback from seed-prep. */
export const FALLBACK_ASK_USD = 2_000_000;
export const FALLBACK_POST_USD = 20_000_000;

/** July beta unit economics (planning targets, not claimed live ARR). */
export const BETA_PRICE_USD = 20;
export const BETA_LEAD_SHARE_USD = 2.5;
export const BETA_GOAL_SEATS = 1_000;
export const BETA_GOAL_MRR_USD = BETA_PRICE_USD * BETA_GOAL_SEATS; // 20_000
export const BETA_GOAL_ARR_USD = BETA_GOAL_MRR_USD * 12; // 240_000
export const BETA_COMPANY_KEEP_MRR_USD =
  BETA_GOAL_MRR_USD - BETA_LEAD_SHARE_USD * BETA_GOAL_SEATS; // 17_500

export const MARKET_COMPS: MarketComp[] = [
  {
    id: "adobe",
    name: "Adobe (ADBE)",
    metric: "Market cap",
    value_usd: 98_540_000_000,
    as_of: "2026-07/08",
    source: "companiesmarketcap.com / marketcaplens (~$98.5B–$99.5B)",
    why_it_matters:
      "10× on a $1B check at constant 10% needs ~$100B company. Adobe is the live public landing zone for that math.",
  },
  {
    id: "autodesk",
    name: "Autodesk (ADSK)",
    metric: "Market cap",
    value_usd: 44_280_000_000,
    as_of: "2026-07",
    source: "companiesmarketcap.com (~$44.3B)",
    why_it_matters:
      "Professional design / AEC workflow ceiling. 5× path (~$50B) sits near Autodesk-class, not fantasy.",
  },
  {
    id: "figma-deal",
    name: "Figma ← Adobe deal (terminated)",
    metric: "Agreed deal value",
    value_usd: 20_000_000_000,
    as_of: "2022 announce · terminated 2023",
    source: "Reuters / deal filings · $1B reverse termination fee paid",
    why_it_matters:
      "Design collaboration cleared a $20B strategic price once. Regulators blocked the deal; the willingness-to-pay fact remains.",
  },
  {
    id: "figma-public",
    name: "Figma (FIG) public",
    metric: "Market cap (approx)",
    value_usd: 11_590_000_000,
    as_of: "2026-07-23",
    source: "Gate research recap of FIG ~$21 · ~$11.59B mkt cap",
    why_it_matters:
      "Public design platform marked ~$11.6B with ~$1.425B FY26 revenue guidance midpoint → ~7–8× EV/sales class.",
  },
  {
    id: "figma-rev",
    name: "Figma revenue guidance",
    metric: "FY26 revenue guidance midpoint",
    value_usd: 1_425_000_000,
    as_of: "2026-07 (Q1 print recap)",
    source: "Figma guidance $1.422–$1.428B · NDR 139% cited in same recap",
    why_it_matters:
      "Funds price platforms on revenue × multiple. Figma is the cleanest design-SaaS public tape.",
  },
  {
    id: "aec-mordor",
    name: "AEC software market (Mordor)",
    metric: "Market size 2026",
    value_usd: 12_040_000_000,
    as_of: "2026 estimate",
    source: "Mordor Intelligence AEC software report (~$12.04B · 8.35% CAGR to 2031)",
    why_it_matters:
      "Narrow AEC software TAM. Esi is not 'own all AEC software'; Esi is memory/workflow adjacent to CAD/BIM spend.",
  },
  {
    id: "bim-cambashi",
    name: "BIM software (Cambashi)",
    metric: "Market size 2024",
    value_usd: 23_500_000_000,
    as_of: "2024",
    source: "Cambashi BIM/AECO 2026 overview ($23.5B · path to $38B+ in ~5 years)",
    why_it_matters:
      "Broader BIM/data-management spend. Data management is the fast segment — aligns with design memory, not just drafting.",
  },
  {
    id: "msft-ai",
    name: "Microsoft AI business",
    metric: "Annual revenue run rate",
    value_usd: 37_000_000_000,
    as_of: "FY26 Q3 (ended 2026-03-31)",
    source: "Microsoft earnings · AI run rate $37B · +123% YoY",
    why_it_matters:
      "Seattle gravity. Applied AI that attaches to real workflows (and Azure consumption) is what local capital and strategics underwrite.",
  },
];

export const SEATTLE_FIRMS: SeattleFirm[] = [
  {
    id: "madrona",
    name: "Madrona Venture Group",
    hq: "Seattle",
    fund_facts:
      "Jan 2025: Fund X $489.6M + Acceleration IV $269.4M = $770M combined (GeekWire / SEC). ~30 Fund X companies · ~12 Accel. Typical early checks ~$0.5M–$15M; Accel ~$15M–$50M.",
    typical_check_low_usd: 500_000,
    typical_check_high_usd: 50_000_000,
    can_lead_1b: false,
    what_they_underwrite: [
      "Applied AI",
      "PNW + technical founders",
      "Enterprise / platform path",
      "Amazon + Microsoft door-opening",
    ],
    esi_argument:
      "Madrona’s newest capital is explicitly for applied AI. Esi is design memory inside CAD hosts: past/present habit first, future AI on chronicle. That is applied AI on professional workflow, not a chat toy. Max realistic Madrona role at $10B post: Accel-sized co-invest (~$15M–$50M = 0.15%–0.5% of company), plus network into Microsoft/Amazon.",
    role_in_1b_process: "co_invest",
  },
  {
    id: "founders-coop",
    name: "Founders' Co-op",
    hq: "Seattle",
    fund_facts:
      "Fund VI $50M closed Nov 2025 (GeekWire). ~30 companies. Average first check $1M–$1.5M. Targets ~10% ownership at first check.",
    typical_check_low_usd: 250_000,
    typical_check_high_usd: 2_000_000,
    can_lead_1b: false,
    what_they_underwrite: [
      "Ambitious technical PNW founders",
      "~10% ownership at first check",
      "First institutional money",
    ],
    esi_argument:
      "They want ~10% for ~$1M–$1.5M ⇒ implied post ~$10M–$15M. That matches a pre-seed/seed ownership math, not a $10B post. Use them for the working $2M/$20M path or a small sleeve — not as $1B lead.",
    role_in_1b_process: "pass_or_seed_only",
  },
  {
    id: "flying-fish",
    name: "Flying Fish Partners",
    hq: "Seattle",
    fund_facts:
      "AI/ML thesis firm. Fund II $70M (2022); Fund III filed; Opportunity Fund ~$25M follow-on. Typical checks $250K–$2M.",
    typical_check_low_usd: 250_000,
    typical_check_high_usd: 2_000_000,
    can_lead_1b: false,
    what_they_underwrite: [
      "AI disrupts every industry",
      "Pre-seed / seed AI applications",
      "Technical teams",
    ],
    esi_argument:
      "Pitch the future lane only after past/present proof: ORWD-style learning on vault chronicle is vertical AI on design data. Check size caps them at seed co-invest.",
    role_in_1b_process: "pass_or_seed_only",
  },
  {
    id: "ignition",
    name: "Ignition Partners",
    hq: "Bellevue / SF footprint",
    fund_facts:
      "Early-stage enterprise software (Splunk, DocuSign history). Operator-first. Average disclosed round size historically ~$25M class (varies by deal).",
    typical_check_low_usd: 2_000_000,
    typical_check_high_usd: 25_000_000,
    can_lead_1b: false,
    what_they_underwrite: [
      "Enterprise software",
      "Category-defining B2B",
      "ML vertical transformation",
    ],
    esi_argument:
      "Frame firm ACV + system of record for design intent (liability, restore, audit). Enterprise software story, not consumer creative. Still not a $1B lead.",
    role_in_1b_process: "co_invest",
  },
  {
    id: "alliance-angels",
    name: "Alliance of Angels",
    hq: "Seattle",
    fund_facts:
      "180+ angels. Largest PNW angel group. Typical rounds $1M–$5M class; annual deploy cited in $4M–$10M+ range across sources.",
    typical_check_low_usd: 25_000,
    typical_check_high_usd: 500_000,
    can_lead_1b: false,
    what_they_underwrite: [
      "Local high-growth tech",
      "Syndicate access",
      "Early proof capital",
    ],
    esi_argument:
      "Use for warm density and small checks on the working seed — not the $1B round.",
    role_in_1b_process: "warm_network",
  },
  {
    id: "microsoft",
    name: "Microsoft (strategic / M12 path)",
    hq: "Redmond",
    fund_facts:
      "AI business $37B annual run rate (+123% YoY, FY26 Q3). Azure past $100B annual revenue (FY26). Copilot seats scaled into tens of millions paid.",
    typical_check_low_usd: 0,
    typical_check_high_usd: 0,
    can_lead_1b: false,
    what_they_underwrite: [
      "Azure consumption",
      "Copilot / agentic workflows on real work data",
      "Industry clouds (including engineering/AEC integrations with Autodesk already in market)",
    ],
    esi_argument:
      "Design vault + chronicle is work data AI can read. Microsoft already ships Autodesk+Copilot style integrations for engineering data (e.g. MAIRE / Forma / Revit / Teams). Esi’s argument: own the memory layer those agents need. Strategic check or cloud partnership is the Seattle lever — not Madrona writing $1B.",
    role_in_1b_process: "strategic",
  },
];

/** EV/Sales → ARR needed for a $10B company (simple; ignores net cash). */
export function impliedArrForPost(
  postMoneyUsd: number,
  evSalesMultiple: number
): number {
  return postMoneyUsd / evSalesMultiple;
}

export const IMPLIED_ARR_FOR_10B: ImpliedArrRow[] = [
  {
    multiple_ev_sales: 7,
    arr_needed_for_10b_usd: impliedArrForPost(POST_MONEY_USD, 7),
    note: "Near Figma public ~7–8× on FY26 guide (compressed SaaS tape).",
  },
  {
    multiple_ev_sales: 10,
    arr_needed_for_10b_usd: impliedArrForPost(POST_MONEY_USD, 10),
    note: "Clean round number funds use for mature growth software.",
  },
  {
    multiple_ev_sales: 20,
    arr_needed_for_10b_usd: impliedArrForPost(POST_MONEY_USD, 20),
    note: "Strong growth software. Still needs $500M ARR.",
  },
  {
    multiple_ev_sales: 40,
    arr_needed_for_10b_usd: impliedArrForPost(POST_MONEY_USD, 40),
    note: "Hypergrowth private multiple. Needs $250M ARR. Still far above beta goal.",
  },
  {
    multiple_ev_sales: 100,
    arr_needed_for_10b_usd: impliedArrForPost(POST_MONEY_USD, 100),
    note: "Narrative / scarcity multiple. Needs $100M ARR. Only honest if growth + retention are extreme.",
  },
];

export function seatsForArr(arrUsd: number, arpuMonthlyUsd: number): number {
  return Math.ceil(arrUsd / (arpuMonthlyUsd * 12));
}

export function ownershipPct(checkUsd: number, postMoneyUsd: number): number {
  return (checkUsd / postMoneyUsd) * 100;
}

export function returnAtExit(
  checkUsd: number,
  ownershipFraction: number,
  exitUsd: number
): { investor_proceeds_usd: number; multiple: number } {
  const proceeds = exitUsd * ownershipFraction;
  return { investor_proceeds_usd: proceeds, multiple: proceeds / checkUsd };
}

/** Madrona Accel max check vs $10B post → ownership. */
export function seattleCoInvestOwnershipTable(postMoneyUsd: number = POST_MONEY_USD) {
  const checks = [2_000_000, 10_000_000, 25_000_000, 50_000_000, 200_000_000, 1_000_000_000];
  return checks.map((check) => ({
    check_usd: check,
    ownership_pct: ownershipPct(check, postMoneyUsd),
    note:
      check >= ASK_USD
        ? "Full ask — requires mega-fund / consortium / sovereign, not Seattle flagship alone"
        : check >= 50_000_000
          ? "Top of Madrona Accel historical band"
          : check >= 15_000_000
            ? "Madrona Accel / Ignition-class possible"
            : "Seed / early co-invest only",
  }));
}

export function gapBetaArrToImplied(targetArrUsd: number): {
  beta_goal_arr_usd: number;
  target_arr_usd: number;
  gap_multiple: number;
  seats_at_20: number;
} {
  return {
    beta_goal_arr_usd: BETA_GOAL_ARR_USD,
    target_arr_usd: targetArrUsd,
    gap_multiple: targetArrUsd / BETA_GOAL_ARR_USD,
    seats_at_20: seatsForArr(targetArrUsd, BETA_PRICE_USD),
  };
}

export function getRaiseFundMathPack() {
  return {
    version: "2026-08-seattle-v1",
    as_of: "2026-08",
    ask_usd: ASK_USD,
    post_money_usd: POST_MONEY_USD,
    equity_pct: EQUITY_PCT,
    fallback_ask_usd: FALLBACK_ASK_USD,
    fallback_post_usd: FALLBACK_POST_USD,
    beta: {
      price_usd: BETA_PRICE_USD,
      goal_seats: BETA_GOAL_SEATS,
      goal_mrr_usd: BETA_GOAL_MRR_USD,
      goal_arr_usd: BETA_GOAL_ARR_USD,
      company_keep_mrr_usd: BETA_COMPANY_KEEP_MRR_USD,
    },
    market_comps: MARKET_COMPS,
    seattle_firms: SEATTLE_FIRMS,
    implied_arr_for_10b: IMPLIED_ARR_FOR_10B,
    coinvest_ownership: seattleCoInvestOwnershipTable(),
    gaps: {
      at_7x: gapBetaArrToImplied(impliedArrForPost(POST_MONEY_USD, 7)),
      at_20x: gapBetaArrToImplied(impliedArrForPost(POST_MONEY_USD, 20)),
      at_40x: gapBetaArrToImplied(impliedArrForPost(POST_MONEY_USD, 40)),
      at_100x: gapBetaArrToImplied(impliedArrForPost(POST_MONEY_USD, 100)),
    },
    return_paths: [
      {
        multiple: 5,
        exit_usd: POST_MONEY_USD * 5,
        proceeds_on_1b: ASK_USD * 5,
        comp: "Autodesk-class (~$44B today) is the neighborhood, not a guarantee",
      },
      {
        multiple: 10,
        exit_usd: POST_MONEY_USD * 10,
        proceeds_on_1b: ASK_USD * 10,
        comp: "Adobe-class (~$99B today) is the 10× landing zone",
      },
    ],
    hard_facts: [
      "Madrona’s entire new Fund X ($489.6M) is less than the $1B ask. Seattle flagship VC cannot lead this round alone.",
      "Founders' Co-op Fund VI is $50M total. Their ownership math (~10% for $1M–$1.5M) implies ~$10M–$15M post, not $10B.",
      "At Figma-like ~7× sales, a $10B company needs ~$1.43B ARR. Beta goal is $0.24M ARR (1,000 × $20 × 12).",
      "At 40× sales, $10B still needs $250M ARR ≈ 1.04M seats at $20/mo.",
      "Adobe paid $1B just as a breakup fee on Figma. That is a fact about strategic willingness in design software — not Esi traction.",
    ],
  };
}

export function formatUsdCompact(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

export function centsFromUsd(dollars: number): number {
  return usd(dollars);
}

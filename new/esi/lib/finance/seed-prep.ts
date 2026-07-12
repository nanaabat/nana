/**
 * Seed-round prep model for Esi (Aba).
 *
 * Grounded in docs/JULY_BETA_GROWTH_PROGRAM.md unit economics:
 * - Paid beta $20/mo · Head Lead cut $2.50/seat (12.5%)
 * - Goal: 1,000 paid → $20k MRR · $2.5k lead share · ~$17.5k company keep before Stripe
 *
 * Seed instrument default: YC-style post-money SAFE
 *   $2.0M ask on $20M post-money ≈ 10% equity given up.
 *
 * Amounts are planning defaults — replace with real invoices/receipts in /q8n4x2.
 * Lead payouts post automatically to payroll when marked paid in /admin Lead pay.
 * Beta Stripe invoice.paid posts automatically to company revenue.
 */

export type UseOfFundsLine = {
  id: string;
  label: string;
  pct: number;
  amount_cents: number;
  detail: string;
};

export type SeedProofPoint = {
  id: string;
  label: string;
  target: string;
  why: string;
};

export type SafeInstrument =
  | "yc_post_money_safe"
  | "yc_pre_money_safe"
  | "priced_equity"
  | "convertible_note"
  | "grant"
  | "other";

export type SafeStatus =
  | "not_started"
  | "drafting"
  | "applied"
  | "interview"
  | "offered"
  | "signed"
  | "funded"
  | "passed";

export const SAFE_STATUSES: SafeStatus[] = [
  "not_started",
  "drafting",
  "applied",
  "interview",
  "offered",
  "signed",
  "funded",
  "passed",
];

export const SAFE_INSTRUMENTS: SafeInstrument[] = [
  "yc_post_money_safe",
  "yc_pre_money_safe",
  "priced_equity",
  "convertible_note",
  "grant",
  "other",
];

const usd = (dollars: number) => Math.round(dollars * 100);

/** $2M / $20M post-money SAFE ≈ 10%. */
export const SEED_POST_MONEY_VALUATION_CENTS = usd(20_000_000);
export const SEED_EQUITY_PCT = 10;
export const SEED_INSTRUMENT: SafeInstrument = "yc_post_money_safe";
export const DEFAULT_SAFE_STATUS: SafeStatus = "drafting";

export type YcSafeApplication = {
  instrument: SafeInstrument;
  post_money_valuation_cents: number;
  ask_cents: number;
  equity_pct: number;
  status: SafeStatus;
  application_url: string | null;
  notes: string;
};

export type SeedPrepPlan = {
  version: string;
  as_of: string;
  thesis: string;
  seed_ask_cents: number;
  seed_ask_label: string;
  seed_post_money_valuation_cents: number;
  seed_equity_pct: number;
  seed_instrument: SafeInstrument;
  yc_safe: YcSafeApplication;
  runway_months: number;
  target_monthly_burn_cents: number;
  current_monthly_burn_cents: number;
  beta_goal_mrr_cents: number;
  beta_goal_net_cents: number;
  lead_share_at_goal_cents: number;
  bridge_ask_cents: number;
  use_of_funds: UseOfFundsLine[];
  proof_points: SeedProofPoint[];
  narrative: string[];
};

export function equityPctFromAskAndValuation(
  askCents: number,
  postMoneyValuationCents: number
): number {
  if (!postMoneyValuationCents || postMoneyValuationCents <= 0) return 0;
  return Math.round((askCents / postMoneyValuationCents) * 1000) / 10;
}

/** Planning defaults grounded in Jul 2026 Venmo receipts (paste receipt URL on each paid row). */
export const SEED_PREP_EXPENSES = [
  {
    vendor: "GoDaddy",
    category: "domain" as const,
    description: "tryesi.com / domain via PayPal · GoDaddy",
    amount_cents: usd(38.8),
    billing_cycle: "yearly" as const,
    status: "paid" as const,
    notes:
      "Venmo: PAYPAL *GODADDY.COM −$38.80 (Jul 2026). Paste receipt URL on this row.",
  },
  {
    vendor: "Supabase",
    category: "database" as const,
    description: "Pro org — Auth, Postgres, storage",
    amount_cents: usd(25),
    billing_cycle: "monthly" as const,
    status: "paid" as const,
    notes: "Venmo: SUPABASE −$25.00 (Jul 2026). Paste receipt URL on this row.",
  },
  {
    vendor: "Vercel",
    category: "hosting" as const,
    description: "Pro hosting + previews (tryesi.com / admin-preview)",
    amount_cents: usd(21.75),
    billing_cycle: "monthly" as const,
    status: "paid" as const,
    notes:
      "Venmo: VERCEL INC. −$21.25 + −$0.50 (Jul 2026). Paste receipt URL on this row.",
  },
  {
    vendor: "Cursor",
    category: "ai" as const,
    description: "Cursor AI-powered IDE subscription",
    amount_cents: usd(63.75),
    billing_cycle: "monthly" as const,
    status: "paid" as const,
    notes:
      "Venmo: CURSOR, AI POWERED IDE −$63.75 (Jun 2026). Paste receipt URL on this row.",
  },
  {
    vendor: "Adobe",
    category: "tools" as const,
    description: "Creative Cloud / design tools",
    amount_cents: usd(21.24),
    billing_cycle: "monthly" as const,
    status: "paid" as const,
    notes: "Venmo: Adobe −$21.24 (Jul 2026). Paste receipt URL on this row.",
  },
  {
    vendor: "Higgsfield",
    category: "ai" as const,
    description: "Higgsfield Inc. AI / creative tooling",
    amount_cents: usd(19),
    billing_cycle: "monthly" as const,
    status: "paid" as const,
    notes: "Venmo: HIGGSFIELD INC. −$19.00 (Jul 2026). Paste receipt URL on this row.",
  },
  {
    vendor: "GitHub Actions",
    category: "tools" as const,
    description: "Actions usage budget / spending limit",
    amount_cents: usd(20),
    billing_cycle: "monthly" as const,
    status: "due" as const,
    notes:
      "GitHub Actions budget $20/mo. Paste receipt/invoice URL when billed; adjust if usage exceeds the cap.",
  },
  {
    vendor: "Cloud authentication",
    category: "tools" as const,
    description: "Cloud auth service / identity",
    amount_cents: usd(10),
    billing_cycle: "monthly" as const,
    status: "due" as const,
    notes:
      "Cloud authentication $10/mo. Paste receipt URL when billed; rename vendor if the provider label differs (Clerk, Cloudflare Access, etc.).",
  },
  {
    vendor: "Stripe",
    category: "payments" as const,
    description: "Processing fees on paid beta (~2.9% + $0.30)",
    amount_cents: usd(120),
    billing_cycle: "usage" as const,
    status: "due" as const,
    notes:
      "Estimate until beta volume lands. Gross beta cash → Revenue tab via Stripe webhooks. Fees may appear as Stripe/bank lines — paste receipts when charged.",
  },
  {
    vendor: "Resend",
    category: "email" as const,
    description: "Transactional Pro · 50k emails / mo",
    amount_cents: usd(20),
    billing_cycle: "monthly" as const,
    status: "due" as const,
    notes:
      "Resend billing: Transactional Pro $20.00/mo (50k emails). Cancels Aug 12, 2026. Paste receipt URL when charged; after cancel mark canceled.",
  },
  {
    vendor: "Google Workspace",
    category: "tools" as const,
    description: "Company email + shared July Beta calendar",
    amount_cents: usd(14),
    billing_cycle: "monthly" as const,
    status: "planned" as const,
    notes: "Single Business Starter seat default. Paste receipt when charged.",
  },
  {
    vendor: "Code signing (OV)",
    category: "legal" as const,
    description: "Windows publisher / SmartScreen path (KNOWN_PUBLISHER)",
    amount_cents: usd(300),
    billing_cycle: "yearly" as const,
    status: "planned" as const,
    notes: "Docs estimate OV ~$200–400/yr. EV is higher if needed later.",
  },
  {
    vendor: "Legal / contractor pack",
    category: "legal" as const,
    description: "Head Lead contractor agreements, beta terms, IP assignment",
    amount_cents: usd(2500),
    billing_cycle: "one_time" as const,
    status: "planned" as const,
    notes: "One-time counsel / template pack before scaling leads.",
  },
  {
    vendor: "Head Beta Lead shares",
    category: "payroll" as const,
    description: "Lead cut $2.50 × active recruits (12.5% of $20) — ramp estimate",
    amount_cents: usd(1250),
    billing_cycle: "monthly" as const,
    status: "planned" as const,
    notes:
      "Mid-ramp planning (~500 active attributed seats). At full 1,000 paid = $2,500/mo funded from beta MRR. Mark paid in Lead pay — receipt reminder prompts for Venmo/ACH proof.",
  },
] as const;

/**
 * Raise ladder toward seed.
 * Seed ask sized for ~18 months at ~$9–11k/mo post-hire burn with buffer for first hires + GTM.
 */
export const SEED_PREP_MILESTONES = [
  {
    title: "Bootstrap runway (now)",
    round_type: "bootstrap" as const,
    target_amount_cents: usd(15_000),
    raised_amount_cents: 0,
    status: "active" as const,
    sort_order: 10,
    criteria:
      "Cover current infra (domain, Supabase, Vercel, AI) + legal pack for ~6–12 months while July beta proves demand. Track burn in Finance weekly.",
    notes: "Self-funded / founder capital. Not a priced round.",
  },
  {
    title: "Friends & family bridge",
    round_type: "friends_family" as const,
    target_amount_cents: usd(150_000),
    raised_amount_cents: 0,
    status: "planned" as const,
    sort_order: 20,
    criteria:
      "Extend runway through beta campaign + first enterprise pilots without pausing product. Use if seed timing slips past proof points.",
    notes: "Optional bridge. Prefer converting strong angels into the seed.",
    valuation_cents: usd(8_000_000),
    equity_pct: equityPctFromAskAndValuation(usd(150_000), usd(8_000_000)),
    instrument: "yc_post_money_safe" as const,
    safe_status: "not_started" as const,
    safe_doc_url: null as string | null,
  },
  {
    title: "Seed round",
    round_type: "seed" as const,
    target_amount_cents: usd(2_000_000),
    raised_amount_cents: 0,
    status: "planned" as const,
    sort_order: 30,
    criteria:
      "Open after July proof: paid demand (path to / retention on 1,000 seats), waitlist momentum, 5–15 enterprise pilots signed or in paperwork, clear unit economics ($20 ARPU, 12.5% lead share). Track YC SAFE application status on this milestone.",
    notes: `$2.0M on $${(SEED_POST_MONEY_VALUATION_CENTS / 100).toLocaleString()} post-money SAFE ≈ ${SEED_EQUITY_PCT}% equity · ~18 months runway · see use-of-funds.`,
    valuation_cents: SEED_POST_MONEY_VALUATION_CENTS,
    equity_pct: SEED_EQUITY_PCT,
    instrument: SEED_INSTRUMENT,
    safe_status: DEFAULT_SAFE_STATUS,
    safe_doc_url: null as string | null,
  },
] as const;

function buildUseOfFunds(askCents: number): UseOfFundsLine[] {
  const lines: Omit<UseOfFundsLine, "amount_cents">[] = [
    {
      id: "product",
      label: "Product & engineering",
      pct: 45,
      detail: "Founder + first eng contractors/hires, OOO/desktop hardening, preview pipeline, reliability.",
    },
    {
      id: "gtm",
      label: "GTM & enterprise",
      pct: 20,
      detail: "Head Lead program beyond MRR-funded share, enterprise pilots, content, waitlist growth.",
    },
    {
      id: "infra",
      label: "Infra, AI & tooling",
      pct: 10,
      detail: "Supabase/Vercel scale, AI spend, email, signing, observability as seats grow.",
    },
    {
      id: "legal",
      label: "Legal, compliance & ops",
      pct: 5,
      detail: "Entity, contractor/IP, privacy, publisher certs, insurance.",
    },
    {
      id: "runway",
      label: "Founder runway & buffer",
      pct: 20,
      detail: "Living costs + contingency so the company does not raise again mid-build.",
    },
  ];
  return lines.map((line) => ({
    ...line,
    amount_cents: Math.round((askCents * line.pct) / 100),
  }));
}

export function getSeedPrepPlan(): SeedPrepPlan {
  const seedAsk = usd(2_000_000);
  const runwayMonths = 18;
  const equityPct = equityPctFromAskAndValuation(seedAsk, SEED_POST_MONEY_VALUATION_CENTS);
  const currentBurn =
    usd(25) + // supabase (Venmo)
    usd(21.75) + // vercel $21.25+$0.50
    usd(63.75) + // cursor
    usd(21.24) + // adobe
    usd(19) + // higgsfield
    usd(20) + // github actions budget
    usd(120) + // stripe est
    usd(20) + // resend Transactional Pro (cancels Aug 12)
    usd(14) + // workspace planned
    Math.round(usd(38.8) / 12) + // godaddy yearly
    Math.round(usd(300) / 12) + // signing
    usd(1250); // lead share ramp ($2.50 × ~500)

  return {
    version: "2026-07-seed-v2-safe",
    as_of: "2026-07",
    thesis:
      "Raise a $2.0M seed on a YC-style $20M post-money SAFE (~10% equity) after July beta proves paid demand, viral waitlist, and enterprise willingness to pay — then fund 18 months to harden product and graduate pricing.",
    seed_ask_cents: seedAsk,
    seed_ask_label: "$2.0M seed · ~10% on $20M post",
    seed_post_money_valuation_cents: SEED_POST_MONEY_VALUATION_CENTS,
    seed_equity_pct: equityPct,
    seed_instrument: SEED_INSTRUMENT,
    yc_safe: {
      instrument: SEED_INSTRUMENT,
      post_money_valuation_cents: SEED_POST_MONEY_VALUATION_CENTS,
      ask_cents: seedAsk,
      equity_pct: equityPct,
      status: DEFAULT_SAFE_STATUS,
      application_url: null,
      notes:
        "Draft YC post-money SAFE application in parallel with July proof. Update safe_status on the Seed milestone as you apply → interview → offer → sign → fund.",
    },
    runway_months: runwayMonths,
    target_monthly_burn_cents: Math.round(seedAsk / runwayMonths),
    current_monthly_burn_cents: currentBurn,
    beta_goal_mrr_cents: usd(20_000),
    beta_goal_net_cents: usd(17_500),
    lead_share_at_goal_cents: usd(2_500),
    bridge_ask_cents: usd(150_000),
    use_of_funds: buildUseOfFunds(seedAsk),
    proof_points: [
      {
        id: "paid",
        label: "Paid beta demand",
        target: "Path to 1,000 × $20/mo with healthy retention",
        why: "Shows willingness to pay before a priced seed.",
      },
      {
        id: "waitlist",
        label: "Waitlist momentum",
        target: "Public counter + share loop toward 100k → 1M",
        why: "Social proof for press and enterprise decks.",
      },
      {
        id: "enterprise",
        label: "Enterprise pilots",
        target: "5–15 signed or in final paperwork",
        why: "Proves B2B upside beyond consumer beta.",
      },
      {
        id: "unit",
        label: "Unit economics",
        target: "$20 ARPU · 12.5% lead share ($2.50) · positive contribution after fees",
        why: "Investors need a repeatable acquisition engine, not ads-only growth.",
      },
      {
        id: "product",
        label: "Product proof",
        target: "OOO/desktop reliability + Chronicle retention in beta lounge feedback",
        why: "Seed buys scale; product must already work for design teams.",
      },
      {
        id: "safe",
        label: "YC SAFE readiness",
        target: "Application drafted; valuation/ask/% locked; counsel review of post-money SAFE",
        why: "Instrument clarity speeds closes once proof points land.",
      },
    ],
    narrative: [
      "Stack burn is grounded in Venmo receipts (GoDaddy, Supabase, Vercel, Cursor, Adobe, Higgsfield) plus a $20/mo GitHub Actions budget. Paste receipt URLs on each paid expense — most lines are card/Venmo payments, so the reminder matters.",
      "July beta is the proof campaign: scarce $20 seats, Head Leads paid from revenue ($2.50/seat), waitlist as marketing, enterprise as a parallel close track.",
      "When beta payments start, Stripe invoice.paid auto-posts to the Revenue tab. When you mark Head Leads paid, payroll OPEX posts at the same time — attach payment receipts on those rows.",
      "At goal: $20k MRR → $2.5k lead share → $17.5k company keep before Stripe. Lead pay posts to payroll OPEX when marked paid.",
      "Friends & family ($150k) is an optional bridge if seed timing slips — not a substitute for proof points.",
      `Seed ask: $2.0M on $${(SEED_POST_MONEY_VALUATION_CENTS / 100).toLocaleString()} post-money YC SAFE ≈ ${equityPct}% equity for ~18 months. Use of funds prioritizes product/engineering (45%), then GTM (20%), with runway buffer so you do not raise mid-build.`,
    ],
  };
}

export function formatUsdFromCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

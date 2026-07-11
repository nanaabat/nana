/**
 * Ambition raise scenarios — planning / deck exploration only.
 * Distinct from the working $2M · $20M post seed in seed-prep.ts.
 *
 * All asks are sized at ~10% equity on post-money (ask / post = 10%).
 */

import { formatUsdFromCents } from "@/lib/finance/seed-prep";

const usd = (dollars: number) => Math.round(dollars * 100);

export type AmbitionRound = "pre_seed" | "seed";

export type AmbitionScenario = {
  id: string;
  label: string;
  round: AmbitionRound;
  ask_cents: number;
  post_money_valuation_cents: number;
  equity_pct: number;
  tagline: string;
  case_for_valuation: string[];
  what_capital_buys: string[];
  proof_bar: string;
  comps_note: string;
};

export type AmbitionRaisePlan = {
  version: string;
  as_of: string;
  disclaimer: string;
  thesis: string;
  scenarios: AmbitionScenario[];
};

/** $10B ask / $100B post ≈ 10% — seed. */
export const AMBITION_SEED_10B: AmbitionScenario = {
  id: "seed-10b-100b",
  label: "Category-owner seed",
  round: "seed",
  ask_cents: usd(10_000_000_000),
  post_money_valuation_cents: usd(100_000_000_000),
  equity_pct: 10,
  tagline: "$10B for ~10% · $100B post-money",
  case_for_valuation: [
    "Price Esi as the system of record for design history — Chronicle + OOO + Morpho as the creative OS layer, not a single-point tool.",
    "If the July engine compounds (paid seats → Head Lead pods → waitlist toward 1M → enterprise as default for architecture/design firms), the outcome looks more like owning a category than selling a seat.",
    "A $100B post assumes global network effects: every studio’s past work lives in Esi, every new hire onboards into that memory, and switching costs rival the design file itself.",
    "Capital at this scale is for decade-long category ownership: worldwide GTM, strategic M&A, infra at planetary seat counts, and the balance sheet to outlast every point-tool competitor.",
  ],
  what_capital_buys: [
    "Global enterprise field + partner channel (not just Head Lead pods)",
    "Multi-year product surface: desktop, vault, Chronicle, Morpho, studio memory APIs",
    "M&A optionality for adjacent creative workflow wedges",
    "Runway measured in years of category defense, not 18 months to the next raise",
  ],
  proof_bar:
    "Requires extraordinary proof: durable paid retention, waitlist as a public marketing engine at 100k→1M milestones, and enterprise contracts that make Esi the default memory layer — not a beta experiment.",
  comps_note:
    "Frame against category creators and design-platform outcomes (Figma-scale exits, Adobe-class creative platforms) — not against a typical $20M post seed. This is a conviction bet that Esi becomes the OS, not a feature.",
};

/** $500M ask / $5B post ≈ 10% — seed. */
export const AMBITION_SEED_500M: AmbitionScenario = {
  id: "seed-500m-5b",
  label: "Unicorn-path seed",
  round: "seed",
  ask_cents: usd(500_000_000),
  post_money_valuation_cents: usd(5_000_000_000),
  equity_pct: 10,
  tagline: "$500M for ~10% · $5B post-money",
  case_for_valuation: [
    "A $5B post prices Esi as a top-decile design-tools outcome before a classic Series A — still early product, already priced for breakout.",
    "Thesis: July proves the wedge (1,000 × $20 paid, viral waitlist, 5–15 enterprise pilots), then $500M buys multi-year runway to own B2B design ops + consumer creative memory without giving up more than ~10%.",
    "Unit economics already sketched ($20 ARPU, 12.5% lead share) scale into a repeatable acquisition engine; valuation assumes that engine compounds into seven- and eight-figure ARR paths, not ads-only growth.",
    "Investors are buying the option that Esi is the next default creative collaboration + memory stack — with enough capital to hire, harden OOO/desktop, and close enterprise without raising again mid-build.",
  ],
  what_capital_buys: [
    "Full product + eng org past founder-mode",
    "Enterprise GTM (pilots → ACV) alongside Head Lead consumer/prosumer growth",
    "Infra and AI spend that matches seat growth instead of throttling it",
    "~3–5 years of aggressive build without a forced down-round raise",
  ],
  proof_bar:
    "Open only after paid demand, waitlist momentum, and enterprise willingness-to-pay are visible — same proof bar as the working $2M plan, but with a narrative that the upside is platform-scale.",
  comps_note:
    "Sits between a standard seed and a mega late-seed / early growth check. Use when the deck needs a “what if we raise to own the category early” slide without jumping to $100B.",
};

/** $1B ask / $10B post ≈ 10% — pre-seed. */
export const AMBITION_PRESEED_1B: AmbitionScenario = {
  id: "preseed-1b-10b",
  label: "Conviction pre-seed",
  round: "pre_seed",
  ask_cents: usd(1_000_000_000),
  post_money_valuation_cents: usd(10_000_000_000),
  equity_pct: 10,
  tagline: "$1B for ~10% · $10B post-money (pre-seed)",
  case_for_valuation: [
    "Pre-seed priced as if product–market fit is already inevitable — capital arrives before the July proof campaign fully lands.",
    "Wedge: design time-machine (Esi) + person-facing Morpho + Head Lead GTM is a once-in-a-decade distribution + product combo; $1B at 10% locks founder control while funding proof → scale in one shot.",
    "A $10B post at pre-seed is a narrative valuation: LPs underwrite the team, the category emptiness (no true system of record for design history), and the viral waitlist loop — not trailing ARR.",
    "Comparables live in mega early rounds for category creators and AI-native platforms where the check size is the strategy: remove financing risk so the company only executes.",
  ],
  what_capital_buys: [
    "Proof campaign + scale campaign without a bridge or seed re-trade",
    "Ability to hire senior product/eng before revenue forces the org chart",
    "Balance sheet to run enterprise sales cycles that outlast a normal pre-seed runway",
    "Optional secondary / founder stability so the company does not raise from weakness",
  ],
  proof_bar:
    "Highest narrative bar, lowest trailing-metric bar: investors must believe the category and the team before beta metrics fully clear. Still pair with a path to the July proof points so the story is not empty.",
  comps_note:
    "Use as a pre-seed ambition case in decks and internal planning — not as the default operating plan. The working ladder remains bootstrap → optional F&F → $2M · $20M seed.",
};

export function getAmbitionRaisePlan(): AmbitionRaisePlan {
  return {
    version: "2026-07-ambition-v1",
    as_of: "2026-07",
    disclaimer:
      "Ambition cases for decks and internal debate. They do not replace the working $2.0M · $20M post-money SAFE plan. Do not apply these as ledger milestone defaults unless you intentionally re-trade the raise.",
    thesis:
      "Three 10%-equity ambition paths: a $1B pre-seed on $10B post, a $500M seed on $5B post, and a $10B seed on $100B post — each with a case for why the valuation could be underwritten if Esi becomes the design-memory OS.",
    scenarios: [AMBITION_PRESEED_1B, AMBITION_SEED_500M, AMBITION_SEED_10B],
  };
}

export function formatAmbitionAsk(scenario: AmbitionScenario): string {
  return `${formatUsdFromCents(scenario.ask_cents)} for ~${scenario.equity_pct}% · ${formatUsdFromCents(scenario.post_money_valuation_cents)} post`;
}

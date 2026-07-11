/**
 * Ambition raise scenarios — planning / deck exploration only.
 * Distinct from the working $2M · $20M post seed in seed-prep.ts.
 *
 * All asks are sized at ~10% equity on post-money (ask / post = 10%).
 * Each scenario mirrors the working-plan shape: thesis, ladder, terms,
 * use of funds, proof, comps, and investor 5× / 10× return paths.
 */

import {
  formatUsdFromCents,
  type SeedProofPoint,
  type UseOfFundsLine,
} from "@/lib/finance/seed-prep";

const usd = (dollars: number) => Math.round(dollars * 100);

export type AmbitionRound = "pre_seed" | "seed";

export type AmbitionComp = {
  id: string;
  name: string;
  outcome: string;
  relevance: string;
};

export type AmbitionReturnPath = {
  multiple: 5 | 10;
  /** Company exit / mark needed for this multiple on the check (at constant 10% ownership). */
  exit_valuation_cents: number;
  /** Investor proceeds at that exit (≈ multiple × ask). */
  investor_proceeds_cents: number;
  path: string;
  comps_anchor: string;
};

export type AmbitionLadderStep = {
  id: string;
  label: string;
  detail: string;
};

export type AmbitionScenario = {
  id: string;
  label: string;
  short_tab: string;
  round: AmbitionRound;
  ask_cents: number;
  post_money_valuation_cents: number;
  equity_pct: number;
  ask_label: string;
  tagline: string;
  thesis: string;
  runway_months: number;
  target_monthly_burn_cents: number;
  instrument_label: string;
  instrument_notes: string;
  raise_ladder: AmbitionLadderStep[];
  use_of_funds: UseOfFundsLine[];
  proof_points: SeedProofPoint[];
  case_for_valuation: string[];
  comps: AmbitionComp[];
  return_paths: AmbitionReturnPath[];
  narrative: string[];
};

export type AmbitionRaisePlan = {
  version: string;
  as_of: string;
  disclaimer: string;
  thesis: string;
  scenarios: AmbitionScenario[];
};

function buildUseOfFunds(
  askCents: number,
  details: { product: string; gtm: string; infra: string; legal: string; runway: string }
): UseOfFundsLine[] {
  const lines: Omit<UseOfFundsLine, "amount_cents">[] = [
    { id: "product", label: "Product & engineering", pct: 45, detail: details.product },
    { id: "gtm", label: "GTM & enterprise", pct: 20, detail: details.gtm },
    { id: "infra", label: "Infra, AI & tooling", pct: 10, detail: details.infra },
    { id: "legal", label: "Legal, compliance & ops", pct: 5, detail: details.legal },
    { id: "runway", label: "Founder runway & buffer", pct: 20, detail: details.runway },
  ];
  return lines.map((line) => ({
    ...line,
    amount_cents: Math.round((askCents * line.pct) / 100),
  }));
}

/** At constant 10% ownership: Nx on the check ⇒ company mark = N × post-money. */
function returnPaths(
  askCents: number,
  postMoneyCents: number,
  paths: { five: { path: string; comps_anchor: string }; ten: { path: string; comps_anchor: string } }
): AmbitionReturnPath[] {
  return [
    {
      multiple: 5,
      exit_valuation_cents: postMoneyCents * 5,
      investor_proceeds_cents: askCents * 5,
      path: paths.five.path,
      comps_anchor: paths.five.comps_anchor,
    },
    {
      multiple: 10,
      exit_valuation_cents: postMoneyCents * 10,
      investor_proceeds_cents: askCents * 10,
      path: paths.ten.path,
      comps_anchor: paths.ten.comps_anchor,
    },
  ];
}

const SHARED_PROOF: SeedProofPoint[] = [
  {
    id: "paid",
    label: "Paid beta demand",
    target: "Path to 1,000 × $20/mo with healthy retention",
    why: "Cash proof before any ambition check clears.",
  },
  {
    id: "waitlist",
    label: "Waitlist momentum",
    target: "Public counter + share loop toward 100k → 1M",
    why: "Distribution proof investors can underwrite without ads-only CAC.",
  },
  {
    id: "enterprise",
    label: "Enterprise pilots",
    target: "5–15 signed or in final paperwork; path to ACV",
    why: "Shows B2B upside that can carry multi-billion outcomes.",
  },
  {
    id: "unit",
    label: "Unit economics",
    target: "$20 ARPU · 12.5% lead share ($2.50) · positive contribution after fees",
    why: "Repeatable acquisition engine — Head Leads paid from MRR, not burn.",
  },
  {
    id: "product",
    label: "Product proof",
    target: "OOO/desktop reliability + Chronicle retention in beta lounge",
    why: "Capital buys scale; the design-memory wedge must already work.",
  },
];

/** $20M ask / $200M post ≈ 10% — seed. */
export const AMBITION_SEED_20M: AmbitionScenario = {
  id: "seed-20m-200m",
  label: "Breakout seed",
  short_tab: "$20M · $200M",
  round: "seed",
  ask_cents: usd(20_000_000),
  post_money_valuation_cents: usd(200_000_000),
  equity_pct: 10,
  ask_label: "$20M seed · ~10% on $200M post",
  tagline: "$20M for ~10% · $200M post-money",
  thesis:
    "Raise a $20M seed on a $200M post (~10%) after July proof — 10× the working $2M ask — to hire a real eng/GTM org, harden OOO/Chronicle, and push enterprise while still giving investors a clear path to 5× ($1B company) and 10× ($2B company).",
  runway_months: 36,
  target_monthly_burn_cents: Math.round(usd(20_000_000) / 36),
  instrument_label: "YC-style post-money SAFE or priced seed",
  instrument_notes:
    "Same instrument family as the working plan, larger check. Lock ask / post / % before opening; counsel review before first close.",
  raise_ladder: [
    { id: "boot", label: "Bootstrap", detail: "$15k · cover infra now (same as working plan)" },
    { id: "ff", label: "Friends & family", detail: "$150k optional bridge if timing slips" },
    {
      id: "seed",
      label: "Seed (this case)",
      detail: "$20M on $200M post · ≈10% · ~36 mo at ~$556k/mo average burn",
    },
  ],
  use_of_funds: buildUseOfFunds(usd(20_000_000), {
    product:
      "Founder + 8–15 eng/design; OOO/desktop hardening; Chronicle depth; Morpho surface; reliability SLOs.",
    gtm: "Head Lead program at scale, enterprise AE/SE capacity, content, waitlist growth engine.",
    infra: "Supabase/Vercel/AI at tens of thousands of seats; observability; signing; email.",
    legal: "Entity, IP, privacy, publisher certs, SAFE/priced-round counsel, insurance.",
    runway: "Founder living costs + contingency so the company does not raise mid-build from weakness.",
  }),
  proof_points: SHARED_PROOF,
  case_for_valuation: [
    "Entry at $200M post is a breakout seed: still early, but priced for a company that can become a design-tools unicorn, not a lifestyle SaaS.",
    "July unit economics ($20 ARPU, 12.5% lead share) + waitlist virality give a distribution wedge most $200M posts do not have.",
    "Investors own ~10% for $20M — same ownership math as the working $2M/$20M plan, with enough capital to actually build the org that can reach $1B–$2B outcomes.",
  ],
  comps: [
    {
      id: "figma-early",
      name: "Figma (growth path)",
      outcome: "Reached multi-billion private marks; Adobe agreed ~$20B (2022)",
      relevance:
        "Shows design-collaboration platforms can clear $1B–$20B. Our 5× ($1B) and 10× ($2B) exits sit well below Figma’s terminal outcome.",
    },
    {
      id: "miro-notion",
      name: "Miro / Notion class",
      outcome: "Private unicorn+ marks on collaboration / knowledge work",
      relevance: "Peer set for a $200M post if Esi is underwritten as creative OS + memory, not a plugin.",
    },
    {
      id: "working-plan",
      name: "Working Esi plan",
      outcome: "$2M on $20M post ≈ 10%",
      relevance: "Same ownership %; this case is the scaled capital version once proof points land.",
    },
  ],
  return_paths: returnPaths(usd(20_000_000), usd(200_000_000), {
    five: {
      path: "Company reaches ~$1B mark (5× post). Investor’s 10% ≈ $100M proceeds on a $20M check.",
      comps_anchor: "Below Figma’s Adobe deal (~$20B); in range of early unicorn design/collab outcomes.",
    },
    ten: {
      path: "Company reaches ~$2B mark (10× post). Investor’s 10% ≈ $200M proceeds on a $20M check.",
      comps_anchor: "Still a fraction of Adobe-class creative platforms; credible if Esi owns design memory + enterprise ACV.",
    },
  }),
  narrative: [
    "At goal beta: $20k MRR → $2.5k lead share → $17.5k company keep before Stripe — proof of a paid engine, not the raise size.",
    "5× math: $20M × 5 = $100M investor proceeds ⇒ need ~$1B company at constant 10% (no further dilution modeled).",
    "10× math: $20M × 10 = $200M proceeds ⇒ need ~$2B company — still far under Figma’s ~$20B Adobe agreement.",
    "Use of funds prioritizes product/eng (45%) and GTM (20%) so capital converts into seats, pilots, and retention — the only path that makes 5×/10× real.",
  ],
};

/** $200M ask / $2B post ≈ 10% — seed. */
export const AMBITION_SEED_200M: AmbitionScenario = {
  id: "seed-200m-2b",
  label: "Category seed",
  short_tab: "$200M · $2B",
  round: "seed",
  ask_cents: usd(200_000_000),
  post_money_valuation_cents: usd(2_000_000_000),
  equity_pct: 10,
  ask_label: "$200M seed · ~10% on $2B post",
  tagline: "$200M for ~10% · $2B post-money",
  thesis:
    "Raise $200M on a $2B post (~10%) to own the design-memory category early — multi-year runway for global GTM and product depth — with investor 5× at ~$10B company and 10× at ~$20B (Figma/Adobe-deal territory).",
  runway_months: 48,
  target_monthly_burn_cents: Math.round(usd(200_000_000) / 48),
  instrument_label: "Priced equity preferred (or mega SAFE)",
  instrument_notes:
    "At this size, expect priced preferred with standard investor rights. Model still holds ~10% primary sold in the round.",
  raise_ladder: [
    { id: "boot", label: "Bootstrap", detail: "$15k · cover infra now" },
    { id: "proof", label: "Proof campaign", detail: "July beta + enterprise pilots before opening" },
    {
      id: "seed",
      label: "Seed (this case)",
      detail: "$200M on $2B post · ≈10% · ~48 mo at ~$4.2M/mo average burn",
    },
  ],
  use_of_funds: buildUseOfFunds(usd(200_000_000), {
    product:
      "Full product org: desktop, vault, Chronicle, Morpho, APIs; multi-year roadmap without another raise.",
    gtm: "Global field, partner channel, enterprise ACV motion, brand, waitlist → paid conversion at scale.",
    infra: "Seat-scale infra, AI cost center, security/compliance for enterprise procurement.",
    legal: "International entity, privacy, SOC2 path, M&A counsel optionality.",
    runway: "Long buffer + key-person stability so execution is the only risk.",
  }),
  proof_points: [
    ...SHARED_PROOF,
    {
      id: "arr-path",
      label: "ARR path",
      target: "Credible path from beta MRR → seven-figure ARR within 24 months of close",
      why: "A $2B post needs a growth story, not only narrative.",
    },
  ],
  case_for_valuation: [
    "A $2B post prices Esi as a category contender: system of record for design history, not a point tool.",
    "$200M removes financing risk for ~4 years so the company can hire, sell enterprise, and compound waitlist → paid without a forced Series A re-trade.",
    "Investor ownership stays ~10%; upside is company mark expansion to $10B–$20B, not grinding more dilution.",
  ],
  comps: [
    {
      id: "figma-adobe",
      name: "Figma → Adobe",
      outcome: "~$20B agreed acquisition (2022)",
      relevance: "Direct 10× anchor for this case: $2B post × 10 = $20B company.",
    },
    {
      id: "canva",
      name: "Canva",
      outcome: "Reported ~$25–40B private marks (creative tools at consumer+pro scale)",
      relevance: "Shows creative platforms can clear well above $10B if distribution compounds.",
    },
    {
      id: "autodesk",
      name: "Autodesk (public)",
      outcome: "Tens of billions market cap; design/AEC software incumbent",
      relevance: "Ceiling comps for owning professional design workflow — Esi’s enterprise wedge.",
    },
  ],
  return_paths: returnPaths(usd(200_000_000), usd(2_000_000_000), {
    five: {
      path: "Company reaches ~$10B (5× post). Investor’s 10% ≈ $1B on a $200M check.",
      comps_anchor: "Below Canva-class private marks; achievable if Esi is the default memory layer for studios + firms.",
    },
    ten: {
      path: "Company reaches ~$20B (10× post). Investor’s 10% ≈ $2B on a $200M check.",
      comps_anchor: "Matches Figma’s Adobe deal size — the clearest public proof that design platforms 10× from a $2B entry.",
    },
  }),
  narrative: [
    "5× math: $200M × 5 = $1B proceeds ⇒ ~$10B company at constant 10%.",
    "10× math: $200M × 10 = $2B proceeds ⇒ ~$20B company — same order of magnitude as Figma’s Adobe agreement.",
    "Capital must buy enterprise ACV + product depth; burn without retention will not produce a $10B–$20B mark.",
    "Pair this case with July proof points so the $2B post is underwritten by demand, not only category story.",
  ],
};

/** $500M ask / $5B post ≈ 10% — seed. */
export const AMBITION_SEED_500M: AmbitionScenario = {
  id: "seed-500m-5b",
  label: "Unicorn-path seed",
  short_tab: "$500M · $5B",
  round: "seed",
  ask_cents: usd(500_000_000),
  post_money_valuation_cents: usd(5_000_000_000),
  equity_pct: 10,
  ask_label: "$500M seed · ~10% on $5B post",
  tagline: "$500M for ~10% · $5B post-money",
  thesis:
    "Raise $500M on a $5B post (~10%) as a top-decile design-tools outcome before classic growth rounds — investor 5× at ~$25B and 10× at ~$50B (Adobe/Autodesk-class territory).",
  runway_months: 60,
  target_monthly_burn_cents: Math.round(usd(500_000_000) / 60),
  instrument_label: "Priced equity (growth-style seed)",
  instrument_notes:
    "Treat as a single large primary that replaces multiple future rounds. Governance and preferred terms will be institutional.",
  raise_ladder: [
    { id: "proof", label: "July proof", detail: "Paid demand, waitlist, enterprise pilots" },
    {
      id: "seed",
      label: "Seed (this case)",
      detail: "$500M on $5B post · ≈10% · ~60 mo at ~$8.3M/mo average burn",
    },
    {
      id: "outcome",
      label: "Outcome window",
      detail: "5× ≈ $25B company · 10× ≈ $50B company",
    },
  ],
  use_of_funds: buildUseOfFunds(usd(500_000_000), {
    product: "Multi-product surface (desk, vault, Chronicle, Morpho) with platform APIs and M&A integration capacity.",
    gtm: "Worldwide enterprise + partner ecosystem; education; brand that makes waitlist a permanent engine.",
    infra: "Global infra, AI, security, compliance for Fortune-scale procurement.",
    legal: "International ops, M&A, regulatory, insurance at platform scale.",
    runway: "Multi-year buffer so category ownership is the job, not fundraising.",
  }),
  proof_points: [
    ...SHARED_PROOF,
    {
      id: "net-retention",
      label: "Net retention",
      target: "Strong seat expansion inside firms (design memory compounds with headcount)",
      why: "Only expansion revenue supports a $5B entry and $25B–$50B exits.",
    },
  ],
  case_for_valuation: [
    "A $5B post assumes Esi is already on a unicorn+ trajectory: paid engine + enterprise + viral waitlist.",
    "$500M funds category ownership — hire, distribute, and defend — without serial dilution past ~10% in this round.",
    "Return case is explicit: investors need Adobe/Autodesk-scale outcomes for 5×–10×, which is the point of this ambition case.",
  ],
  comps: [
    {
      id: "adobe",
      name: "Adobe (public)",
      outcome: "Historically ~$150B–$300B+ market-cap range as creative platform incumbent",
      relevance: "Ceiling for ‘creative OS’ outcomes; our 10× ($50B) is still a fraction of Adobe.",
    },
    {
      id: "autodesk",
      name: "Autodesk (public)",
      outcome: "Tens of billions market cap in AEC/design software",
      relevance: "Professional design workflow comps for enterprise ACV.",
    },
    {
      id: "figma",
      name: "Figma",
      outcome: "~$20B Adobe deal; higher private marks discussed post-deal",
      relevance: "Floor proof that design platforms clear $20B; $25B–$50B is an extension of that path.",
    },
  ],
  return_paths: returnPaths(usd(500_000_000), usd(5_000_000_000), {
    five: {
      path: "Company reaches ~$25B (5× post). Investor’s 10% ≈ $2.5B on a $500M check.",
      comps_anchor: "Above Figma’s Adobe deal; requires Esi to be a multi-product creative platform, not a single surface.",
    },
    ten: {
      path: "Company reaches ~$50B (10× post). Investor’s 10% ≈ $5B on a $500M check.",
      comps_anchor: "Autodesk-class / lower Adobe-class — only credible with global enterprise + consumer creative memory.",
    },
  }),
  narrative: [
    "5× math: $500M × 5 = $2.5B proceeds ⇒ ~$25B company.",
    "10× math: $500M × 10 = $5B proceeds ⇒ ~$50B company.",
    "This case is for LPs who underwrite category ownership; it is not the default operating plan.",
  ],
};

/** $1B ask / $10B post ≈ 10% — pre-seed. */
export const AMBITION_PRESEED_1B: AmbitionScenario = {
  id: "preseed-1b-10b",
  label: "Conviction pre-seed",
  short_tab: "$1B · $10B",
  round: "pre_seed",
  ask_cents: usd(1_000_000_000),
  post_money_valuation_cents: usd(10_000_000_000),
  equity_pct: 10,
  ask_label: "$1B pre-seed · ~10% on $10B post",
  tagline: "$1B for ~10% · $10B post-money (pre-seed)",
  thesis:
    "Conviction pre-seed: $1B on $10B post (~10%) before full July metrics clear — remove financing risk so the company only executes. Investor 5× at ~$50B; 10× at ~$100B (Adobe-class).",
  runway_months: 72,
  target_monthly_burn_cents: Math.round(usd(1_000_000_000) / 72),
  instrument_label: "Mega SAFE or priced preferred (pre-seed timing)",
  instrument_notes:
    "Narrative valuation: team + category emptiness + distribution wedge. Still publish a path to July proof so the story is not empty.",
  raise_ladder: [
    { id: "now", label: "Now", detail: "Product + July campaign in flight" },
    {
      id: "preseed",
      label: "Pre-seed (this case)",
      detail: "$1B on $10B post · ≈10% · ~72 mo at ~$13.9M/mo average burn",
    },
    {
      id: "outcome",
      label: "Outcome window",
      detail: "5× ≈ $50B company · 10× ≈ $100B company",
    },
  ],
  use_of_funds: buildUseOfFunds(usd(1_000_000_000), {
    product: "Build the full creative OS stack years ahead of revenue forcing functions.",
    gtm: "Global brand, enterprise, education, and waitlist engines in parallel.",
    infra: "Planetary seat capacity, AI, security — no throttling growth for cost.",
    legal: "Global entity, M&A dry powder counsel, compliance for mega-enterprise.",
    runway: "Founder + key talent stability across a multi-year category war.",
  }),
  proof_points: [
    ...SHARED_PROOF,
    {
      id: "conviction",
      label: "Conviction underwriting",
      target: "LPs underwrite team + category before trailing ARR is large",
      why: "Pre-seed at $10B post is a narrative check — proof points still de-risk execution.",
    },
  ],
  case_for_valuation: [
    "Prices product–market fit as inevitable: design time-machine + Morpho + Head Lead GTM as a once-in-a-decade wedge.",
    "$1B at 10% locks founder control while funding proof → scale in one shot — no bridge, no seed re-trade.",
    "Return math only works if Esi becomes an Adobe-scale creative platform; comps must be framed that way.",
  ],
  comps: [
    {
      id: "adobe",
      name: "Adobe",
      outcome: "~$150B–$300B+ market-cap creative platform",
      relevance: "10× anchor ($100B) is still below full Adobe; 5× ($50B) is Autodesk/upper Figma-extension territory.",
    },
    {
      id: "mega-early",
      name: "Mega early AI / platform rounds",
      outcome: "Billion-dollar early checks when category + team are the underwrite",
      relevance: "Instrument and timing comps — not trailing-ARR comps.",
    },
    {
      id: "figma",
      name: "Figma",
      outcome: "~$20B Adobe deal",
      relevance: "Floor for design-platform exits; this case needs outcomes several× Figma for 5×–10×.",
    },
  ],
  return_paths: returnPaths(usd(1_000_000_000), usd(10_000_000_000), {
    five: {
      path: "Company reaches ~$50B (5× post). Investor’s 10% ≈ $5B on a $1B check.",
      comps_anchor: "Autodesk-class / lower Adobe-class public comps.",
    },
    ten: {
      path: "Company reaches ~$100B (10× post). Investor’s 10% ≈ $10B on a $1B check.",
      comps_anchor: "Adobe-class creative platform — only if Esi is the system of record for design history globally.",
    },
  }),
  narrative: [
    "5× math: $1B × 5 = $5B proceeds ⇒ ~$50B company.",
    "10× math: $1B × 10 = $10B proceeds ⇒ ~$100B company.",
    "Working ladder remains bootstrap → F&F → $2M/$20M unless you intentionally re-trade to this case.",
  ],
};

/** $10B ask / $100B post ≈ 10% — seed. */
export const AMBITION_SEED_10B: AmbitionScenario = {
  id: "seed-10b-100b",
  label: "Category-owner seed",
  short_tab: "$10B · $100B",
  round: "seed",
  ask_cents: usd(10_000_000_000),
  post_money_valuation_cents: usd(100_000_000_000),
  equity_pct: 10,
  ask_label: "$10B seed · ~10% on $100B post",
  tagline: "$10B for ~10% · $100B post-money",
  thesis:
    "Category-owner seed: $10B on $100B post (~10%) for decade-long ownership of design memory. Investor 5× at ~$500B; 10× at ~$1T — only underwritten as a generational creative OS.",
  runway_months: 120,
  target_monthly_burn_cents: Math.round(usd(10_000_000_000) / 120),
  instrument_label: "Priced equity / strategic primary",
  instrument_notes:
    "Balance-sheet round: M&A, global GTM, infra at planetary scale. Not a standard seed process.",
  raise_ladder: [
    {
      id: "seed",
      label: "Seed (this case)",
      detail: "$10B on $100B post · ≈10% · ~10 yr at ~$83M/mo average burn",
    },
    {
      id: "outcome",
      label: "Outcome window",
      detail: "5× ≈ $500B company · 10× ≈ $1T company",
    },
  ],
  use_of_funds: buildUseOfFunds(usd(10_000_000_000), {
    product: "Full creative OS + M&A integration of adjacent wedges for a decade.",
    gtm: "Worldwide field, partners, education, brand — category defense as the job.",
    infra: "Planetary infra and AI; no growth throttled by cost.",
    legal: "Global regulatory, M&A, antitrust-ready counsel.",
    runway: "Decade buffer for category war and talent density.",
  }),
  proof_points: [
    ...SHARED_PROOF,
    {
      id: "default",
      label: "Default platform",
      target: "Esi becomes default memory layer for studios and design-led enterprises",
      why: "Only default-platform status supports $100B entry and $500B–$1T exits.",
    },
  ],
  case_for_valuation: [
    "Prices Esi as the creative OS layer (Chronicle + OOO + Morpho), not a tool — network effects and switching costs like the design file itself.",
    "Capital is for decade ownership: global GTM, M&A, infra — not 18 months to the next raise.",
    "5×/10× only work against mega-cap creative/tech platforms; frame comps accordingly.",
  ],
  comps: [
    {
      id: "adobe",
      name: "Adobe",
      outcome: "~$150B–$300B+ creative platform market cap",
      relevance: "Partial path to 5× ($500B needs beyond today’s Adobe alone — platform + adjacency).",
    },
    {
      id: "msft-adobe-class",
      name: "Mega-cap productivity / creative stacks",
      outcome: "Hundreds of billions to $1T+ for default work platforms",
      relevance: "Only relevant if Esi is underwritten as default creative infrastructure.",
    },
    {
      id: "figma",
      name: "Figma",
      outcome: "~$20B Adobe deal",
      relevance: "Shows design platforms create enormous value — this case assumes Esi exceeds that by an order of magnitude.",
    },
  ],
  return_paths: returnPaths(usd(10_000_000_000), usd(100_000_000_000), {
    five: {
      path: "Company reaches ~$500B (5× post). Investor’s 10% ≈ $50B on a $10B check.",
      comps_anchor: "Requires mega-cap creative/productivity platform status.",
    },
    ten: {
      path: "Company reaches ~$1T (10× post). Investor’s 10% ≈ $100B on a $10B check.",
      comps_anchor: "Generational default platform — extreme ambition case for decks, not the operating plan.",
    },
  }),
  narrative: [
    "5× math: $10B × 5 = $50B proceeds ⇒ ~$500B company.",
    "10× math: $10B × 10 = $100B proceeds ⇒ ~$1T company.",
    "Use only as the top ambition slide; working plan stays $2M / $20M until proof forces a re-trade.",
  ],
};

export function getAmbitionRaisePlan(): AmbitionRaisePlan {
  return {
    version: "2026-07-ambition-v2",
    as_of: "2026-07",
    disclaimer:
      "Ambition cases for decks and internal debate. They do not replace the working $2.0M · $20M post-money SAFE plan. Dilution after this round is not modeled — 5×/10× assume constant ~10% ownership.",
    thesis:
      "Five 10%-equity ambition paths — from a $20M breakout seed to a $10B category-owner round — each detailed like the working plan, with comps and explicit 5× / 10× return math.",
    scenarios: [
      AMBITION_SEED_20M,
      AMBITION_SEED_200M,
      AMBITION_SEED_500M,
      AMBITION_PRESEED_1B,
      AMBITION_SEED_10B,
    ],
  };
}

export function formatAmbitionAsk(scenario: AmbitionScenario): string {
  return `${formatUsdFromCents(scenario.ask_cents)} for ~${scenario.equity_pct}% · ${formatUsdFromCents(scenario.post_money_valuation_cents)} post`;
}

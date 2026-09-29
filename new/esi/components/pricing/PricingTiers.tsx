"use client";

import Link from "next/link";
import { DOUD_CAMPUS_STUDENT_PRICE_USD } from "@/lib/doud-campus/program";
import {
  PLUS_MONTHLY_USD,
  PRO_MONTHLY_USD,
  PRO_PLUS_MONTHLY_USD,
} from "@/lib/pricing/individual-plans";
import {
  TEAMS_BETA_CORE_MONTHLY_USD,
  TEAMS_CORE_MONTHLY_USD,
  TEAMS_PREMIUM_MONTHLY_USD,
} from "@/lib/pricing/teams-plans";
import {
  buildCheckoutPath,
  CONTACT_SALES_PATH,
  pricingTiers,
  type CheckoutProduct,
  type PricingTierId,
} from "@/lib/pricing/tiers";
import { buildWaitlistPath } from "@/lib/pricing/waitlist-content";

type PricingTiersProps = {
  isLoggedIn?: boolean;
  variant?: "auth" | "page" | "billing" | "choose";
  needsOnboarding?: boolean;
};

type LadderRow = {
  title: string;
  price: string;
  multiple: "2x" | "5x" | "20x";
  inviteOnly: boolean;
  checkout: CheckoutProduct;
  waitlist: PricingTierId;
};

function money(amount: number): string {
  return amount % 1 === 0 ? String(amount) : amount.toFixed(2);
}

const INDIVIDUAL_ROWS: readonly LadderRow[] = [
  {
    title: "Pro",
    price: `$${money(PRO_MONTHLY_USD)} / month`,
    multiple: "2x",
    inviteOnly: false,
    checkout: "pro",
    waitlist: "pro",
  },
  {
    title: "Pro Plus",
    price: `$${money(PRO_PLUS_MONTHLY_USD)} / month`,
    multiple: "5x",
    inviteOnly: true,
    checkout: "pro-plus",
    waitlist: "pro-plus",
  },
  {
    title: "Ultra",
    price: `$${money(PLUS_MONTHLY_USD)} / month`,
    multiple: "20x",
    inviteOnly: true,
    checkout: "plus",
    waitlist: "plus",
  },
];

const TEAM_ROWS: readonly LadderRow[] = [
  {
    title: "Core",
    price: `$${money(TEAMS_CORE_MONTHLY_USD)} / user / month`,
    multiple: "2x",
    inviteOnly: true,
    checkout: "teams-core",
    waitlist: "teams-core",
  },
  {
    title: "Core Pro",
    price: `$${money(TEAMS_BETA_CORE_MONTHLY_USD)} / user / month`,
    multiple: "5x",
    inviteOnly: true,
    checkout: "teams-beta-core",
    waitlist: "teams-beta-core",
  },
  {
    title: "Core Plus",
    price: `$${money(TEAMS_PREMIUM_MONTHLY_USD)} / user / month`,
    multiple: "20x",
    inviteOnly: true,
    checkout: "teams-premium",
    waitlist: "teams-premium",
  },
];

function Ladder({ rows }: { rows: readonly LadderRow[] }) {
  return (
    <ul className="esi-pricing-plans__list">
      {rows.map((row) => (
        <li key={row.title}>
          <Link
            href={buildCheckoutPath({ product: row.checkout, cycle: "monthly" })}
            className="esi-pricing-plans__link"
          >
            <strong>
              {row.title} · {row.multiple}
            </strong>
            <span>
              {row.price}
              {row.inviteOnly ? ". Invite only." : "."}
            </span>
          </Link>
          <Link href={buildWaitlistPath(row.waitlist)} className="esi-pricing-plans__waitlist">
            No code? Join waitlist
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function PricingTiers({
  isLoggedIn = false,
  variant = "page",
  needsOnboarding = false,
}: PricingTiersProps) {
  const freeHref = !isLoggedIn
    ? "/begin"
    : variant === "choose" && needsOnboarding
      ? "/welcome?next=/workspace"
      : "/workspace";
  const freeLabel = variant === "choose" ? "Continue free" : isLoggedIn ? "Open workspace" : "Get started";

  return (
    <div className="esi-pricing-plans">
      <ul className="esi-pricing-plans__list">
        <li className="esi-pricing-plans__card">
          <div>
            <h3 className="esi-pricing-plans__title">Free</h3>
            <p className="esi-pricing-plans__price">Free</p>
          </div>
          <ul className="esi-pricing-plans__features">
            {pricingTiers.free.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          <div className="esi-pricing-plans__actions">
            <Link href={freeHref} className="esi-pricing-plans__cta">
              {freeLabel}
            </Link>
          </div>
        </li>
      </ul>

      <section aria-labelledby="esi-pricing-student">
        <h3 id="esi-pricing-student" className="esi-pricing-plans__group-title">
          Beta Student
        </h3>
        <ul className="esi-pricing-plans__list">
          <li className="esi-pricing-plans__card">
            <div>
              <h3 className="esi-pricing-plans__title">Student</h3>
              <p className="esi-pricing-plans__price">${money(DOUD_CAMPUS_STUDENT_PRICE_USD)} / month</p>
            </div>
            <p className="esi-pricing-plans__body">Student payment. Renews each month until you cancel.</p>
            <div className="esi-pricing-plans__actions">
              <Link href="/joindoudcampus" className="esi-pricing-plans__cta">
                Get started
              </Link>
            </div>
          </li>
        </ul>
      </section>

      <section aria-labelledby="esi-pricing-individual">
        <h3 id="esi-pricing-individual" className="esi-pricing-plans__group-title">
          Beta Individual
        </h3>
        <p className="esi-pricing-plans__lede">Pro is 2x, Pro Plus is 5x, Ultra is 20x.</p>
        <Ladder rows={INDIVIDUAL_ROWS} />
      </section>

      <section aria-labelledby="esi-pricing-team">
        <h3 id="esi-pricing-team" className="esi-pricing-plans__group-title">
          Beta Team
        </h3>
        <p className="esi-pricing-plans__lede">Core is 2x, Core Pro is 5x, Core Plus is 20x.</p>
        <Ladder rows={TEAM_ROWS} />
      </section>

      <section aria-labelledby="esi-pricing-enterprise">
        <h3 id="esi-pricing-enterprise" className="esi-pricing-plans__group-title">
          Enterprise
        </h3>
        <ul className="esi-pricing-plans__list">
          <li>
            <Link href={CONTACT_SALES_PATH} className="esi-pricing-plans__link">
              <strong>Contact sales</strong>
              <span>Talk with sales about your org.</span>
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}

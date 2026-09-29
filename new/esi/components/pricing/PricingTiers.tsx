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

function PlanLink({
  href,
  title,
  body,
  waitlistHref,
}: {
  href: string;
  title: string;
  body: string;
  waitlistHref?: string;
}) {
  return (
    <li>
      <Link href={href} className="esi-pricing-plans__link">
        <strong>{title}</strong>
        <span>{body}</span>
      </Link>
      {waitlistHref ? (
        <Link href={waitlistHref} className="esi-pricing-plans__waitlist">
          No code? Join waitlist
        </Link>
      ) : null}
    </li>
  );
}

function Ladder({ rows }: { rows: readonly LadderRow[] }) {
  return (
    <ul className="esi-pricing-plans__list">
      {rows.map((row) => (
        <PlanLink
          key={row.title}
          href={buildCheckoutPath({ product: row.checkout, cycle: "monthly" })}
          title={`${row.title} · ${row.multiple}`}
          body={`${row.price}${row.inviteOnly ? ". Invite only." : "."}`}
          waitlistHref={buildWaitlistPath(row.waitlist)}
        />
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

  return (
    <div className="esi-pricing-plans">
      <ul className="esi-pricing-plans__list">
        <PlanLink
          href={freeHref}
          title="Free"
          body="Vault Verse, II.I socials, a public account, and Desk. No credit card."
        />
      </ul>

      <section aria-labelledby="esi-pricing-student">
        <h3 id="esi-pricing-student" className="esi-pricing-plans__group-title">
          Beta Student
        </h3>
        <ul className="esi-pricing-plans__list">
          <PlanLink
            href="/joindoudcampus"
            title={`$${money(DOUD_CAMPUS_STUDENT_PRICE_USD)} / month`}
            body="Student payment. Renews each month until you cancel."
          />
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
          <PlanLink
            href={CONTACT_SALES_PATH}
            title="Contact sales"
            body="Talk with sales about your org."
          />
        </ul>
      </section>
    </div>
  );
}

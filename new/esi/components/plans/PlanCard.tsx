import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { planLimits, planPrices, planLabels } from "@/lib/constants/plans";
import type { PlanSlug } from "@/types/user";

interface PlanCardProps {
  slug: PlanSlug;
  isCurrentPlan: boolean;
  /** Optional: "Coming soon" card (e.g. ultra) */
  isComingSoon?: boolean;
}

const PLAN_TAGLINES: Record<PlanSlug, string> = {
  free: "Get started · photo and video posts are free",
  pro: "GOS · Seal, store, restore",
  beta: "Pro Beta · GOS + all models",
  pro_plus: "Pro+ · Higher model limits",
  plus: "Plus · Ultra model limits",
  staff: "Admin · unlimited vaults",
};

export function PlanCard({
  slug,
  isCurrentPlan,
  isComingSoon = false,
}: PlanCardProps) {
  const limits = planLimits[slug];
  const price = planPrices[slug];
  const label = planLabels[slug];
  const tagline = PLAN_TAGLINES[slug];
  const limitsLine =
    slug === "staff"
      ? `Unlimited vaults · ${limits.statesPerProject} states · ${limits.maxFileSizeBytes / (1024 * 1024)}MB`
      : `${limits.projects} project${limits.projects !== 1 ? "s" : ""} · ${limits.statesPerProject} states · ${limits.maxFileSizeBytes / (1024 * 1024)}MB`;

  return (
    <Card className="esi-plan-card flex flex-col gap-3">
      <div className="esi-plan-card__header">
        <h3 className="esi-plan-card__name text-base font-semibold text-[var(--esi-text)]">
          {label}
        </h3>
        <p className="esi-plan-card__price text-lg font-medium text-[var(--esi-text)]">
          {price}
          {slug !== "free" && slug !== "staff" && (
            <span className="text-sm text-[var(--esi-text-muted)]">/mo</span>
          )}
        </p>
      </div>
      <p className="esi-plan-card__tagline text-sm text-[var(--esi-text-muted)]">
        {tagline}
      </p>
      <p className="esi-plan-card__limits text-xs text-[var(--esi-text-muted)]">
        {limitsLine}
      </p>
      {isComingSoon ? (
        <p className="esi-plan-card__coming-soon text-sm text-[var(--esi-text-muted)]">
          Coming soon
        </p>
      ) : isCurrentPlan ? (
        <div className="esi-plan-card__current mt-auto">
          <span className="text-xs text-[var(--esi-text-muted)]">Current plan</span>
          <Button variant="secondary" className="mt-2 w-full" disabled>
            Manage plan
          </Button>
        </div>
      ) : (
        <Button variant="primary" className="esi-plan-card__cta mt-auto w-full">
          Upgrade to {label}
        </Button>
      )}
    </Card>
  );
}

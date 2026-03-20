import { PlanCard } from "./PlanCard";
import type { PlanSlug } from "@/types/user";

interface PlanStripProps {
  currentPlan: PlanSlug;
}

export function PlanStrip({ currentPlan }: PlanStripProps) {
  const plans: PlanSlug[] = ["free", "plus", "pro"];

  return (
    <section
      className="esi-plan-strip"
      aria-labelledby="esi-plan-strip-heading"
    >
      <h2 id="esi-plan-strip-heading" className="esi-plan-strip__title mb-4 text-sm font-medium text-[var(--esi-text-muted)]">
        Plan
      </h2>
      <div className="esi-plan-strip__grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((slug) => (
          <PlanCard
            key={slug}
            slug={slug}
            isCurrentPlan={slug === currentPlan}
          />
        ))}
        {/* Optional "Ultra — Coming soon" card; uncomment when needed */}
        {/* <PlanCard slug="pro" isCurrentPlan={false} isComingSoon /> */}
      </div>
    </section>
  );
}

import { PlanStrip } from "@/components/plans/PlanStrip";
import type { PlanSlug } from "@/types/user";

export default function BillingPage() {
  const currentPlan: PlanSlug = "free";
  return (
    <div className="esi-billing-page">
      <PlanStrip currentPlan={currentPlan} />
      <p className="mt-6 text-sm text-[var(--esi-text-muted)]">
        Usage: 1 / 1 project · 200 MB limit
      </p>
    </div>
  );
}

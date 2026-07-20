/** User and plan. Shared by UI and API. */

export type PlanSlug = "free" | "plus" | "pro" | "pro_plus" | "beta" | "staff";

export interface User {
  id: string;
  email: string;
  name?: string | null;
  avatar_url?: string | null;
}

export interface UserWithPlan extends User {
  plan: PlanSlug;
}

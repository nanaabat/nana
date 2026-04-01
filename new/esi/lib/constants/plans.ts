/**
 * Plan limits. Single source of truth for API and UI.
 * See product spec: Free, Plus ($33.33), Pro ($111.11).
 */

import type { PlanSlug } from "@/types/user";

export const planLimits: Record<
  PlanSlug,
  { projects: number; statesPerProject: number; maxFileSizeBytes: number }
> = {
  free: {
    projects: 5,
    statesPerProject: 5,
    maxFileSizeBytes: 75 * 1024 * 1024,
  },
  plus: {
    projects: 3,
    statesPerProject: 60,
    maxFileSizeBytes: 500 * 1024 * 1024,
  },
  pro: {
    projects: 10,
    statesPerProject: 1000,
    maxFileSizeBytes: 2 * 1024 * 1024 * 1024,
  },
};

export const planPrices: Record<PlanSlug, string> = {
  free: "$0",
  plus: "$33.33",
  pro: "$111.11",
};

export const planLabels: Record<PlanSlug, string> = {
  free: "Free",
  plus: "Plus",
  pro: "Pro",
};

/** Total storage quota per account (bytes) for desktop/web usage meter. */
export const planStorageBytes: Record<PlanSlug, number> = {
  free: 5 * 1024 * 1024 * 1024, // 5 GB
  plus: 100 * 1024 * 1024 * 1024, // 100 GB
  pro: 1024 * 1024 * 1024 * 1024, // 1 TB
};

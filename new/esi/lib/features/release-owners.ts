/**
 * Feature-promote release owners — who may widen a flag ring to `public`.
 * Distinct from Products/admin capability (earlier rings) and from OG ESI_ADMIN_EMAILS
 * unless the same emails are listed in ESI_FEATURE_RELEASE_OWNERS.
 */

import { env } from "@/config/env";

export function parseFeatureReleaseOwners(): string[] {
  const raw = env.ESI_FEATURE_RELEASE_OWNERS?.trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** True when email is listed in ESI_FEATURE_RELEASE_OWNERS (empty env → nobody). */
export function isFeatureReleaseOwner(email: string | null | undefined): boolean {
  if (!email) return false;
  const owners = parseFeatureReleaseOwners();
  if (owners.length === 0) return false;
  return owners.includes(email.trim().toLowerCase());
}

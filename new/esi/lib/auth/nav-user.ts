import type { User } from "@supabase/supabase-js";
import { isAdminEmail } from "@/lib/billing/admin";
import { ownerSlugFromEmail, ownerSlugFromUserMetadata } from "@/lib/utils/slug";
import type { OOOEntitlementsPayload } from "@/lib/ooo/entitlements";

/** JSON shape for landing nav + /api/me */
export type NavUserPayload = {
  ownerHandle: string;
  email: string;
  displayName: string;
  isAdmin?: boolean;
  /** OOO module entitlements for this deployment (integrators + feature gating). */
  ooo_entitlements?: OOOEntitlementsPayload;
};

export function navUserPayloadFromUser(
  user: User,
  oooEntitlements?: OOOEntitlementsPayload
): NavUserPayload {
  const fromMeta = ownerSlugFromUserMetadata(
    user.user_metadata as Record<string, unknown> | undefined
  );
  const ownerHandle = fromMeta !== "user" ? fromMeta : ownerSlugFromEmail(user.email);

  return {
    ownerHandle,
    email: user.email ?? "",
    displayName:
      (user.user_metadata as { name?: string; full_name?: string })?.name ??
      (user.user_metadata as { full_name?: string })?.full_name ??
      user.email ??
      "Account",
    isAdmin: isAdminEmail(user.email),
    ...(oooEntitlements ? { ooo_entitlements: oooEntitlements } : {}),
  };
}

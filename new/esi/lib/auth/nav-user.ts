import type { User } from "@supabase/supabase-js";
import { ownerSlugFromEmail, ownerSlugFromUserMetadata } from "@/lib/utils/slug";

/** JSON shape for landing nav + /api/me */
export type NavUserPayload = {
  ownerHandle: string;
  email: string;
  displayName: string;
};

export function navUserPayloadFromUser(user: User): NavUserPayload {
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
  };
}

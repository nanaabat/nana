import { isAdminEmail, parseAdminEmails } from "@/lib/billing/admin";
import { isDbAdminEmail } from "@/lib/db/team-admins";
import { getCurrentUser } from "@/lib/auth/session";
import type { User } from "@supabase/supabase-js";

/** OG admins from ESI_ADMIN_EMAILS env — can manage team roster. */
export function isOgAdminEmail(email: string | null | undefined): boolean {
  return isAdminEmail(email);
}

export async function isEmailAdmin(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  if (isAdminEmail(email)) return true;
  return isDbAdminEmail(email);
}

export async function getAdminUserOrNull(): Promise<User | null> {
  const user = await getCurrentUser();
  if (!user?.email || !(await isEmailAdmin(user.email))) return null;
  return user;
}

export async function isCurrentUserAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return isEmailAdmin(user?.email);
}

export function configuredOgAdminCount(): number {
  return parseAdminEmails().length;
}

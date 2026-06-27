import { isAdminEmail } from "@/lib/billing/admin";
import { getCurrentUser } from "@/lib/auth/session";
import type { User } from "@supabase/supabase-js";

export async function getAdminUserOrNull(): Promise<User | null> {
  const user = await getCurrentUser();
  if (!user?.email || !isAdminEmail(user.email)) return null;
  return user;
}

export async function isCurrentUserAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return isAdminEmail(user?.email);
}

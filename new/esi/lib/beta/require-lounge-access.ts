import { getCurrentUser } from "@/lib/auth/session";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import type { User } from "@supabase/supabase-js";

export async function getBetaLoungeUserOrNull(): Promise<User | null> {
  const user = await getCurrentUser();
  if (!user?.id) return null;
  const allowed = await isBetaEngineerUser(user.id, user.email);
  return allowed ? user : null;
}

export async function isBetaLoungeStaff(email: string | null | undefined): Promise<boolean> {
  return isEmailAdmin(email);
}

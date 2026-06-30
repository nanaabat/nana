import { redirect } from "next/navigation";
import { authEntryPathForVisitor } from "@/lib/auth/auth-entry";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";

/** Redirect unauthenticated users to signup (new) or sign-in (returning). */
export async function redirectToAuth(next: string): Promise<never> {
  const path = await authEntryPathForVisitor(sanitizeLoginNext(next) ?? next);
  redirect(path);
}

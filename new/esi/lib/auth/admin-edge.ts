import { parseAdminEmails } from "@/lib/billing/admin";

/** Edge-safe OG admin check (ESI_ADMIN_EMAILS only — no DB). */
export function isOgAdminEmailEdge(email: string | null | undefined): boolean {
  if (!email) return false;
  return parseAdminEmails().includes(email.trim().toLowerCase());
}

import { env } from "@/config/env";

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const raw = env.ESI_ADMIN_EMAILS?.trim();
  if (!raw) return false;
  const allowed = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

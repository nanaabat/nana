import {
  accessProfileForSource,
  TEAM_GRANTABLE_CAPABILITIES,
  type AdminCapability,
} from "@/lib/admin/team-access";
import { isOgAdminEmail, getAdminUserOrNull } from "@/lib/auth/require-admin";
import { getTeamAdminCapabilities } from "@/lib/db/team-admins";
import type { User } from "@supabase/supabase-js";
import { jsonError } from "@/lib/api/http-error";
import type { NextResponse } from "next/server";

const TEAM_ALLOWED = new Set<AdminCapability>(TEAM_GRANTABLE_CAPABILITIES);

/** Keep only known capabilities. Empty after sanitize stays empty (deny), never expands to full access. */
function sanitizeTeamCapabilities(raw: string[]): AdminCapability[] {
  const out: AdminCapability[] = [];
  for (const c of raw) {
    if (TEAM_ALLOWED.has(c as AdminCapability)) {
      out.push(c as AdminCapability);
    }
  }
  return out;
}

export async function resolveAdminCapabilities(
  email: string,
): Promise<AdminCapability[]> {
  if (isOgAdminEmail(email)) {
    return accessProfileForSource("env").capabilities;
  }
  const override = await getTeamAdminCapabilities(email);
  // Explicit DB override (including []) must not silently expand to full team defaults.
  if (override !== null) return sanitizeTeamCapabilities(override);
  return accessProfileForSource("db").capabilities;
}

export async function adminHasCapability(
  email: string,
  cap: AdminCapability,
): Promise<boolean> {
  const caps = await resolveAdminCapabilities(email);
  return caps.includes(cap);
}

export type AdminCapabilityGate =
  | { ok: true; admin: User & { email: string }; capabilities: AdminCapability[] }
  | { ok: false; response: NextResponse };

/** Require signed-in admin with a specific capability. */
export async function requireAdminCapability(
  request: Request,
  cap: AdminCapability,
): Promise<AdminCapabilityGate> {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return {
      ok: false,
      response: jsonError(request, 403, {
        code: "forbidden",
        message: "Admin required",
      }),
    };
  }
  const email = admin.email;
  const capabilities = await resolveAdminCapabilities(email);
  if (!capabilities.includes(cap)) {
    return {
      ok: false,
      response: jsonError(request, 403, {
        code: "capability_forbidden",
        message: `Missing capability: ${cap}`,
      }),
    };
  }
  return { ok: true, admin: { ...admin, email }, capabilities };
}

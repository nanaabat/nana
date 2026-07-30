import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import {
  canGosReadVault,
  canGosSealVault,
  getProjectRole,
  type ProjectRole,
} from "@/lib/db/project-access";
import {
  assertGosSheetWithinPlan,
  requireGosWriteAccess,
  type GosAccessDenied,
} from "@/lib/gos/access";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import type { PlanSlug } from "@/types/user";
import type { User } from "@supabase/supabase-js";

export async function parseJsonBody(request: Request): Promise<
  { ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }
> {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    return { ok: true, body };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }),
    };
  }
}

export function gosDeniedResponse(denied: GosAccessDenied): NextResponse {
  return NextResponse.json(
    { error: denied.error, code: denied.code },
    { status: denied.status }
  );
}

export type GosVaultGateOk = {
  ok: true;
  user: User;
  vaultId: string;
  plan: PlanSlug;
  role: ProjectRole;
};

/** Auth + paid GOS + vault Seal role (owner / maintainer / contributor). */
export async function requireGosVaultWriter(vaultIdRaw: string): Promise<
  GosVaultGateOk | { ok: false; response: NextResponse }
> {
  const user = await getCurrentUser();
  const access = await requireGosWriteAccess({ userId: user?.id, email: user?.email });
  if (!access.ok) return { ok: false, response: gosDeniedResponse(access) };
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401 }),
    };
  }

  const vaultId = String(vaultIdRaw || "").trim();
  if (!vaultId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "vault_id is required" }, { status: 400 }),
    };
  }

  // Staff: full GOS access on any vault (do not lock admin behind collaborator ACL).
  if (await isEmailAdmin(user.email)) {
    const role = await getProjectRole(vaultId, user.id);
    return {
      ok: true,
      user,
      vaultId,
      plan: access.plan,
      role: role === "none" ? "owner" : role,
    };
  }

  const role = await getProjectRole(vaultId, user.id);
  if (!canGosSealVault(role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            role === "none"
              ? "Vault not found or you are not a collaborator."
              : "Your vault role cannot Seal (need owner, maintainer, or contributor).",
          code: role === "none" ? "vault_forbidden" : "gos_seal_role_denied",
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user, vaultId, plan: access.plan, role };
}

/**
 * Auth + vault read role (any member including viewer).
 * Pull / tips / materialize do not require a paid GOS subscription (like git clone on an invite).
 * Seal / piece write still uses requireGosVaultWriter (paid + seal role).
 */
export async function requireGosVaultReader(vaultIdRaw: string): Promise<
  GosVaultGateOk | { ok: false; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401 }),
    };
  }

  const vaultId = String(vaultIdRaw || "").trim();
  if (!vaultId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "vault_id is required" }, { status: 400 }),
    };
  }

  const plan = await resolvePlanForUser(user.id, user.email);

  // Staff: read any vault (Admin is not locked out of GOS history).
  if (await isEmailAdmin(user.email)) {
    const role = await getProjectRole(vaultId, user.id);
    return {
      ok: true,
      user,
      vaultId,
      plan,
      role: role === "none" ? "owner" : role,
    };
  }

  const role = await getProjectRole(vaultId, user.id);
  if (!canGosReadVault(role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Vault not found or you are not a collaborator.", code: "vault_forbidden" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user, vaultId, plan, role };
}

export function enforceSheetSize(plan: PlanSlug, totalSize: number): NextResponse | null {
  try {
    assertGosSheetWithinPlan(plan, totalSize);
    return null;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Sheet too large for plan" },
      { status: 400 }
    );
  }
}

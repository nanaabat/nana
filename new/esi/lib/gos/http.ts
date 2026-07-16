import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjectById } from "@/lib/db/projects";
import {
  assertGosSheetWithinPlan,
  requireGosWriteAccess,
  type GosAccessDenied,
} from "@/lib/gos/access";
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

/** Auth + paid GOS write + vault ownership (v1 = owner only). */
export async function requireGosVaultWriter(vaultIdRaw: string): Promise<
  | { ok: true; user: User; vaultId: string; plan: PlanSlug }
  | { ok: false; response: NextResponse }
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

  const project = await getProjectById(vaultId, user.id);
  if (!project) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Vault not found or you are not the owner." },
        { status: 400 }
      ),
    };
  }

  return { ok: true, user, vaultId, plan: access.plan };
}

/** Auth + vault ownership for read (v1 owner only; still blocks anonymous). */
export async function requireGosVaultReader(vaultIdRaw: string): Promise<
  | { ok: true; user: User; vaultId: string; plan: PlanSlug }
  | { ok: false; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401 }),
    };
  }
  // Read of own Seals requires paid too for CAD IP (same as write in v1 product stance).
  const access = await requireGosWriteAccess({ userId: user.id, email: user.email });
  if (!access.ok) return { ok: false, response: gosDeniedResponse(access) };

  const vaultId = String(vaultIdRaw || "").trim();
  if (!vaultId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "vault_id is required" }, { status: 400 }),
    };
  }
  const project = await getProjectById(vaultId, user.id);
  if (!project) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Vault not found or you are not the owner." },
        { status: 400 }
      ),
    };
  }
  return { ok: true, user, vaultId, plan: access.plan };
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

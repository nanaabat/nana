import { NextResponse } from "next/server";
import { patchScimUser } from "@/lib/db/customer-directory";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { findEnterpriseByDirectoryToken, writeTeamAudit } from "@/lib/db/customer-enterprises";

function tokenOf(request: Request): string {
  return (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const company = await findEnterpriseByDirectoryToken(tokenOf(request));
  if (!company) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return NextResponse.json({ detail: "unavailable" }, { status: 503 });
  const { data } = await admin.from("customer_team_members").select("id, email, role, team_id").eq("id", id).maybeSingle();
  const row = data as { id: string; email: string; role: string; team_id: string } | null;
  if (!row || row.role === "owner") return NextResponse.json({ detail: "Not found" }, { status: 404 });
  const { error } = await admin.from("customer_team_members").delete().eq("id", row.id);
  if (error) return NextResponse.json({ detail: error.message }, { status: 400 });
  await writeTeamAudit({
    enterpriseId: company.id,
    teamId: row.team_id,
    actorId: company.billing_user_id,
    action: "directory.scim.remove",
    detail: row.email,
  });
  return new NextResponse(null, { status: 204 });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const company = await findEnterpriseByDirectoryToken(tokenOf(request));
  if (!company) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const patched = await patchScimUser({ id, domain: company.email_domain, body });
  if (!patched.ok) return NextResponse.json({ detail: patched.message }, { status: patched.status });
  await writeTeamAudit({
    enterpriseId: company.id,
    teamId: company.directory_team_id,
    actorId: company.billing_user_id,
    action: "directory.scim.user",
    detail: patched.user.userName,
  });
  return NextResponse.json(patched.user);
}

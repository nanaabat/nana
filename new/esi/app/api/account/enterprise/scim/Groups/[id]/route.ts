import { NextResponse } from "next/server";
import { deleteScimGroup, patchScimGroup } from "@/lib/db/customer-directory";
import { findEnterpriseByDirectoryToken, writeTeamAudit } from "@/lib/db/customer-enterprises";

function tokenOf(request: Request): string {
  return (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const company = await findEnterpriseByDirectoryToken(tokenOf(request));
  if (!company) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as {
    Operations?: { op?: string; path?: string; value?: unknown }[];
  };
  const patched = await patchScimGroup({
    enterpriseId: company.id,
    groupId: id,
    operations: body.Operations ?? [],
  });
  if (!patched.ok) return NextResponse.json({ detail: patched.message }, { status: patched.status });
  await writeTeamAudit({
    enterpriseId: company.id,
    teamId: company.directory_team_id,
    actorId: company.billing_user_id,
    action: "directory.group",
    detail: id,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const company = await findEnterpriseByDirectoryToken(tokenOf(request));
  if (!company) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const removed = await deleteScimGroup({ enterpriseId: company.id, groupId: id });
  if (!removed.ok) return NextResponse.json({ detail: removed.message }, { status: removed.status });
  return new NextResponse(null, { status: 204 });
}

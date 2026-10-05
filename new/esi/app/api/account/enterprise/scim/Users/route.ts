import { NextResponse } from "next/server";
import { createScimUser, listScimUsers } from "@/lib/db/customer-directory";
import { findEnterpriseByDirectoryToken, writeTeamAudit } from "@/lib/db/customer-enterprises";

function tokenOf(request: Request): string {
  const header = request.headers.get("authorization") || "";
  return header.replace(/^Bearer\s+/i, "").trim();
}

export async function GET(request: Request) {
  const company = await findEnterpriseByDirectoryToken(tokenOf(request));
  if (!company?.directory_team_id) return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], detail: "Unauthorized" }, { status: 401 });
  const Resources = await listScimUsers(company.directory_team_id);
  return NextResponse.json({
    schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
    totalResults: Resources.length,
    Resources,
  });
}

export async function POST(request: Request) {
  const company = await findEnterpriseByDirectoryToken(tokenOf(request));
  if (!company?.directory_team_id) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const created = await createScimUser({ teamId: company.directory_team_id, domain: company.email_domain, body });
  if (!created.ok) return NextResponse.json({ detail: created.message }, { status: 400 });
  await writeTeamAudit({
    enterpriseId: company.id,
    teamId: company.directory_team_id,
    actorId: company.billing_user_id,
    action: "directory.scim",
    detail: created.user.userName,
  });
  return NextResponse.json(created.user, { status: 201 });
}

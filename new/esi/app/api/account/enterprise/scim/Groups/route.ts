import { NextResponse } from "next/server";
import { createScimGroup, listScimGroups } from "@/lib/db/customer-directory";
import { findEnterpriseByDirectoryToken, writeTeamAudit } from "@/lib/db/customer-enterprises";

function tokenOf(request: Request): string {
  return (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
}

export async function GET(request: Request) {
  const company = await findEnterpriseByDirectoryToken(tokenOf(request));
  if (!company) return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], detail: "Unauthorized" }, { status: 401 });
  const Resources = await listScimGroups(company.id);
  return NextResponse.json({
    schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
    totalResults: Resources.length,
    Resources,
  });
}

export async function POST(request: Request) {
  const company = await findEnterpriseByDirectoryToken(tokenOf(request));
  if (!company) return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as {
    displayName?: string;
    externalId?: string;
    members?: { value?: string }[];
  };
  const created = await createScimGroup({ enterpriseId: company.id, body });
  if (!created.ok) return NextResponse.json({ detail: created.message }, { status: 400 });
  await writeTeamAudit({
    enterpriseId: company.id,
    teamId: company.directory_team_id,
    actorId: company.billing_user_id,
    action: "directory.group",
    detail: created.group.displayName,
  });
  return NextResponse.json(created.group, { status: 201 });
}

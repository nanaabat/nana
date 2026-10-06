import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listTeamAudit } from "@/lib/db/customer-enterprises";
import { auditCsv } from "@/lib/teams/enterprise";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await listTeamAudit({ userId: user.id });
  return new NextResponse(auditCsv(rows), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=company-audit.csv",
    },
  });
}

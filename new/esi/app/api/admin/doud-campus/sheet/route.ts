import { requireAdminCapability } from "@/lib/auth/require-capability";
import { recordAdminAccessEvent } from "@/lib/db/admin-access-events";
import { fetchDoudCampusUsage } from "@/lib/db/doud-campus-usage";
import { campusUsageCsv } from "@/lib/doud-campus/usage-reading";
import { after } from "next/server";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "app_analytics");
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  const data = await fetchDoudCampusUsage();
  const csv = campusUsageCsv(data);
  after(() => {
    void recordAdminAccessEvent({
      actorEmail: admin.email,
      actorUserId: admin.id,
      action: "download_doud_campus_sheet",
      resource: "doud_campus",
      meta: { rows: data.douds.length },
    });
  });
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="doud-campus-usage.csv"',
      "Cache-Control": "no-store",
    },
  });
}

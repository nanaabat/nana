import { jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { listDoudAiUsers } from "@/lib/db/doud-ai-users";
import { recordAdminAccessEvent } from "@/lib/db/admin-access-events";
import { after } from "next/server";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "app_analytics");
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  const payload = await listDoudAiUsers();
  after(() => {
    void recordAdminAccessEvent({
      actorEmail: admin.email,
      actorUserId: admin.id,
      action: "view_doud_ai",
      resource: "doud_ai",
      meta: { count: payload.users.length },
    });
  });
  return jsonOk(request, { ok: true, ...payload });
}

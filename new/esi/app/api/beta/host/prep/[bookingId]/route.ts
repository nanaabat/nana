import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { updateBookingPrep, isSchedulerHost } from "@/lib/beta/host-calendar";
import type { PrepChecklistItem } from "@/lib/beta/host-prep-templates";

type RouteContext = { params: Promise<{ bookingId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin access required" });
  }

  if (!isSchedulerHost(admin.email)) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Add your email to ESI_BETA_SCHEDULER_HOSTS for host calendar access",
    });
  }

  const { bookingId } = await context.params;
  let body: { checklist?: PrepChecklistItem[]; host_notes?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    await updateBookingPrep({
      bookingId,
      hostEmail: admin.email,
      checklist: body.checklist,
      host_notes: body.host_notes,
    });
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 400, {
      code: "update_failed",
      message: e instanceof Error ? e.message : "Update failed",
    });
  }
}

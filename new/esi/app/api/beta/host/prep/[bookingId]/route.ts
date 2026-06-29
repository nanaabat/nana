import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { updateBookingPrep } from "@/lib/beta/host-calendar";
import { isSchedulerHost } from "@/lib/beta/host-calendar";
import type { PrepChecklistItem } from "@/lib/beta/host-prep-templates";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";

type RouteContext = { params: Promise<{ bookingId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Access required" });
  }

  const isStaff = await isEmailAdmin(user.email);
  const isHost = isSchedulerHost(user.email);
  if (!isStaff && !isHost) {
    return jsonError(request, 403, { code: "forbidden", message: "Team lead access required" });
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
      hostEmail: user.email,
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

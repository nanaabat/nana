import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  fetchHostCalendar,
  getOrCreateHostCalendarToken,
  isSchedulerHost,
} from "@/lib/beta/host-calendar";
import { env } from "@/config/env";

export async function GET(request: Request) {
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

  try {
    const events = await fetchHostCalendar(admin.email);
    const token = await getOrCreateHostCalendarToken(admin.email);
    const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const icsUrl = token ? `${base}/api/beta/calendar/feed?token=${token}` : null;

    return jsonOk(request, { events, ics_url: icsUrl, host_email: admin.email });
  } catch (e) {
    return jsonError(request, 500, {
      code: "calendar_load_failed",
      message: e instanceof Error ? e.message : "Could not load host calendar",
    });
  }
}

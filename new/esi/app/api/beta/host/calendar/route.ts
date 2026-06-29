import { NextResponse } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import {
  buildHostIcsFeed,
  fetchHostCalendar,
  getOrCreateHostCalendarToken,
  isSchedulerHost,
} from "@/lib/beta/host-calendar";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { env } from "@/config/env";

export async function GET(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Access required" });
  }

  const isStaff = await isEmailAdmin(user.email);
  const isHost = isSchedulerHost(user.email);
  if (!isStaff && !isHost) {
    return jsonError(request, 403, { code: "forbidden", message: "Team lead access required" });
  }

  const events = await fetchHostCalendar(user.email);
  const token = await getOrCreateHostCalendarToken(user.email);
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const icsUrl = token ? `${base}/api/beta/calendar/feed?token=${token}` : null;

  return jsonOk(request, { events, ics_url: icsUrl, host_email: user.email });
}

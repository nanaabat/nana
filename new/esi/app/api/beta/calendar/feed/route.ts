import { NextResponse } from "next/server";
import {
  buildHostIcsFeed,
  fetchHostCalendar,
  resolveHostFromCalendarToken,
} from "@/lib/beta/host-calendar";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim();
  if (!token) {
    return new NextResponse("token required", { status: 400 });
  }

  const hostEmail = await resolveHostFromCalendarToken(token);
  if (!hostEmail) {
    return new NextResponse("invalid token", { status: 404 });
  }

  const events = await fetchHostCalendar(hostEmail);
  const ics = buildHostIcsFeed(events, hostEmail);

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="esi-beta-host.ics"',
      "Cache-Control": "private, max-age=300",
    },
  });
}

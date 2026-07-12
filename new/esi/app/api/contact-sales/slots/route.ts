import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getSalesInquiryByToken } from "@/lib/db/sales-inquiries";
import { getIntroBookingById } from "@/lib/db/beta-intro-bookings";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import { listOpenSlots } from "@/lib/scheduling/slot-service";
import { toPublicSlots } from "@/lib/scheduling/public-slot-view";

export async function GET(request: Request) {
  if (!isBetaIntroSchedulerConfigured()) {
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Scheduling is not configured yet",
    });
  }

  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() ?? "";
  if (!token) {
    return jsonError(request, 400, { code: "missing_token", message: "Booking token required" });
  }

  const inquiry = await getSalesInquiryByToken(token);
  if (!inquiry) {
    return jsonError(request, 404, { code: "not_found", message: "Inquiry not found" });
  }

  if (inquiry.status === "booked" && inquiry.booking_id) {
    const booking = await getIntroBookingById(inquiry.booking_id);
    return jsonOk(request, {
      slots: [],
      inquiry: {
        id: inquiry.id,
        email: inquiry.email,
        company: inquiry.company,
        topic: inquiry.topic,
        status: inquiry.status,
      },
      booking: booking
        ? {
            id: booking.id,
            startsAt: booking.starts_at,
            endsAt: booking.ends_at,
            hostName: "Esi Team",
          }
        : null,
    });
  }

  if (inquiry.status === "declined" || inquiry.status === "closed") {
    return jsonError(request, 410, {
      code: "inquiry_closed",
      message: "This inquiry is no longer open for booking",
    });
  }

  try {
    const open = await listOpenSlots({ startOffsetDays: 0, horizonDays: 21 });
    if (!open.ok) {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Scheduling is not configured yet",
      });
    }

    return jsonOk(request, {
      slots: toPublicSlots(open.slots),
      inquiry: {
        id: inquiry.id,
        email: inquiry.email,
        company: inquiry.company,
        topic: inquiry.topic,
        status: inquiry.status,
      },
      booking: null,
    });
  } catch (err) {
    console.error("[contact-sales/slots] failed:", err);
    return jsonError(request, 500, {
      code: "server_error",
      message: "Could not load open times",
    });
  }
}

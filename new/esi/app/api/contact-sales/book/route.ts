import { after } from "next/server";
import { jsonError, jsonOk, getOrCreateRequestId } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { logBookingEvent } from "@/lib/api/log-api-failure";
import {
  attachSalesDemoBooking,
  getSalesInquiryByToken,
} from "@/lib/db/sales-inquiries";
import { sendContactSalesDemoInvite } from "@/lib/email/send-contact-sales-received";
import { sendBetaIntroBookingNotify } from "@/lib/email/send-beta-intro-booking-notify";
import { isResendConfigured } from "@/lib/email/resend";
import { isContactSalesTopicId } from "@/lib/contact-sales/contact-sales-content";
import { confirmSlotOnSubmit } from "@/lib/scheduling/slot-service";

export const maxDuration = 60;

export const POST = withApiHandler("contact-sales/book", async (request) => {
  let body: { token?: string; startsAt?: string; bookingId?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const token = body.token?.trim() ?? "";
  const startsAt = body.startsAt?.trim() ?? "";
  const bookingId = body.bookingId?.trim() ?? "";
  const requestId = getOrCreateRequestId(request);

  if (!token || (!startsAt && !bookingId)) {
    return jsonError(request, 400, {
      code: "missing_fields",
      message: "token and startsAt are required",
    });
  }

  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "contact-sales-book",
      ipMaxPerMinute: 20,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many booking attempts. Wait a minute and try again.",
    });
  }

  const inquiry = await getSalesInquiryByToken(token);
  if (!inquiry) {
    return jsonError(request, 404, { code: "not_found", message: "Inquiry not found" });
  }

  if (inquiry.status === "declined" || inquiry.status === "closed") {
    return jsonError(request, 410, {
      code: "inquiry_closed",
      message: "This inquiry is no longer open for booking",
    });
  }

  if (inquiry.booking_id || inquiry.status === "booked") {
    return jsonError(request, 409, {
      code: "already_booked",
      message: "A demo is already booked for this inquiry",
    });
  }

  const booked = await confirmSlotOnSubmit({
    applicantEmail: inquiry.email,
    bookingId: bookingId || null,
    startsAt: startsAt || null,
    bookingKind: "sales_demo",
  });

  if (!booked.ok) {
    logBookingEvent({
      route: "contact-sales/book",
      event: "confirm_rejected",
      requestId,
      code: booked.reason,
      extra: { inquiryId: inquiry.id },
    });
    return jsonError(request, booked.reason === "not_configured" ? 503 : 409, {
      code: booked.reason,
      message:
        booked.reason === "slot_unavailable"
          ? "That time was just taken or the hold expired. Pick another open slot."
          : booked.reason === "kickoff_required"
            ? "Pick a time slot first."
            : "Scheduling is not configured yet",
    });
  }

  const attached = await attachSalesDemoBooking({
    inquiryId: inquiry.id,
    bookingId: booked.booking.id,
  });
  if (!attached.ok) {
    logBookingEvent({
      route: "contact-sales/book",
      event: "attach_failed",
      requestId,
      code: attached.reason,
      extra: { inquiryId: inquiry.id, bookingId: booked.booking.id },
    });
    return jsonError(request, 502, {
      code: "attach_failed",
      message: "Booked the time but could not link it to your enquiry. Contact us.",
    });
  }

  logBookingEvent({
    route: "contact-sales/book",
    event: "confirmed",
    requestId,
    extra: {
      inquiryId: inquiry.id,
      bookingId: booked.booking.id,
    },
  });

  if (isResendConfigured()) {
    const topic = isContactSalesTopicId(inquiry.topic) ? inquiry.topic : "other";
    const booking = booked.booking;
    after(async () => {
      try {
        const invite = await sendContactSalesDemoInvite({
          email: inquiry.email,
          company: inquiry.company,
          topic,
          startsAt: booking.startsAt,
          endsAt: booking.endsAt,
          bookingId: booking.id,
        });
        if (!invite.ok) {
          console.error("[contact-sales/book] invite failed", invite.reason, invite.detail);
        }
      } catch (e) {
        console.error("[contact-sales/book] invite threw", e);
      }

      try {
        const admin = await sendBetaIntroBookingNotify({
          applicantEmail: inquiry.email,
          startsAt: booking.startsAt,
          endsAt: booking.endsAt,
          hostEmail: booking.hostEmail,
          bookingId: booking.id,
          kindLabel: "Sales demo",
        });
        if (!admin.ok) {
          console.error("[contact-sales/book] admin notify failed", admin.reason);
        }
      } catch (e) {
        console.error("[contact-sales/book] admin notify threw", e);
      }
    });
  }

  return jsonOk(request, {
    ok: true,
    bookingId: booked.booking.id,
    startsAt: booked.booking.startsAt,
    endsAt: booked.booking.endsAt,
    notifications_queued: true,
  });
});

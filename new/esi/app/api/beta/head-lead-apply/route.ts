import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { env } from "@/config/env";
import { insertHeadLeadApplication } from "@/lib/db/head-lead-applications";
import { confirmIntroBookingOnSubmit } from "@/lib/db/beta-intro-bookings";
import { isResendConfigured } from "@/lib/email/resend";
import { sendHeadLeadApplicationNotify } from "@/lib/email/send-head-lead-application-notify";
import { sendHeadLeadApplicationReceivedEmail } from "@/lib/email/send-head-lead-application-received";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";

export const maxDuration = 60;

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function formatSlot(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

export async function POST(request: Request) {
  let body: {
    name?: string;
    email?: string;
    cityTimezone?: string;
    portfolioUrl?: string;
    whyYou?: string;
    networks?: string;
    bookingId?: string;
    startsAt?: string;
    commitSixMonths?: boolean;
    understandCompAfterCommit?: boolean;
  };

  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const name = body.name?.trim() ?? "";
  const email = (body.email?.trim() ?? "").toLowerCase();
  const cityTimezone = body.cityTimezone?.trim() ?? "";
  const portfolioUrl = body.portfolioUrl?.trim() ?? "";
  const whyYou = body.whyYou?.trim() ?? "";
  const networks = body.networks?.trim() ?? "";
  const bookingId = body.bookingId?.trim() ?? "";
  const startsAt = body.startsAt?.trim() ?? "";
  const commitSixMonths = body.commitSixMonths === true;
  const understandCompAfterCommit = body.understandCompAfterCommit === true;

  if (!name || !isValidEmail(email)) {
    return jsonError(request, 400, {
      code: "invalid_contact",
      message: "Name and a valid email are required",
    });
  }
  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "head-lead-apply",
      ipMaxPerMinute: 8,
      emailMaxPerMinute: 3,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many applications from this network. Try again shortly.",
    });
  }
  if (!bookingId && !startsAt) {
    return jsonError(request, 400, {
      code: "screening_required",
      message: "Pick a screening call time before sending your application",
    });
  }
  if (whyYou.length < 20) {
    return jsonError(request, 400, {
      code: "why_too_short",
      message: "Tell us a bit more about why you (at least a few sentences)",
    });
  }
  if (networks.length < 10) {
    return jsonError(request, 400, {
      code: "networks_too_short",
      message: "Describe the networks you can reach",
    });
  }
  if (!commitSixMonths || !understandCompAfterCommit) {
    return jsonError(request, 400, {
      code: "commitment_required",
      message: "Confirm the commitment checkboxes before submitting",
    });
  }

  const booked = await confirmIntroBookingOnSubmit({
    applicantEmail: email,
    bookingId: bookingId || null,
    startsAt: startsAt || null,
    bookingKind: "head_lead_screen",
  });
  if (!booked.ok) {
    if (booked.reason === "slot_unavailable") {
      return jsonError(request, 409, {
        code: "slot_unavailable",
        message: "That screening time was just taken. Pick another slot and submit again.",
      });
    }
    if (booked.reason === "booking_email_mismatch") {
      return jsonError(request, 400, {
        code: "booking_email_mismatch",
        message: "This screening booking does not match your email",
      });
    }
    if (booked.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Applications are not configured yet. Please try again later.",
      });
    }
    return jsonError(request, 400, {
      code: "invalid_booking",
      message: "Screening booking not found. Pick a time again.",
    });
  }
  const booking = booked.booking;

  const inserted = await insertHeadLeadApplication({
    name,
    email,
    cityTimezone,
    portfolioUrl,
    whyYou,
    networks,
    commitSixMonths,
    understandCompAfterCommit,
    screeningBookingId: booking.id,
    screeningStartsAt: booking.starts_at,
    screeningHostEmail: booking.host_email,
  });

  if (!inserted.ok) {
    if (inserted.reason === "not_configured") {
      return jsonError(request, 503, {
        code: "not_configured",
        message: "Applications are not configured yet. Please try again later.",
      });
    }
    if (inserted.reason === "duplicate") {
      return jsonError(request, 409, {
        code: "already_applied",
        message: "An open Head Lead application already exists for this email.",
      });
    }
    return jsonError(request, 502, {
      code: "db_error",
      message: "Could not save application. Please try again.",
    });
  }

  after(async () => {
    if (!isResendConfigured()) return;
    try {
      await sendHeadLeadApplicationNotify({
        name,
        email,
        cityTimezone,
        portfolioUrl,
        whyYou,
        networks,
        applicationId: inserted.id,
        screeningStartsAt: booking.starts_at,
        screeningHostName: hostDisplayName(booking.host_email),
      });
      const received = await sendHeadLeadApplicationReceivedEmail({
        name,
        email,
        screeningLabel: formatSlot(booking.starts_at),
      });
      if (!received.ok) {
        console.error("[head-lead-apply] thank-you failed", received.reason, received.detail);
      }
    } catch (err) {
      console.error("[head-lead-apply] background notify failed", err);
    }
  });

  return jsonOk(request, {
    ok: true,
    id: inserted.id,
    bookingId: booking.id,
    notifications_queued: true,
  });
}
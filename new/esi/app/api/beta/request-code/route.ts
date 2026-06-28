import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { insertBetaCodeRequest } from "@/lib/db/beta-code-requests";
import { getIntroBookingById } from "@/lib/db/beta-intro-bookings";
import { sendBetaApplicationNotify } from "@/lib/email/send-beta-application-notify";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";

export async function POST(request: Request) {
  let body: {
    email?: string;
    bookingId?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const user = await getCurrentUser();
  const email = (body.email?.trim() || user?.email || "").toLowerCase();
  if (!email) {
    return jsonError(request, 400, {
      code: "email_required",
      message: "Email is required",
    });
  }

  const bookingId = body.bookingId?.trim();
  if (!bookingId) {
    return jsonError(request, 400, {
      code: "intro_call_required",
      message: "Book your intro call before sending your application",
    });
  }

  const booking = await getIntroBookingById(bookingId);
  if (!booking || booking.status !== "confirmed") {
    return jsonError(request, 400, {
      code: "invalid_booking",
      message: "Intro call booking not found — pick a time again",
    });
  }

  if (booking.applicant_email.toLowerCase() !== email) {
    return jsonError(request, 400, {
      code: "booking_email_mismatch",
      message: "This intro call booking does not match your email",
    });
  }

  const result = await insertBetaCodeRequest({
    email,
    userId: user?.id,
    introCallBookedAt: booking.starts_at,
    introBookingId: booking.id,
    introHostEmail: booking.host_email,
  });

  if (!result.ok) {
    if (result.reason === "duplicate") {
      return jsonOk(request, { ok: true, already_registered: true });
    }
    return jsonError(request, 503, {
      code: "not_configured",
      message: "Beta requests are not configured yet — add SUPABASE_SERVICE_ROLE_KEY on the server",
    });
  }

  const notify = await sendBetaApplicationNotify({
    applicantEmail: email,
    introCallBookedAt: booking.starts_at,
    introHostEmail: booking.host_email,
    introHostName: hostDisplayName(booking.host_email),
  });

  return jsonOk(request, {
    ok: true,
    admin_notified: notify.ok,
  });
}

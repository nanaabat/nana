import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { sendBetaApplicationReceivedEmail } from "@/lib/email/send-beta-application-received";
import { sendJoinBetaZoomInvite } from "@/lib/email/send-join-beta-zoom-invite";
import { resolveGreetingFirstName } from "@/lib/email/resolve-greeting-name";
import { isResendConfigured } from "@/lib/email/resend";

export type ApplicantOnboardingEmailInput = {
  name?: string | null;
  email: string;
  phone?: string | null;
  kickoffStartsAt?: string | null;
  kickoffEndsAt?: string | null;
  bookingId?: string | null;
};

/**
 * Always attempt thank-you + Zoom (when a slot exists).
 * Zoom join URL is also embedded in the thank-you so one failure does not leave them empty-handed.
 */
export async function sendApplicantOnboardingEmails(input: ApplicantOnboardingEmailInput) {
  if (!isResendConfigured()) {
    console.error("[applicant-emails] Resend not configured (ESI_RESEND_API_KEY / ESI_EMAIL_FROM)");
    return {
      receivedSent: false,
      zoomInviteSent: false,
      reason: "not_configured" as const,
    };
  }

  const firstName = await resolveGreetingFirstName({
    name: input.name,
    email: input.email,
  });
  // Prefer full form/account name on the calendar invite; greeting still uses first name.
  const calendarName = input.name?.trim() || firstName;

  const hasSlot = Boolean(input.kickoffStartsAt && input.kickoffEndsAt && input.bookingId);

  const received = await sendBetaApplicationReceivedEmail({
    name: firstName,
    email: input.email,
    kickoffStartsAt: input.kickoffStartsAt,
    includeZoomLink: true,
  });
  if (!received.ok) {
    console.error("[applicant-emails] thank-you failed", received.reason, received.detail);
  }

  let zoomInviteSent = false;
  if (hasSlot) {
    const zoom = await sendJoinBetaZoomInvite({
      name: calendarName,
      email: input.email,
      phone: input.phone,
      kickoffStartsAt: input.kickoffStartsAt!,
      kickoffEndsAt: input.kickoffEndsAt!,
      bookingId: input.bookingId!,
    });
    zoomInviteSent = zoom.ok;
    if (!zoom.ok) {
      console.error("[applicant-emails] zoom invite failed", zoom.reason, zoom.detail);
    }
  }

  return {
    receivedSent: received.ok,
    zoomInviteSent,
    zoomJoinUrl: ESI_BETA_ZOOM.joinUrl,
    reason: received.ok || zoomInviteSent ? ("ok" as const) : ("send_failed" as const),
  };
}

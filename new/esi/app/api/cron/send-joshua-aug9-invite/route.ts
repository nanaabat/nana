import { jsonError, jsonOk } from "@/lib/api/http-error";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { verifyCronSecret } from "@/lib/issues/form-token";
import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import { buildKickoffIcs } from "@/lib/scheduling/kickoff-ics";

export const maxDuration = 60;

const TO = "joshlwaniko@gmail.com";
const NAME = "Joshua Lwaniko";
const FIRST = "Joshua";
const BOOKING_ID = "449823fa-7514-4729-86de-b3cafe10db30";
const STARTS_ISO = "2026-08-09T14:00:00.000Z";
const ENDS_ISO = "2026-08-09T16:00:00.000Z";
const DURATION_MIN = 120;

function formatWhenEt(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
    timeZoneName: "short",
  });
}

/**
 * Temporary one-off: send Joshua Lwaniko Aug 9 meeting invite (Zoom + ICS).
 * Delete after use.
 */
export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  if (!verifyCronSecret(request)) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Invalid cron secret",
    });
  }

  if (!isResendConfigured()) {
    return jsonError(request, 503, {
      code: "email_not_configured",
      message: "Resend is not configured on this host",
    });
  }

  const whenEt = formatWhenEt(STARTS_ISO);
  const z = ESI_BETA_ZOOM;
  const subject = `Meeting with Esi · Sunday, August 9 · 10:00 AM-12:00 PM ET`;
  const text = `Hi ${FIRST},

You're invited to meet with Esi.

When: ${whenEt} (${DURATION_MIN} minutes)
Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

A calendar invite (.ics) is attached. Open it to add this meeting.

Please reply if you need to reschedule.

See you then,
Esi`;

  const html = `<p>Hi ${FIRST},</p>
<p>You're invited to meet with <strong>Esi</strong>.</p>
<p><strong>When:</strong> ${whenEt} (${DURATION_MIN} min)</p>
<p><a href="${z.joinUrl}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;text-decoration:none;border-radius:6px;">Join Zoom Meeting</a></p>
<p><strong>Meeting ID:</strong> ${z.meetingIdDisplay}</p>
<p style="color:#666;font-size:14px;">A calendar file is attached. Open it to add this meeting to your calendar.</p>
<p style="color:#666;font-size:14px;">Please reply if you need to reschedule.</p>
<p>See you then,<br/>Esi</p>`;

  const ics = buildKickoffIcs({
    uid: BOOKING_ID,
    name: NAME,
    email: TO,
    startsAt: STARTS_ISO,
    endsAt: ENDS_ISO,
  });

  const sent = await sendResendEmail({
    to: [TO],
    subject,
    text,
    html,
    replyTo: "admin@tryesi.com",
    attachments: [
      {
        filename: "esi-meeting-aug9.ics",
        content: Buffer.from(ics, "utf8").toString("base64"),
      },
    ],
  });

  if (!sent.ok) {
    return jsonError(request, 502, {
      code: "send_failed",
      message: sent.detail || sent.reason,
    });
  }

  return jsonOk(request, {
    ok: true,
    to: TO,
    when_et: whenEt,
    booking_id: BOOKING_ID,
    resend_id: sent.id,
    zoom: z.joinUrl,
  });
}

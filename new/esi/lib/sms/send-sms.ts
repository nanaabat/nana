import { env } from "@/config/env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";

export type SmsSendResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "invalid_phone" | "send_failed"; detail?: string };

export function isTwilioSmsConfigured(): boolean {
  return Boolean(
    env.ESI_TWILIO_ACCOUNT_SID?.trim() &&
      env.ESI_TWILIO_AUTH_TOKEN?.trim() &&
      env.ESI_TWILIO_FROM_NUMBER?.trim(),
  );
}

/** Normalize to E.164. Prefer already-composed +numbers; else assume US 10-digit. */
export function toE164(phone: string): string | null {
  const trimmed = phone.trim();
  if (trimmed.startsWith("+")) {
    const digits = trimmed.slice(1).replace(/\D/g, "");
    if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
    return null;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

export async function sendSms(input: {
  to: string;
  body: string;
}): Promise<SmsSendResult> {
  if (!isTwilioSmsConfigured()) {
    return { ok: false, reason: "not_configured" };
  }
  const to = toE164(input.to);
  if (!to) return { ok: false, reason: "invalid_phone" };

  const sid = env.ESI_TWILIO_ACCOUNT_SID.trim();
  const token = env.ESI_TWILIO_AUTH_TOKEN.trim();
  const from = env.ESI_TWILIO_FROM_NUMBER.trim();
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");

  const params = new URLSearchParams({
    To: to,
    From: from,
    Body: input.body.slice(0, 1500),
  });

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return { ok: false, reason: "send_failed", detail: detail.slice(0, 400) };
  }

  const payload = (await res.json()) as { sid?: string };
  return { ok: true, id: payload.sid ?? "sent" };
}

export async function sendBetaZoomReminderSms(input: {
  to: string;
  kickoffLabel: string;
}): Promise<SmsSendResult> {
  const body = `Esi Beta kickoff ${input.kickoffLabel} ET. Join Zoom: ${ESI_BETA_ZOOM.joinUrl} (ID ${ESI_BETA_ZOOM.meetingIdDisplay})`;
  return sendSms({ to: input.to, body });
}

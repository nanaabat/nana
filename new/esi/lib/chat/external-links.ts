import { env } from "@/config/env";

export type ChatExternalLinks = {
  video_meet_url: string;
  whatsapp_url: string | null;
  imessage_url: string | null;
};

function digitsOnly(e164: string): string {
  return e164.replace(/\D/g, "");
}

export function defaultVideoMeetUrl(): string {
  const configured = env.ESI_CHAT_VIDEO_MEET_URL?.trim();
  if (configured) return configured;
  return "https://meet.google.com/new";
}

export function whatsAppUrl(text: string): string | null {
  const raw = env.ESI_CHAT_WHATSAPP_E164?.trim();
  if (!raw) return null;
  const phone = digitsOnly(raw);
  if (!phone) return null;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

/** Opens Messages/iMessage on Apple devices; SMS elsewhere. */
export function iMessageUrl(text: string): string | null {
  const raw = env.ESI_CHAT_SMS_E164?.trim() || env.ESI_CHAT_WHATSAPP_E164?.trim();
  if (!raw) return null;
  const phone = digitsOnly(raw);
  if (!phone) return null;
  return `sms:+${phone}?body=${encodeURIComponent(text)}`;
}

export function chatExternalLinks(channelLabel: string, context: "lounge" | "team"): ChatExternalLinks {
  const place = context === "team" ? "Esi team chat" : "Esi Beta Lounge";
  const text = `Hi — I'm in ${place} (#${channelLabel}) and wanted to connect.`;
  return {
    video_meet_url: defaultVideoMeetUrl(),
    whatsapp_url: whatsAppUrl(text),
    imessage_url: iMessageUrl(text),
  };
}

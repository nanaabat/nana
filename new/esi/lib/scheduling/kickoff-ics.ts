import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import { getConfiguredFromEmail } from "@/lib/email/resend";

function icsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function icsEscape(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildKickoffIcs(input: {
  uid: string;
  name: string;
  email: string;
  startsAt: string;
  endsAt: string;
}): string {
  const summary = ESI_BETA_ZOOM.topic;
  const description = [
    "Esi is inviting you to your scheduled Zoom kickoff.",
    "",
    `Topic: ${ESI_BETA_ZOOM.topic}`,
    `Join Zoom Meeting: ${ESI_BETA_ZOOM.joinUrl}`,
    `Meeting ID: ${ESI_BETA_ZOOM.meetingIdDisplay}`,
    "",
    "One tap mobile:",
    ...ESI_BETA_ZOOM.oneTap,
    "",
    `Join by SIP: ${ESI_BETA_ZOOM.sip}`,
    `Meeting chat: ${ESI_BETA_ZOOM.chatUrl}`,
  ].join("\n");
  const organizer = getConfiguredFromEmail();

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Esi//Beta Kickoff//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${input.uid}@tryesi.com`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(input.startsAt)}`,
    `DTEND:${icsDate(input.endsAt)}`,
    `SUMMARY:${icsEscape(summary)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    `LOCATION:${icsEscape(ESI_BETA_ZOOM.joinUrl)}`,
    `URL:${ESI_BETA_ZOOM.joinUrl}`,
    ...(organizer ? [`ORGANIZER;CN=Esi:mailto:${organizer}`] : []),
    `ATTENDEE;CN=${icsEscape(input.name)};RSVP=TRUE:mailto:${input.email}`,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

import { env } from "@/config/env";
import { calendarMailbox, mailboxDomain, productReplyTo } from "@/lib/config/doud-domain-env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import {
  contactSalesTopicLabel,
  type ContactSalesTopicId,
} from "@/lib/contact-sales/contact-sales-content";
import { emailCta, escHtml, renderEsiEmail, withEmailSocialText } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type ContactSalesReceivedInput = {
  email: string;
  company?: string;
  topic: ContactSalesTopicId;
  earliestSlots: { startsAt: string; label: string }[];
  scheduleUrl: string;
};

/** Thank-you + earliest open demo slots after contact-sales submit. */
export async function sendContactSalesReceivedEmail(input: ContactSalesReceivedInput) {
  const topicLabel = contactSalesTopicLabel(input.topic);
  const slotsText = input.earliestSlots.length
    ? input.earliestSlots.map((s) => `- ${s.label} ET`).join("\n")
    : "- (no open slots right now; we will follow up with times)";

  const subject = `We received your Esi enquiry · ${topicLabel}`;
  const text = withEmailSocialText(`Hi,

Thanks for reaching out about ${topicLabel}. We received your message${
    input.company ? ` from ${input.company}` : ""
  }.

Next: pick a time for a short enterprise / sales call.

Earliest open slots:
${slotsText}

Pick a time: ${input.scheduleUrl}

Zoom (used for the call): ${ESI_BETA_ZOOM.joinUrl}

Replies come from ${productReplyTo()}.

Esi`);

  const slotsHtml = input.earliestSlots.length
    ? `<ul style="margin:0 0 16px;padding-left:20px;">${input.earliestSlots
        .map((s) => `<li style="margin:0 0 4px;">${escHtml(s.label)} ET</li>`)
        .join("")}</ul>`
    : `<p style="margin:0 0 16px;">No open slots right now; we will follow up with times.</p>`;

  const bodyHtml = `
  <p style="margin:0 0 16px;">Thanks for reaching out about <strong>${escHtml(topicLabel)}</strong>. We received your message${
    input.company ? ` from <strong>${escHtml(input.company)}</strong>` : ""
  }.</p>
  <p style="margin:0 0 8px;"><strong>Next:</strong> pick a time for a short enterprise / sales call.</p>
  <p style="margin:0 0 8px;"><strong>Earliest open slots</strong></p>
  ${slotsHtml}
  <p style="margin:0 0 16px;">${emailCta(input.scheduleUrl, "Pick a time →")}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">Zoom for the call: <a href="${escHtml(ESI_BETA_ZOOM.joinUrl)}" style="color:#155eef;">${escHtml(ESI_BETA_ZOOM.joinUrl)}</a></p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Contact sales",
    title: "We received your enquiry",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: productReplyTo(),
  });
}

/** Resend / refresh open slots from admin. */
export async function sendContactSalesSlotsEmail(input: ContactSalesReceivedInput) {
  const topicLabel = contactSalesTopicLabel(input.topic);
  const slotsText = input.earliestSlots.length
    ? input.earliestSlots.map((s) => `- ${s.label} ET`).join("\n")
    : "- (no open slots right now; reply and we will find a time)";

  const subject = `Open times for your Esi call · ${topicLabel}`;
  const text = withEmailSocialText(`Hi,

Here are current open times for your ${topicLabel} conversation:

${slotsText}

Pick a time: ${input.scheduleUrl}

Zoom: ${ESI_BETA_ZOOM.joinUrl}

Esi`);

  const slotsHtml = input.earliestSlots.length
    ? `<ul style="margin:0 0 16px;padding-left:20px;">${input.earliestSlots
        .map((s) => `<li style="margin:0 0 4px;">${escHtml(s.label)} ET</li>`)
        .join("")}</ul>`
    : `<p style="margin:0 0 16px;">No open slots right now; reply and we will find a time.</p>`;

  const bodyHtml = `
  <p style="margin:0 0 16px;">Here are current open times for your <strong>${escHtml(topicLabel)}</strong> conversation.</p>
  ${slotsHtml}
  <p style="margin:0 0 16px;">${emailCta(input.scheduleUrl, "Pick a time →")}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">Zoom: <a href="${escHtml(ESI_BETA_ZOOM.joinUrl)}" style="color:#155eef;">${escHtml(ESI_BETA_ZOOM.joinUrl)}</a></p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Contact sales",
    title: "Open times for your call",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: productReplyTo(),
  });
}

export type ContactSalesDemoInviteInput = {
  email: string;
  company?: string | null;
  topic: ContactSalesTopicId | string;
  startsAt: string;
  endsAt: string;
  bookingId: string;
};

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

function buildSalesDemoIcs(input: ContactSalesDemoInviteInput): string {
  const icsDate = (iso: string) =>
    new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const esc = (v: string) =>
    v.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const topicLabel =
    typeof input.topic === "string" && input.topic.length
      ? contactSalesTopicLabel(input.topic as ContactSalesTopicId) || input.topic
      : "Sales";
  const summary = `Esi enterprise demo · ${topicLabel}`;
  const description = [
    "Enterprise / sales call with the Esi team.",
    input.company ? `Company: ${input.company}` : "",
    `Topic: ${topicLabel}`,
    `Join Zoom: ${ESI_BETA_ZOOM.joinUrl}`,
    `Meeting ID: ${ESI_BETA_ZOOM.meetingIdDisplay}`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Esi//Sales Demo//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:REQUEST",
      "BEGIN:VEVENT",
      `UID:${input.bookingId}@${mailboxDomain(calendarMailbox())}`,
      `DTSTAMP:${icsDate(new Date().toISOString())}`,
      `DTSTART:${icsDate(input.startsAt)}`,
      `DTEND:${icsDate(input.endsAt)}`,
      `SUMMARY:${esc(summary)}`,
      `DESCRIPTION:${esc(description)}`,
      `LOCATION:${esc(ESI_BETA_ZOOM.joinUrl)}`,
      `URL:${ESI_BETA_ZOOM.joinUrl}`,
      `ORGANIZER;CN=Esi:mailto:${calendarMailbox()}`,
      `ATTENDEE;RSVP=TRUE:mailto:${input.email}`,
      "STATUS:CONFIRMED",
      "SEQUENCE:0",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n") + "\r\n"
  );
}

/** Zoom + ICS after prospect books a sales demo slot. */
export async function sendContactSalesDemoInvite(input: ContactSalesDemoInviteInput) {
  const when = formatWhen(input.startsAt);
  const z = ESI_BETA_ZOOM;
  const topicLabel =
    contactSalesTopicLabel(input.topic as ContactSalesTopicId) || String(input.topic);
  const subject = `Calendar invite: Esi sales call · ${when} ET`;
  const text = withEmailSocialText(`Hi,

Your Esi call (${topicLabel}) is booked.

When: ${when} ET
Join Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

A calendar file (.ics) is attached.

Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Your Esi call (<strong>${escHtml(topicLabel)}</strong>) is confirmed.</p>
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)} ET</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom Meeting")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">A calendar file is attached. Open it to add this to your calendar.</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Sales",
    title: "You're booked",
    bodyHtml,
  });

  const ics = buildSalesDemoIcs(input);
  return sendResendEmail({
    to: [input.email],
    subject,
    html,
    text,
    replyTo: productReplyTo(),
    attachments: [
      { filename: "esi-sales-demo.ics", content: Buffer.from(ics, "utf8").toString("base64") },
    ],
  });
}

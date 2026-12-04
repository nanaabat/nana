import { env } from "@/config/env";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type MissedMeetingSlotOption = {
  startsAt: string;
  label: string;
};

export type MissedMeetingRebookInput = {
  email: string;
  name?: string | null;
  /** Open times for the week after the missed meeting. */
  slots: MissedMeetingSlotOption[];
  bookUrl?: string;
};

function defaultBookUrl(): string {
  return `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/beta`;
}

function formatSlotLabel(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

/**
 * Missed kickoff follow-up for applicants who never reached agreement_sent.
 * Offers next-week open times and a book CTA.
 */
export async function sendMissedMeetingRebookEmail(
  input: MissedMeetingRebookInput,
) {
  const firstName = firstNameForGreeting(input.name, input.email);
  const bookUrl = input.bookUrl?.trim() || defaultBookUrl();
  const slots = input.slots.slice(0, 8);
  const slotLines =
    slots.length > 0
      ? slots.map((s) => `· ${s.label || formatSlotLabel(s.startsAt)}`).join("\n")
      : "· Open times are listed on the booking page";

  const subject = "We missed you · pick a new Esi kickoff time";
  const lead =
    "We missed you on our scheduled call and would still love to talk. Pick a new time next week that works for you. Looking forward to speaking with you.";

  const text = withEmailSocialText(`Hi ${firstName},

${lead}

Open times next week (ET):
${slotLines}

Book here: ${bookUrl}

Esi`);

  const slotHtml =
    slots.length > 0
      ? `<ul style="margin:0 0 16px;padding-left:20px;">${slots
          .map(
            (s) =>
              `<li style="margin:0 0 6px;">${escHtml(
                s.label || formatSlotLabel(s.startsAt),
              )} ET</li>`,
          )
          .join("")}</ul>`
      : `<p style="margin:0 0 16px;">Open times are listed when you book.</p>`;

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(lead)}</p>
  <p style="margin:0 0 8px;"><strong>Open times next week</strong></p>
  ${slotHtml}
  <p style="margin:0;">${emailCta(bookUrl, "Choose a new time")}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Reschedule",
    title: "We missed you",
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

export { formatSlotLabel as formatMissedMeetingSlotLabel };

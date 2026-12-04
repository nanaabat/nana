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
import type { UpcomingTestSession } from "@/lib/beta/upcoming-test-sessions";
import { formatHourLabel, WEEKDAY_LABELS } from "@/lib/beta/join-beta-program";

export type PostMeetingThanksStage =
  | "pending"
  | "agreement_sent"
  | "signed"
  | "accepted"
  | "testing";

export type PostMeetingThanksInput = {
  email: string;
  name?: string | null;
  stage: PostMeetingThanksStage;
  /** Concrete next test sessions when stage is testing / accepted with windows. */
  nextSessions?: UpcomingTestSession[];
  /** Optional booking kind label for subject context. */
  kindLabel?: string;
};

function formatNextSession(s: UpcomingTestSession): string {
  const day = WEEKDAY_LABELS[s.weekday] ?? `Day ${s.weekday}`;
  return `${day} ${formatHourLabel(s.hour)} ET (${s.etDate})`;
}

function bookUrl(): string {
  return `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/beta`;
}

function hubUrl(): string {
  return `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/beta/hub`;
}

function copyForStage(input: PostMeetingThanksInput): {
  subject: string;
  title: string;
  lead: string;
  ctaUrl?: string;
  ctaLabel?: string;
} {
  const next = input.nextSessions?.[0];
  const nextLine = next
    ? ` Excited for our next meet on ${formatNextSession(next)}.`
    : "";

  switch (input.stage) {
    case "pending":
      return {
        subject: "Thank you for getting on a call with us",
        title: "Thank you",
        lead: `Thank you so much for getting on a call with us. Appreciate the time spent and looking forward to staying in touch on next steps.`,
      };
    case "agreement_sent":
      return {
        subject: "Thank you for the call · your beta agreement is ready",
        title: "Thank you",
        lead: `Thank you so much for getting on a call with us. Appreciate the time spent. When you are ready, your beta agreement is waiting so we can keep moving.`,
        ctaUrl: bookUrl(),
        ctaLabel: "Open beta home",
      };
    case "signed":
      return {
        subject: "Thank you for the call · you are almost in",
        title: "Thank you",
        lead: `Thank you so much for getting on a call with us. Appreciate the time spent. Your agreement is signed and we are lining up your invite next.`,
      };
    case "testing":
      return {
        subject: next
          ? "Thank you for meeting and testing · see you next week"
          : "Thank you for meeting and testing with us",
        title: "Thank you",
        lead: `Thank you so much for getting on a call with us. Appreciate the time spent${
          next ? " and for testing with us" : ""
        }.${nextLine || " Excited for our next meet."}`,
        ctaUrl: hubUrl(),
        ctaLabel: "Open beta hub",
      };
    case "accepted":
    default:
      return {
        subject: "Thank you for getting on a call with us",
        title: "Thank you",
        lead: `Thank you so much for getting on a call with us. Appreciate the time spent and excited to keep going with you in the beta.${
          nextLine || ""
        }`,
        ctaUrl: hubUrl(),
        ctaLabel: "Open beta hub",
      };
  }
}

/** End-of-day thank-you after a confirmed meeting, copy by applicant stage. */
export async function sendPostMeetingThanksEmail(input: PostMeetingThanksInput) {
  const firstName = firstNameForGreeting(input.name, input.email);
  const copy = copyForStage(input);

  const textParts = [
    `Hi ${firstName},`,
    "",
    copy.lead,
    copy.ctaUrl ? `\n${copy.ctaLabel}: ${copy.ctaUrl}` : "",
    "",
    "Esi",
  ];

  const text = withEmailSocialText(textParts.filter(Boolean).join("\n"));

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(copy.lead)}</p>
  ${
    copy.ctaUrl
      ? `<p style="margin:0;">${emailCta(copy.ctaUrl, copy.ctaLabel || "Open")}</p>`
      : ""
  }`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Thank you",
    title: copy.title,
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject: copy.subject,
    html,
    text,
    replyTo: productReplyTo(),
  });
}

/**
 * One-off / custom thank-you (e.g. loved the feedback, excited for next week).
 * Prefer this for host-crafted notes; stage templates cover the automated path.
 */
export async function sendCustomPostMeetingThanksEmail(input: {
  email: string;
  name?: string | null;
  subject?: string;
  body: string;
  ctaUrl?: string;
  ctaLabel?: string;
}) {
  const firstName = firstNameForGreeting(input.name, input.email);
  const subject =
    input.subject?.trim() || "Thank you for meeting and testing with us";
  const text = withEmailSocialText(
    `Hi ${firstName},\n\n${input.body.trim()}\n${
      input.ctaUrl ? `\n${input.ctaLabel || "Open"}: ${input.ctaUrl}\n` : ""
    }\nEsi`,
  );
  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(input.body.trim())}</p>
  ${
    input.ctaUrl
      ? `<p style="margin:0;">${emailCta(
          input.ctaUrl,
          input.ctaLabel || "Open",
        )}</p>`
      : ""
  }`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Thank you",
    title: "Thank you",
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

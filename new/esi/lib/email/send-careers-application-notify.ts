import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { CAREERS_CONTACT } from "@/lib/careers/careers-content";
import { escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type CareersApplicationInput = {
  roleSlug: string;
  roleTitle: string;
  name: string;
  email: string;
  linkedin: string;
  github: string;
  projectNote: string;
  visa: string;
  referral: string;
  gender: string;
  veteran: string;
  resume?: { filename: string; content: string } | null;
};

function line(label: string, value: string): string {
  const trimmed = value.trim();
  return trimmed ? `${label}: ${trimmed}\n` : "";
}

export async function sendCareersApplicationNotify(input: CareersApplicationInput) {
  const to = getApplicationNotifyRecipients();
  if (!to.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }

  const subject = `Esi careers application: ${input.roleTitle} (${input.name})`;

  const text = `New careers application

Role: ${input.roleTitle} (${input.roleSlug})
Name: ${input.name}
Email: ${input.email}
${line("LinkedIn", input.linkedin)}${line("GitHub", input.github)}${line("Referral", input.referral)}
Visa sponsorship: ${input.visa}
${line("Gender (voluntary)", input.gender)}${line("Veteran status (voluntary)", input.veteran)}
Project note:
${input.projectNote}
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Role:</strong> ${escHtml(input.roleTitle)}</p>
  <p style="margin:0 0 12px;"><strong>Name:</strong> ${escHtml(input.name)}</p>
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}" style="color:#155eef;">${escHtml(input.email)}</a></p>
  ${input.linkedin ? `<p style="margin:0 0 12px;"><strong>LinkedIn:</strong> <a href="${escHtml(input.linkedin)}" style="color:#155eef;">${escHtml(input.linkedin)}</a></p>` : ""}
  ${input.github ? `<p style="margin:0 0 12px;"><strong>GitHub:</strong> <a href="${escHtml(input.github)}" style="color:#155eef;">${escHtml(input.github)}</a></p>` : ""}
  ${input.referral ? `<p style="margin:0 0 12px;"><strong>Referral:</strong> ${escHtml(input.referral)}</p>` : ""}
  <p style="margin:0 0 12px;"><strong>Visa sponsorship:</strong> ${escHtml(input.visa)}</p>
  ${input.gender ? `<p style="margin:0 0 12px;"><strong>Gender (voluntary):</strong> ${escHtml(input.gender)}</p>` : ""}
  ${input.veteran ? `<p style="margin:0 0 12px;"><strong>Veteran status (voluntary):</strong> ${escHtml(input.veteran)}</p>` : ""}
  <p style="margin:16px 0 8px;"><strong>Project note</strong></p>
  <p style="margin:0;white-space:pre-wrap;">${escHtml(input.projectNote)}</p>`;

  const html = renderEsiEmail({
    eyebrow: `${CAREERS_CONTACT.displayName} · Careers`,
    title: "New application",
    bodyHtml,
    includeSocial: false,
  });

  const attachments = input.resume
    ? [{ filename: input.resume.filename, content: input.resume.content }]
    : undefined;

  return sendResendEmail({
    to,
    subject,
    html,
    text,
    replyTo: productReplyTo(),
    attachments,
  });
}

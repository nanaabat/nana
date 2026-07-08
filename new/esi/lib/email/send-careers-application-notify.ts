import { CAREERS_CONTACT } from "@/lib/careers/careers-content";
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
  const to = [CAREERS_CONTACT.email];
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

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">${CAREERS_CONTACT.displayName} · Careers</p>
  <h1 style="font-size: 22px; font-weight: 500;">New application</h1>
  <p><strong>Role:</strong> ${input.roleTitle}</p>
  <p><strong>Name:</strong> ${input.name}</p>
  <p><strong>Email:</strong> <a href="mailto:${input.email}">${input.email}</a></p>
  ${input.linkedin ? `<p><strong>LinkedIn:</strong> <a href="${input.linkedin}">${input.linkedin}</a></p>` : ""}
  ${input.github ? `<p><strong>GitHub:</strong> <a href="${input.github}">${input.github}</a></p>` : ""}
  ${input.referral ? `<p><strong>Referral:</strong> ${input.referral}</p>` : ""}
  <p><strong>Visa sponsorship:</strong> ${input.visa}</p>
  ${input.gender ? `<p><strong>Gender (voluntary):</strong> ${input.gender}</p>` : ""}
  ${input.veteran ? `<p><strong>Veteran status (voluntary):</strong> ${input.veteran}</p>` : ""}
  <p><strong>Project note</strong></p>
  <p style="white-space: pre-wrap;">${input.projectNote.replace(/</g, "&lt;")}</p>
</body></html>`;

  const attachments = input.resume
    ? [{ filename: input.resume.filename, content: input.resume.content }]
    : undefined;

  return sendResendEmail({
    to,
    subject,
    html,
    text,
    attachments,
  });
}

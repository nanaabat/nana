import { parseAdminEmails } from "@/lib/billing/admin";
import { env } from "@/config/env";
import { sendResendEmail } from "@/lib/email/resend";

export type HeadLeadApplicationNotifyInput = {
  name: string;
  email: string;
  cityTimezone?: string;
  portfolioUrl?: string;
  whyYou: string;
  networks: string;
  applicationId?: string;
};

function esc(value: string): string {
  return value.replace(/</g, "&lt;");
}

export async function sendHeadLeadApplicationNotify(input: HeadLeadApplicationNotifyInput) {
  const admins = parseAdminEmails();
  if (!admins.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }

  const adminUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/application`;
  const subject = `Head Beta Lead application: ${input.name}`;

  const text = `New Head Beta Lead application

Name: ${input.name}
Email: ${input.email}
City / timezone: ${input.cityTimezone || "(none)"}
Portfolio: ${input.portfolioUrl || "(none)"}
${input.applicationId ? `Application id: ${input.applicationId}\n` : ""}
Why you:
${input.whyYou}

Networks:
${input.networks}

Review in admin: ${adminUrl}
`;

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Head Beta Lead</p>
  <h1 style="font-size: 22px; font-weight: 500;">New Head Lead application</h1>
  <p><strong>Name:</strong> ${esc(input.name)}</p>
  <p><strong>Email:</strong> <a href="mailto:${esc(input.email)}">${esc(input.email)}</a></p>
  ${input.cityTimezone ? `<p><strong>City / timezone:</strong> ${esc(input.cityTimezone)}</p>` : ""}
  ${input.portfolioUrl ? `<p><strong>Portfolio:</strong> <a href="${esc(input.portfolioUrl)}">${esc(input.portfolioUrl)}</a></p>` : ""}
  <p><strong>Why you</strong></p>
  <p style="white-space: pre-wrap;">${esc(input.whyYou)}</p>
  <p><strong>Networks</strong></p>
  <p style="white-space: pre-wrap;">${esc(input.networks)}</p>
  <p><a href="${adminUrl}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;">Open admin</a></p>
</body></html>`;

  return sendResendEmail({ to: admins, subject, html, text });
}

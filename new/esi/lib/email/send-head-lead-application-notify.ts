import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { env } from "@/config/env";
import { emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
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

export async function sendHeadLeadApplicationNotify(input: HeadLeadApplicationNotifyInput) {
  const admins = getApplicationNotifyRecipients();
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

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Name:</strong> ${escHtml(input.name)}</p>
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}" style="color:#f2f2f2;">${escHtml(input.email)}</a></p>
  ${input.cityTimezone ? `<p style="margin:0 0 12px;"><strong>City / timezone:</strong> ${escHtml(input.cityTimezone)}</p>` : ""}
  ${input.portfolioUrl ? `<p style="margin:0 0 12px;"><strong>Portfolio:</strong> <a href="${escHtml(input.portfolioUrl)}" style="color:#bdbdbd;">${escHtml(input.portfolioUrl)}</a></p>` : ""}
  <p style="margin:16px 0 8px;"><strong>Why you</strong></p>
  <p style="margin:0 0 16px;white-space:pre-wrap;">${escHtml(input.whyYou)}</p>
  <p style="margin:0 0 8px;"><strong>Networks</strong></p>
  <p style="margin:0 0 16px;white-space:pre-wrap;">${escHtml(input.networks)}</p>
  <p style="margin:0;">${emailCta(adminUrl, "Open admin")}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Head Beta Lead",
    title: "New Head Lead application",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({ to: admins, subject, html, text, replyTo: input.email });
}

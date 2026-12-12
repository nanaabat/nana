import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { ESI_EMAIL, emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";
import { env } from "@/config/env";

export type HeadLeadApplicationNotifyInput = {
  name: string;
  email: string;
  cityTimezone?: string;
  portfolioUrl?: string;
  whyYou: string;
  networks: string;
  applicationId?: string;
  screeningStartsAt?: string | null;
  screeningHostName?: string | null;
};

export async function sendHeadLeadApplicationNotify(input: HeadLeadApplicationNotifyInput) {
  const admins = getApplicationNotifyRecipients();
  if (!admins.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }

  const adminUrl = `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}/admin/application?lane=head_lead`;
  const when = input.screeningStartsAt
    ? new Date(input.screeningStartsAt).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
      })
    : null;
  const subject = `Head Beta Lead application: ${input.name}`;

  const text = `New Head Beta Lead application

Name: ${input.name}
Email: ${input.email}
City / timezone: ${input.cityTimezone || "(none)"}
Portfolio: ${input.portfolioUrl || "(none)"}
${when ? `Screening call: ${when}\n` : ""}${
    input.screeningHostName ? `Host: ${input.screeningHostName}\n` : ""
  }${input.applicationId ? `Application id: ${input.applicationId}\n` : ""}
Why you:
${input.whyYou}

Networks:
${input.networks}

Review in admin: ${adminUrl}
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Name:</strong> ${escHtml(input.name)}</p>
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}" style="color:#155eef;">${escHtml(input.email)}</a></p>
  ${input.cityTimezone ? `<p style="margin:0 0 12px;"><strong>City / timezone:</strong> ${escHtml(input.cityTimezone)}</p>` : ""}
  ${input.portfolioUrl ? `<p style="margin:0 0 12px;"><strong>Portfolio:</strong> <a href="${escHtml(input.portfolioUrl)}" style="color:#155eef;">${escHtml(input.portfolioUrl)}</a></p>` : ""}
  ${when ? `<p style="margin:0 0 12px;"><strong>Screening call:</strong> ${escHtml(when)}</p>` : ""}
  ${input.screeningHostName ? `<p style="margin:0 0 12px;"><strong>Host:</strong> ${escHtml(input.screeningHostName)}</p>` : ""}
  <p style="margin:16px 0 8px;"><strong>Why you</strong></p>
  <p style="margin:0 0 16px;white-space:pre-wrap;">${escHtml(input.whyYou)}</p>
  <p style="margin:0 0 8px;"><strong>Networks</strong></p>
  <p style="margin:0 0 16px;white-space:pre-wrap;">${escHtml(input.networks)}</p>
  <p style="margin:0;">${emailCta(adminUrl, "Open applications")}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Head Beta Lead",
    title: "New Head Lead application",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({ to: admins, subject, html, text, replyTo: productReplyTo() });
}

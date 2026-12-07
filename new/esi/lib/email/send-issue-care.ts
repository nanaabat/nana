import { resolveMarketingAppOrigin } from "@/lib/config/public-hosts";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  ESI_EMAIL,
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";
import { formatTestWindow, type TestWindow } from "@/lib/beta/join-beta-program";
import {
  issueCheckinFormUrl,
  issueReportFormUrl,
} from "@/lib/issues/form-token";

export async function sendIssueReportPromptEmail(input: {
  email: string;
  name?: string | null;
  stage: "morning" | "during" | "eod" | "manual";
  betaRequestId?: string | null;
  day: string;
  windows?: TestWindow[];
}) {
  const name = firstNameForGreeting(input.name, input.email);
  const formUrl = issueReportFormUrl({
    email: input.email,
    betaRequestId: input.betaRequestId,
    day: input.day,
    source: "test_window_email",
  });
  const windowsLabel =
    input.windows?.length ?
      input.windows.map(formatTestWindow).join(", ")
    : "your committed test hour";

  const copy =
    input.stage === "morning"
      ? {
          subject: "Today is your Esi test day: report what you find",
          title: "Your test day",
          lead: `Today includes ${windowsLabel}. After you test, take a few minutes to report what broke, felt off, or worked well.`,
        }
      : input.stage === "during"
        ? {
            subject: "You're in your Esi test window: file anything you hit",
            title: "Test window reminder",
            lead: `You're in ${windowsLabel}. If something breaks or feels wrong, report it while it's fresh.`,
          }
        : input.stage === "manual"
          ? {
              subject: "Esi beta: please report what you found while testing",
              title: "Report prompt from the Esi team",
              lead: `We're following up on your beta testing (${windowsLabel}). Please take a few minutes to report what broke, felt off, or worked well, or mark “Nothing to report” if today was clean.`,
            }
        : {
            subject: "Still open: report from today's Esi test",
            title: "End of day check-in",
            lead: `We didn't get a report from today's test (${windowsLabel}). If something broke, or nothing notable happened, tell us so we can close the loop.`,
          };

  const text = withEmailSocialText(`Hi ${name},

${copy.lead}

Report form: ${formUrl}

You can also tap “Nothing to report” on the form if today was clean.

Esi · ${productReplyTo()}`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">${escHtml(copy.lead)}</p>
  <p style="margin:0 0 16px;">${emailCta(formUrl, "Open report form")}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">You can mark “Nothing to report” if today was clean.</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Issue Care",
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

export async function sendWeeklyCheckinEmail(input: {
  email: string;
  name?: string | null;
  betaRequestId?: string | null;
  weekStart: string;
}) {
  const name = firstNameForGreeting(input.name, input.email);
  const url = issueCheckinFormUrl({
    email: input.email,
    betaRequestId: input.betaRequestId,
    weekStart: input.weekStart,
  });
  const formUrl = issueReportFormUrl({
    email: input.email,
    betaRequestId: input.betaRequestId,
    day: input.weekStart,
    source: "weekly_checkin",
  });

  const subject = "Quick check-in: how did your Esi test week go?";
  const text = withEmailSocialText(`Hi ${name},

We didn't see a test report from you this week. Are you alright, and did testing happen?

Tell us what fits:
• All good / nothing notable
• Didn't get to test
• Hit problems (open the report form)
• Want to change test hours
• Pause prompts for a week
• Need a quick call

Check-in: ${url}
Report a problem: ${formUrl}

Esi · ${productReplyTo()}`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">We didn't see a test report from you this week. A short check-in helps us know if you're blocked, busy, or all clear.</p>
  <p style="margin:0 0 16px;">${emailCta(url, "Weekly check-in")}</p>
  <p style="margin:0 0 16px;">${emailCta(formUrl, "Report a problem")}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Issue Care",
    title: "Weekly check-in",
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

export async function sendIssueReceivedEmail(input: {
  email: string;
  name?: string | null;
  title: string;
  issueId: string;
}) {
  const name = firstNameForGreeting(input.name, input.email);
  const subject = `We got your report: ${input.title.slice(0, 60)}`;
  const text = withEmailSocialText(`Hi ${name},

Thanks, we received your report (“${input.title}”). The team will triage it in Issue Care.

Esi · ${productReplyTo()}`);
  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0;">Thanks, we received your report (<strong>${escHtml(input.title)}</strong>). The team will triage it in Issue Care.</p>`;
  const html = renderEsiEmail({
    eyebrow: "Esi · Issue Care",
    title: "Report received",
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

export async function sendIssueAdminNotifyEmail(input: {
  to: string[];
  title: string;
  severity: string;
  environment: string;
  product: string;
  reporterEmail: string;
  issueId: string;
  pinned?: boolean;
}) {
  if (!input.to.length) return { ok: false as const, reason: "not_configured" as const };
  const base = resolveMarketingAppOrigin(process.env.NEXT_PUBLIC_APP_URL);
  const prefix =
    input.environment === "production" || input.pinned ?
      "[PROD] "
    : input.severity === "critical" || input.severity === "high" ?
      "[HIGH] "
    : "";
  const subject = `${prefix}Issue Care: ${input.title.slice(0, 80)}`;
  const url = `${base}/admin/issues?issue=${input.issueId}`;
  const text = withEmailSocialText(`New issue

${input.title}
Severity: ${input.severity} · Env: ${input.environment} · Product: ${input.product}
Reporter: ${input.reporterEmail}

${url}
`);
  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>${escHtml(input.title)}</strong></p>
  <p style="margin:0 0 12px;">Severity: ${escHtml(input.severity)} · Env: ${escHtml(input.environment)} · Product: ${escHtml(input.product)}</p>
  <p style="margin:0 0 16px;">Reporter: ${escHtml(input.reporterEmail)}</p>
  <p style="margin:0;">${emailCta(url, "Open in Issue Care")}</p>`;
  const html = renderEsiEmail({
    eyebrow: "Esi · Issue Care",
    title: "New report",
    bodyHtml,
  });
  return sendResendEmail({
    to: input.to,
    subject,
    html,
    text,
    replyTo: productReplyTo(),
  });
}

export async function sendIssueFixedEmail(input: {
  email: string;
  name?: string | null;
  title: string;
  issueId?: string | null;
  fixSummary?: string | null;
  fixVersion?: string | null;
}) {
  const name = firstNameForGreeting(input.name, input.email);
  const base = (process.env.NEXT_PUBLIC_APP_URL || ESI_EMAIL.siteUrl).replace(/\/$/, "");
  const appUrl = `${base}/workspace`;
  const statusUrl = input.issueId
    ? `${base}/report/status?issue=${encodeURIComponent(input.issueId)}`
    : `${base}/report/status`;
  const subject = `Fixed: ${input.title.slice(0, 60)}`;
  const summary = input.fixSummary?.trim() || "This issue has been marked fixed.";
  const version = input.fixVersion?.trim();
  const text = withEmailSocialText(`Hi ${name},

We fixed the issue you reported (“${input.title}”).

${summary}${version ? `\nVersion: ${version}` : ""}

Open the app to use the fix:
${appUrl}

View your report:
${statusUrl}

Esi · ${productReplyTo()}`);
  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">We fixed the issue you reported (<strong>${escHtml(input.title)}</strong>).</p>
  <p style="margin:0 0 16px;">${escHtml(summary)}</p>
  ${version ? `<p style="margin:0 0 16px;">Version: ${escHtml(version)}</p>` : ""}
  <p style="margin:0 0 16px;">Open the application to access the fix, then confirm it on your end.</p>
  <p style="margin:0 0 12px;">${emailCta(appUrl, "Open the app")}</p>
  <p style="margin:0;">${emailCta(statusUrl, "View your report")}</p>`;
  const html = renderEsiEmail({
    eyebrow: "Esi · Issue Care",
    title: "Issue fixed",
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

export async function sendIssueCommentEmail(input: {
  email: string;
  name?: string | null;
  title: string;
  comment: string;
  issueId: string;
}) {
  const name = firstNameForGreeting(input.name, input.email);
  const base = resolveMarketingAppOrigin(process.env.NEXT_PUBLIC_APP_URL);
  const url = `${base}/report/status?issue=${encodeURIComponent(input.issueId)}`;
  const subject = `Update on your report: ${input.title.slice(0, 50)}`;
  const text = withEmailSocialText(`Hi ${name},

Update on “${input.title}”:

${input.comment}

${url}

Esi · ${productReplyTo()}`);
  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">Update on <strong>${escHtml(input.title)}</strong>:</p>
  <p style="margin:0 0 16px;white-space:pre-wrap;">${escHtml(input.comment)}</p>
  <p style="margin:0;">${emailCta(url, "View your reports")}</p>`;
  const html = renderEsiEmail({
    eyebrow: "Esi · Issue Care",
    title: "Comment on your report",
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

/** Nudge unlinked testers to sign in so product/web/memory analytics can attach. */
export async function sendLinkIdentityEmail(input: {
  email: string;
  name?: string | null;
}) {
  const name = firstNameForGreeting(input.name, input.email);
  const base = resolveMarketingAppOrigin(process.env.NEXT_PUBLIC_APP_URL);
  const next = encodeURIComponent("/report/status");
  const loginUrl = `${base}/login?next=${next}`;
  const subject = "One sign-in unlocks your Esi beta tracking";
  const text = withEmailSocialText(`Hi ${name},

To track which products you use (Echo, Inum, Orwrd, Mist), website activity, and whether process/memory is saving, please sign in once with this same email:

${loginUrl}

After you sign in, open your report status anytime at ${base}/report/status

Esi · ${productReplyTo()}`);
  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(name)},</p>
  <p style="margin:0 0 16px;">To track which products you use, website activity, and whether process/memory is saving, please sign in once with <strong>this same email</strong>.</p>
  <p style="margin:0 0 16px;">${emailCta(loginUrl, "Sign in to unlock tracking")}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">Then you can see your reports at /report/status.</p>`;
  const html = renderEsiEmail({
    eyebrow: "Esi · Issue Care",
    title: "Unlock tracking",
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

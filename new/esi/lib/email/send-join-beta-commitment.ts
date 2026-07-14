import { parseAdminEmails } from "@/lib/billing/admin";
import { env } from "@/config/env";
import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import {
  betaMemberCommitment,
  formatTestWindow,
  headLeadJoinCommitment,
  type JoinBetaRole,
  type TestWindow,
} from "@/lib/beta/join-beta-program";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type JoinBetaCommitmentInput = {
  name: string;
  email: string;
  phone?: string | null;
  role: JoinBetaRole;
  kickoffStartsAt: string;
  testWindows: TestWindow[];
};

function formatKickoff(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });
}

function commitmentBody(input: JoinBetaCommitmentInput) {
  const kickoff = formatKickoff(input.kickoffStartsAt);
  if (input.role === "head_lead") {
    const c = headLeadJoinCommitment;
    return {
      subject: `Your Head Beta Lead commitment · Esi`,
      title: c.title,
      summary: c.summary,
      pledges: c.pledges,
      extra: [c.hoursNote, c.payNote, c.closing],
      kickoff,
      testLines: [] as string[],
    };
  }
  const c = betaMemberCommitment;
  return {
    subject: `Your Esi beta commitment`,
    title: c.title,
    summary: c.summary,
    pledges: c.pledges,
    extra: [c.hoursNote, c.priceNote, c.closing],
    kickoff,
    testLines: input.testWindows.map(formatTestWindow),
  };
}

export async function sendJoinBetaCommitmentEmail(input: JoinBetaCommitmentInput) {
  const body = commitmentBody(input);
  const firstName = firstNameForGreeting(input.name, input.email);
  const testBlock =
    body.testLines.length > 0
      ? `\nYour weekly test hours:\n${body.testLines.map((l) => `- ${l}`).join("\n")}\n`
      : "";

  const text = withEmailSocialText(`${body.title}

Hi ${firstName},

${body.summary}

Your kickoff: ${body.kickoff} ET
${testBlock}
You are committing to:
${body.pledges.map((p) => `- ${p}`).join("\n")}

${body.extra.join("\n\n")}

Esi`);

  const testHtml =
    body.testLines.length > 0
      ? `<p style="margin:0 0 8px;"><strong>Your weekly test hours</strong></p><ul style="margin:0 0 16px;padding-left:20px;">${body.testLines
          .map((l) => `<li style="margin:0 0 4px;">${escHtml(l)}</li>`)
          .join("")}</ul>`
      : "";

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(body.summary)}</p>
  <p style="margin:0 0 16px;"><strong>Your kickoff:</strong> ${escHtml(body.kickoff)} ET</p>
  <p style="margin:0 0 16px;">${emailCta(ESI_BETA_ZOOM.joinUrl, "Join Zoom")}</p>
  ${testHtml}
  <p style="margin:0 0 8px;"><strong>You are committing to</strong></p>
  <ul style="margin:0 0 16px;padding-left:20px;">${body.pledges.map((p) => `<li style="margin:0 0 4px;">${escHtml(p)}</li>`).join("")}</ul>
  ${body.extra.map((p) => `<p style="margin:0 0 16px;">${escHtml(p)}</p>`).join("")}`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Commitment",
    title: body.title,
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject: body.subject,
    html,
    text,
  });
}

export async function sendJoinBetaAdminNotify(input: JoinBetaCommitmentInput & { joinId: string }) {
  const admins = parseAdminEmails();
  if (!admins.length) return { ok: false as const, reason: "no_admins" as const };

  const adminUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/application`;
  const roleLabel = input.role === "head_lead" ? "Paid Head Beta Lead" : "Beta member";
  const kickoff = formatKickoff(input.kickoffStartsAt);
  const tests =
    input.testWindows.length > 0
      ? input.testWindows.map(formatTestWindow).join("; ")
      : "(none)";
  const phone = input.phone?.trim() || "(none)";

  const text = `Warm join confirmed

Name: ${input.name}
Email: ${input.email}
Phone: ${phone}
Role: ${roleLabel}
Kickoff: ${kickoff}
Test windows: ${tests}
Join id: ${input.joinId}

Admin: ${adminUrl}
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Name:</strong> ${escHtml(input.name)}</p>
  <p style="margin:0 0 12px;"><strong>Email:</strong> <a href="mailto:${escHtml(input.email)}" style="color:#f2f2f2;">${escHtml(input.email)}</a></p>
  <p style="margin:0 0 12px;"><strong>Phone:</strong> ${escHtml(phone)}</p>
  <p style="margin:0 0 12px;"><strong>Role:</strong> ${escHtml(roleLabel)}</p>
  <p style="margin:0 0 12px;"><strong>Kickoff:</strong> ${escHtml(kickoff)}</p>
  <p style="margin:0 0 16px;"><strong>Test windows:</strong> ${escHtml(tests)}</p>
  <p style="margin:0;">${emailCta(adminUrl, "Open admin")}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Warm join",
    title: "Warm join confirmed",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({
    to: admins,
    subject: `Warm join: ${roleLabel} · ${input.name}`,
    html,
    text,
  });
}

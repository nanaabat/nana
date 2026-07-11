import { parseAdminEmails } from "@/lib/billing/admin";
import { env } from "@/config/env";
import {
  betaMemberCommitment,
  formatTestWindow,
  headLeadJoinCommitment,
  type JoinBetaRole,
  type TestWindow,
} from "@/lib/beta/join-beta-program";
import { sendResendEmail } from "@/lib/email/resend";

export type JoinBetaCommitmentInput = {
  name: string;
  email: string;
  phone?: string | null;
  role: JoinBetaRole;
  kickoffStartsAt: string;
  testWindows: TestWindow[];
};

function esc(value: string): string {
  return value.replace(/</g, "&lt;");
}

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
  const testBlock =
    body.testLines.length > 0
      ? `\nYour weekly test hours:\n${body.testLines.map((l) => `- ${l}`).join("\n")}\n`
      : "";

  const text = `${body.title}

Hi ${input.name},

${body.summary}

Your kickoff: ${body.kickoff}
${testBlock}
You are committing to:
${body.pledges.map((p) => `- ${p}`).join("\n")}

${body.extra.join("\n\n")}

Esi
`;

  const testHtml =
    body.testLines.length > 0
      ? `<p><strong>Your weekly test hours</strong></p><ul>${body.testLines
          .map((l) => `<li>${esc(l)}</li>`)
          .join("")}</ul>`
      : "";

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px; color: #1a1a1a;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Commitment</p>
  <h1 style="font-size: 24px; font-weight: 500;">${esc(body.title)}</h1>
  <p>Hi ${esc(input.name)},</p>
  <p>${esc(body.summary)}</p>
  <p><strong>Your kickoff:</strong> ${esc(body.kickoff)} ET</p>
  <p><a href="https://mtholyoke.zoom.us/j/91483797497" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;">Join Zoom</a></p>
  ${testHtml}
  <p><strong>You are committing to</strong></p>
  <ul>${body.pledges.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
  ${body.extra.map((p) => `<p>${esc(p)}</p>`).join("")}
  <p style="color:#888;margin-top:32px;">Esi</p>
</body></html>`;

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

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 640px; margin: 0 auto; padding: 24px;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Warm join</p>
  <h1 style="font-size: 22px; font-weight: 500;">Warm join confirmed</h1>
  <p><strong>Name:</strong> ${esc(input.name)}</p>
  <p><strong>Email:</strong> <a href="mailto:${esc(input.email)}">${esc(input.email)}</a></p>
  <p><strong>Phone:</strong> ${esc(phone)}</p>
  <p><strong>Role:</strong> ${esc(roleLabel)}</p>
  <p><strong>Kickoff:</strong> ${esc(kickoff)}</p>
  <p><strong>Test windows:</strong> ${esc(tests)}</p>
  <p><a href="${adminUrl}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;">Open admin</a></p>
</body></html>`;

  return sendResendEmail({
    to: admins,
    subject: `Warm join: ${roleLabel} · ${input.name}`,
    html,
    text,
  });
}

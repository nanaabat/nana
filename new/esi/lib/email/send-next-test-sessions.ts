import { ESI_EMAIL, emailCta, escHtml, renderEsiEmail, withEmailSocialText } from "@/lib/email/layout";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import { sendResendEmail } from "@/lib/email/resend";
import {
  formatUpcomingTestSession,
  type UpcomingTestSession,
} from "@/lib/beta/upcoming-test-sessions";

export type NextTestSessionsEmailInput = {
  email: string;
  name?: string | null;
  sessions: UpcomingTestSession[];
};

function hoursEditorUrl(): string {
  const base = ESI_EMAIL.siteUrl.replace(/\/$/, "");
  return `${base}/report/hours`;
}

/** After a completed test: remind the tester of their next dated slots. */
export async function sendNextTestSessionsEmail(
  input: NextTestSessionsEmailInput,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const firstName = firstNameForGreeting(input.name, input.email);
  const hoursUrl = hoursEditorUrl();
  const lines = input.sessions.map(formatUpcomingTestSession);

  if (!lines.length) {
    const subject = "Update your Esi test hours";
    const lead =
      "Thanks for testing. We do not have upcoming weekly test hours on file for you yet. Pick times so we can remind you before each session.";
    const text = withEmailSocialText(`Hi ${firstName},

${lead}

Set your hours: ${hoursUrl}

Esi`);
    const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(lead)}</p>
  <p style="margin:0 0 16px;">${emailCta(hoursUrl, "Set test hours")}</p>`;
    const html = renderEsiEmail({
      eyebrow: "Esi · Next tests",
      title: "Set your next test hours",
      bodyHtml,
    });
    return sendResendEmail({
      to: [input.email],
      subject,
      text,
      html,
    });
  }

  const listText = lines.map((l) => `• ${l}`).join("\n");
  const listHtml = lines
    .map(
      (l) =>
        `<li style="margin:0 0 8px;">${escHtml(l)}</li>`,
    )
    .join("");

  const subject =
    lines.length === 1
      ? `Your next Esi test: ${lines[0]}`
      : `Your next Esi tests (${lines.length} coming up)`;
  const lead =
    lines.length === 1
      ? "Thanks for testing. Here is your next committed test hour:"
      : "Thanks for testing. Here are your next committed test hours:";

  const text = withEmailSocialText(`Hi ${firstName},

${lead}

${listText}

Need to change these? ${hoursUrl}

Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(lead)}</p>
  <ul style="margin:0 0 16px;padding-left:20px;">${listHtml}</ul>
  <p style="margin:0 0 16px;">${emailCta(hoursUrl, "Change test hours")}</p>
  <p style="margin:0;font-size:14px;color:#6b6b6b;">We will still email Zoom details before each hour.</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Next tests",
    title: "Your next test times",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    text,
    html,
  });
}

import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import {
  formatTestWindow,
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

/** ~30 min before a testing-station hour block. */
export async function sendTestStationAboutToStartEmail(input: {
  name: string | null;
  email: string;
  window: TestWindow;
  audience?: "tester" | "host";
}): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const audience = input.audience ?? "tester";
  const firstName = firstNameForGreeting(input.name, input.email);
  const z = ESI_BETA_ZOOM;
  const when = formatTestWindow(input.window);

  const subject =
    audience === "host"
      ? `Host: testing starts soon · ${when}`
      : `Testing starts soon · ${when}`;
  const lead =
    audience === "host"
      ? `A testing-station block starts in about 30 minutes (${when}).`
      : `Your testing-station block starts in about 30 minutes.`;

  const text = withEmailSocialText(`Hi ${firstName},

${lead}

When: ${when}
Zoom: ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

See you soon,
Esi`);

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">${escHtml(lead)}</p>
  <p style="margin:0 0 16px;"><strong>When:</strong> ${escHtml(when)}</p>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  `;

  const html = renderEsiEmail({
    eyebrow:
      audience === "host"
        ? "Esi · Host testing soon"
        : "Esi · Testing starts soon",
    title: "Testing starts soon",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    text,
    html,
  });
}

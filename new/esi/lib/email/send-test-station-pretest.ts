import { ESI_BETA_ZOOM } from "@/lib/beta/esi-zoom";
import {
  formatTestWindow,
  type TestWindow,
} from "@/lib/beta/join-beta-program";
import { testStationDoneUrl } from "@/lib/beta/test-station";
import { firstNameForGreeting } from "@/lib/email/greeting-name";
import {
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

/** Pre-test pack for testing-station hours (overlap OK across testers). */
export async function sendTestStationPreTestEmail(input: {
  name: string | null;
  email: string;
  etDate: string;
  windows: TestWindow[];
  betaRequestId?: string | null;
  /** Host copy: Zoom + tester hours (no mark-done links for the host). */
  audience?: "tester" | "host";
  testerEmail?: string | null;
}): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const audience = input.audience ?? "tester";
  const firstName = firstNameForGreeting(input.name, input.email);
  const z = ESI_BETA_ZOOM;
  const windows = input.windows;
  const windowLines = windows.map((w) => formatTestWindow(w)).join("\n");
  const testerEmail = (input.testerEmail || input.email).trim().toLowerCase();

  if (audience === "host") {
    const subject = `Host: testing today · ${testerEmail}`;
    const text = withEmailSocialText(`Hi ${firstName},

${testerEmail} is on the testing station today.

Hours (ET):
${windowLines}

Zoom (shared room): ${z.joinUrl}
Meeting ID: ${z.meetingIdDisplay}

Esi`);
    const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;"><strong>${escHtml(testerEmail)}</strong> is on the testing station today.</p>
  <p style="margin:0 0 8px;"><strong>Hours (ET):</strong></p>
  <ul style="margin:0 0 16px;padding-left:18px;">
    ${windows.map((w) => `<li>${escHtml(formatTestWindow(w))}</li>`).join("")}
  </ul>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom")}</p>
  <p style="margin:0 0 16px;"><strong>Meeting ID:</strong> ${escHtml(z.meetingIdDisplay)}</p>
  `;
    const html = renderEsiEmail({
      eyebrow: "Esi · Host testing today",
      title: "Testing station today",
      bodyHtml,
    });
    return sendResendEmail({
      to: [input.email],
      subject,
      text,
      html,
    });
  }

  const doneLinks = windows.map((w) => ({
    label: `Mark done · ${formatTestWindow(w)}`,
    href: testStationDoneUrl({
      email: input.email,
      etDate: input.etDate,
      hour: w.hour,
      betaRequestId: input.betaRequestId,
    }),
  }));
  const markAllHref = testStationDoneUrl({
    email: input.email,
    etDate: input.etDate,
    hour: null,
    betaRequestId: input.betaRequestId,
  });

  const subject = `Testing today · prep + Zoom + mark done`;
  const text = withEmailSocialText(`Hi ${firstName},

You're on the testing station today.

Your hours (ET):
${windowLines}

Before you start:
1. Open Esi desktop / Rhino plugin (or your lane tools)
2. Join Zoom if you want live help: ${z.joinUrl}
3. Note anything that breaks — you can report later from /report

When you finish a block, mark it done so we see it on the testing station calendar:
${doneLinks.map((l) => `${l.label}: ${l.href}`).join("\n")}

Mark all done today: ${markAllHref}

Thank you,
Esi`);

  const doneHtml = doneLinks
    .map(
      (l) =>
        `<p style="margin:0 0 10px;">${emailCta(l.href, l.label)}</p>`,
    )
    .join("");

  const bodyHtml = `
  <p style="margin:0 0 16px;">Hi ${escHtml(firstName)},</p>
  <p style="margin:0 0 16px;">You're on the <strong>testing station</strong> today.</p>
  <p style="margin:0 0 8px;"><strong>Your hours (ET):</strong></p>
  <ul style="margin:0 0 16px;padding-left:18px;">
    ${windows.map((w) => `<li>${escHtml(formatTestWindow(w))}</li>`).join("")}
  </ul>
  <p style="margin:0 0 8px;"><strong>Before you start</strong></p>
  <ol style="margin:0 0 16px;padding-left:18px;">
    <li>Open Esi desktop / your Rhino (or lane) tools</li>
    <li>Use Zoom if you want live help</li>
    <li>Note anything that breaks — report from your issue link when ready</li>
  </ol>
  <p style="margin:0 0 16px;">${emailCta(z.joinUrl, "Join Zoom")}</p>
  <p style="margin:0 0 12px;"><strong>When you finish a block, mark it done</strong> so your slot turns done on our testing station calendar:</p>
  ${doneHtml}
  <p style="margin:16px 0 0;">${emailCta(markAllHref, "Mark all done today")}</p>
  `;

  const html = renderEsiEmail({
    eyebrow: "Esi · Testing station",
    title: "Prep for today's testing",
    bodyHtml,
  });

  return sendResendEmail({
    to: [input.email],
    subject,
    text,
    html,
  });
}

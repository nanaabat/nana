import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import { escHtml, renderEsiEmail } from "@/lib/email/layout";

export async function sendPlayerLinkEmail(input: {
  to: string;
  username: string;
  url: string;
  purpose: "verify" | "signin";
}): Promise<"sent" | "not_configured" | "failed"> {
  if (!isResendConfigured()) return "not_configured";
  const verb = input.purpose === "verify" ? "Verify your email" : "Sign in";
  const html = renderEsiEmail({
    eyebrow: "Time Travel",
    title: verb,
    includeSocial: false,
    signOff: "Doud",
    bodyHtml: `<p style="margin:0 0 16px;">${escHtml(verb)} for @${escHtml(input.username)}.</p>
      <p style="margin:0 0 16px;"><a href="${escHtml(input.url)}">${escHtml(verb)}</a></p>
      <p style="margin:0;">This link expires in 45 minutes. Your email stays off the board.</p>`,
  });
  const text = `${verb} for @${input.username}\n${input.url}\nThis link expires in 45 minutes.`;
  const sent = await sendResendEmail({
    to: [input.to],
    subject: input.purpose === "verify" ? "Verify your Time Travel email" : "Your Time Travel sign-in link",
    html,
    text,
  });
  return sent.ok ? "sent" : "failed";
}

import { env } from "@/config/env";
import { emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";
import { loungeChainInboxHref } from "@/lib/projects/line";

export type LoungeReplyNotifyInput = {
  to: string;
  channel: string;
  replier_name: string;
  reply_body: string;
  thread_title: string;
};

export async function sendLoungeReplyNotify(input: LoungeReplyNotifyInput): Promise<void> {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const loungeUrl = `${base}${loungeChainInboxHref()}`;
  const subject = `Reply in #${input.channel} ${input.thread_title.slice(0, 60)}`;
  const text = `${input.replier_name} replied in #${input.channel}:

${input.reply_body.slice(0, 500)}

Open Lounge Line: ${loungeUrl}`;

  const bodyHtml = `
  <p style="margin:0 0 16px;"><strong>${escHtml(input.replier_name)}</strong> replied in <strong>#${escHtml(input.channel)}</strong></p>
  <p style="margin:0 0 16px;white-space:pre-wrap;">${escHtml(input.reply_body.slice(0, 500))}</p>
  <p style="margin:0;">${emailCta(loungeUrl, "Open Lounge Line")}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Beta Lounge",
    title: "New reply",
    bodyHtml,
    includeSocial: false,
  });

  await sendResendEmail({
    to: [input.to],
    subject,
    html,
    text,
  });
}

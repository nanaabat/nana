import { env } from "@/config/env";
import { sendResendEmail } from "@/lib/email/resend";

export type LoungeReplyNotifyInput = {
  to: string;
  channel: string;
  replier_name: string;
  reply_body: string;
  thread_title: string;
};

export async function sendLoungeReplyNotify(input: LoungeReplyNotifyInput): Promise<void> {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const loungeUrl = `${base}/beta-lounge`;
  const subject = `Reply in #${input.channel} — ${input.thread_title.slice(0, 60)}`;
  const text = `${input.replier_name} replied in #${input.channel}:

${input.reply_body.slice(0, 500)}

Open Beta Lounge: ${loungeUrl}`;

  const html = `<!DOCTYPE html><html><body style="font-family: system-ui, sans-serif; line-height:1.5; max-width:520px;">
<p><strong>${input.replier_name}</strong> replied in <strong>#${input.channel}</strong></p>
<p style="white-space:pre-wrap">${input.reply_body.slice(0, 500).replace(/</g, "&lt;")}</p>
<p><a href="${loungeUrl}">Open Beta Lounge →</a></p>
</body></html>`;

  await sendResendEmail({
    to: [input.to],
    subject,
    html,
    text,
  });
}

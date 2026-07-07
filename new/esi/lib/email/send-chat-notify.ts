import { env } from "@/config/env";
import { sendResendEmail } from "@/lib/email/resend";

export type ChatEmailNotifyInput = {
  to: string;
  subject: string;
  sender_name: string;
  context_label: string;
  body: string;
  open_url: string;
  open_label?: string;
};

export async function sendChatEmailNotify(input: ChatEmailNotifyInput): Promise<void> {
  const to = input.to.trim().toLowerCase();
  if (!to.includes("@")) return;

  const openLabel = input.open_label ?? "Open chat";
  const text = `${input.sender_name} — ${input.context_label}

${input.body.slice(0, 500)}

${openLabel}: ${input.open_url}`;

  const html = `<!DOCTYPE html><html><body style="font-family: system-ui, sans-serif; line-height:1.5; max-width:520px;">
<p><strong>${input.sender_name}</strong> — ${input.context_label}</p>
<p style="white-space:pre-wrap">${input.body.slice(0, 500).replace(/</g, "&lt;")}</p>
<p><a href="${input.open_url}">${openLabel} →</a></p>
</body></html>`;

  await sendResendEmail({
    to: [to],
    subject: input.subject,
    html,
    text,
  });
}

export function chatOpenUrl(path: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

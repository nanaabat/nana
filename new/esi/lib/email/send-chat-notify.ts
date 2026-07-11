import { env } from "@/config/env";
import { emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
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
  const text = `${input.sender_name} ${input.context_label}

${input.body.slice(0, 500)}

${openLabel}: ${input.open_url}`;

  const bodyHtml = `
  <p style="margin:0 0 16px;"><strong>${escHtml(input.sender_name)}</strong> ${escHtml(input.context_label)}</p>
  <p style="margin:0 0 16px;white-space:pre-wrap;">${escHtml(input.body.slice(0, 500))}</p>
  <p style="margin:0;">${emailCta(input.open_url, `${openLabel} →`)}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · Chat",
    title: input.subject.slice(0, 80),
    bodyHtml,
    includeSocial: false,
  });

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

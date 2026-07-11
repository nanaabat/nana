import { env } from "@/config/env";

export type ResendSendInput = {
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: { filename: string; content: string }[];
};

export type ResendSendResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "send_failed"; detail?: string };

export function isResendConfigured(): boolean {
  return Boolean(env.ESI_RESEND_API_KEY?.trim() && env.ESI_EMAIL_FROM?.trim());
}

/** Address part of ESI_EMAIL_FROM (e.g. `Esi <hello@x.com>` → `hello@x.com`). */
export function getConfiguredFromEmail(): string | null {
  const from = env.ESI_EMAIL_FROM?.trim();
  if (!from) return null;
  const angled = from.match(/<([^>]+)>/);
  const addr = (angled?.[1] ?? from).trim().toLowerCase();
  return addr.includes("@") ? addr : null;
}

export async function sendResendEmail(input: ResendSendInput): Promise<ResendSendResult> {
  const apiKey = env.ESI_RESEND_API_KEY?.trim();
  const from = env.ESI_EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    console.error("[resend] not configured: missing ESI_RESEND_API_KEY or ESI_EMAIL_FROM");
    return { ok: false, reason: "not_configured" };
  }

  const to = input.to.map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!to.length) {
    return { ok: false, reason: "not_configured" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      ...(input.replyTo?.trim() ? { reply_to: input.replyTo.trim() } : {}),
      ...(input.attachments?.length ? { attachments: input.attachments } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("[resend] send_failed", res.status, input.subject, to.join(","), detail.slice(0, 300));
    return { ok: false, reason: "send_failed", detail: detail.slice(0, 500) };
  }

  const payload = (await res.json()) as { id?: string };
  return { ok: true, id: payload.id ?? "sent" };
}

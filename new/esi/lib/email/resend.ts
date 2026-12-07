import { env } from "@/config/env";
import { productFromAddress } from "@/lib/config/doud-domain-env";
import {
  ESI_EMAIL_LOGO_BASE64,
  ESI_EMAIL_LOGO_CONTENT_ID,
  ESI_EMAIL_LOGO_FILENAME,
} from "@/lib/email/esi-logo-inline";

export type ResendAttachment = {
  filename: string;
  content: string;
  /** Inline image content id (Resend: content_id). */
  contentId?: string;
};

export type ResendSendInput = {
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  /** Overrides the From header for this send. Doud's default is Doud <hello@wedoudin.com>. */
  from?: string;
  attachments?: ResendAttachment[];
};

export type ResendSendResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "send_failed"; detail?: string };

export function isResendConfigured(): boolean {
  return Boolean(env.ESI_RESEND_API_KEY?.trim() && productFromAddress());
}

/** Address part of the From header (e.g. `Doud <hello@wedoudin.com>` → `hello@wedoudin.com`). */
export function getConfiguredFromEmail(): string | null {
  const from = productFromAddress();
  if (!from) return null;
  const angled = from.match(/<([^>]+)>/);
  const addr = (angled?.[1] ?? from).trim().toLowerCase();
  return addr.includes("@") ? addr : null;
}

function withInlineLogoAttachment(
  html: string,
  attachments: ResendAttachment[] | undefined,
): ResendAttachment[] | undefined {
  const needsLogo = html.includes(`cid:${ESI_EMAIL_LOGO_CONTENT_ID}`);
  if (!needsLogo) return attachments;

  const existing = attachments ?? [];
  if (existing.some((a) => a.contentId === ESI_EMAIL_LOGO_CONTENT_ID)) {
    return existing;
  }

  return [
    ...existing,
    {
      filename: ESI_EMAIL_LOGO_FILENAME,
      content: ESI_EMAIL_LOGO_BASE64,
      contentId: ESI_EMAIL_LOGO_CONTENT_ID,
    },
  ];
}

export async function sendResendEmail(input: ResendSendInput): Promise<ResendSendResult> {
  const apiKey = env.ESI_RESEND_API_KEY?.trim();
  const from = input.from?.trim() || productFromAddress();
  if (!apiKey || !from) {
    console.error("[resend] not configured: missing ESI_RESEND_API_KEY or ESI_EMAIL_FROM");
    return { ok: false, reason: "not_configured" };
  }

  const to = input.to.map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!to.length) {
    return { ok: false, reason: "not_configured" };
  }

  const attachments = withInlineLogoAttachment(input.html, input.attachments);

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
      ...(attachments?.length
        ? {
            attachments: attachments.map((a) => ({
              filename: a.filename,
              content: a.content,
              ...(a.contentId ? { content_id: a.contentId } : {}),
            })),
          }
        : {}),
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

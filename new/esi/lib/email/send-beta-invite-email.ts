import { env } from "@/config/env";
import { buildCheckoutPath } from "@/lib/pricing/tiers";

export type BetaInviteEmailInput = {
  to: string;
  inviteCode: string;
};

export type BetaInviteEmailResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "send_failed"; detail?: string };

function checkoutUrl(inviteCode: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const path = buildCheckoutPath({ invite: inviteCode });
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function buildHtml(input: BetaInviteEmailInput): string {
  const checkout = checkoutUrl(input.inviteCode);
  return `<!DOCTYPE html>
<html>
<body style="font-family: Georgia, 'Times New Roman', serif; color: #1a1a1a; line-height: 1.6; max-width: 560px; margin: 0 auto; padding: 32px 24px;">
  <p style="font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #666;">Esi · Beta</p>
  <h1 style="font-size: 28px; font-weight: 500; margin: 0 0 16px;">You're in.</h1>
  <p>You've been accepted into the Esi Beta program. Use your personal invite code below to activate Pro access.</p>
  <p style="font-size: 22px; font-weight: 600; letter-spacing: 0.06em; margin: 24px 0;">${input.inviteCode}</p>
  <p><a href="${checkout}" style="display: inline-block; background: #1a1a1a; color: #fff; text-decoration: none; padding: 12px 20px; border-radius: 999px;">Begin checkout →</a></p>
  <p style="font-size: 14px; color: #555;">Or paste the code at checkout: <a href="${checkout}">${checkout}</a></p>
  <p style="font-size: 13px; color: #888; margin-top: 32px;">— Esi</p>
</body>
</html>`;
}

function buildText(input: BetaInviteEmailInput): string {
  const checkout = checkoutUrl(input.inviteCode);
  return `You're in — Esi Beta

You've been accepted into the Esi Beta program.

Your invite code: ${input.inviteCode}

Begin checkout: ${checkout}

— Esi`;
}

/** Send beta invite email via Resend HTTP API. */
export async function sendBetaInviteEmail(input: BetaInviteEmailInput): Promise<BetaInviteEmailResult> {
  const apiKey = env.ESI_RESEND_API_KEY?.trim();
  const from = env.ESI_EMAIL_FROM?.trim();
  if (!apiKey || !from) {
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
      to: [input.to.trim().toLowerCase()],
      subject: "You're in — your Esi Beta invite code",
      html: buildHtml(input),
      text: buildText(input),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return { ok: false, reason: "send_failed", detail: detail.slice(0, 500) };
  }

  const payload = (await res.json()) as { id?: string };
  return { ok: true, id: payload.id ?? "sent" };
}

export function isBetaEmailConfigured(): boolean {
  return Boolean(env.ESI_RESEND_API_KEY?.trim() && env.ESI_EMAIL_FROM?.trim());
}

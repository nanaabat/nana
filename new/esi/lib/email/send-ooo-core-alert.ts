import { getPrimaryAdminEmail } from "@/lib/billing/admin";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { ESI_EMAIL, emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export async function sendOooCoreDownAlert(input: {
  tier: "test" | "main";
  endpoint: string;
  detail?: string | null;
  source?: string | null;
}) {
  // Core pages are noisy — one primary admin only, not the full ESI_ADMIN_EMAILS list.
  const admin = getPrimaryAdminEmail();
  if (!admin) return { ok: false as const, reason: "no_admins" as const };
  const admins = [admin];

  const adminUrl = `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}/admin/ops?category=issues`;
  const label = input.tier === "main" ? "ooo-esi-main (prod)" : "ooo-esi-test";
  const subject = `[OOO Core DOWN] ${label}`;
  const detail = input.detail?.trim() || "Health check failed";
  const source = input.source?.trim() || "watchdog";

  const text = `OOO Core is unreachable

Tier: ${label}
Endpoint: ${input.endpoint}
Detail: ${detail}
Source: ${source}

Ops: ${adminUrl}

Goal: Core should stay warm (cron keep-alive). Investigate Render / deploy immediately.
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>OOO Core is unreachable</strong></p>
  <p style="margin:0 0 8px;"><strong>Tier:</strong> ${escHtml(label)}</p>
  <p style="margin:0 0 8px;"><strong>Endpoint:</strong> ${escHtml(input.endpoint)}</p>
  <p style="margin:0 0 8px;"><strong>Detail:</strong> ${escHtml(detail)}</p>
  <p style="margin:0 0 16px;"><strong>Source:</strong> ${escHtml(source)}</p>
  <p style="margin:0 0 16px;">CAD geometry stays in the file; History pauses until Core recovers. Fix Render / deploy so this does not recur.</p>
  <p style="margin:0;">${emailCta(adminUrl, "Open Ops issues")}</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · OOO Core",
    title: "Core down",
    bodyHtml,
    includeSocial: false,
    theme: "light",
  });

  return sendResendEmail({ to: admins, subject, html, text, replyTo: productReplyTo() });
}

export async function sendOooCoreRecoveredAlert(input: {
  tier: "test" | "main";
  endpoint: string;
  downtimeHint?: string | null;
}) {
  const admin = getPrimaryAdminEmail();
  if (!admin) return { ok: false as const, reason: "no_admins" as const };
  const admins = [admin];

  const label = input.tier === "main" ? "ooo-esi-main (prod)" : "ooo-esi-test";
  const subject = `[OOO Core recovered] ${label}`;
  const hint = input.downtimeHint?.trim() || "";

  const text = `OOO Core is back

Tier: ${label}
Endpoint: ${input.endpoint}
${hint ? `Note: ${hint}\n` : ""}
Rhino clients should auto-resume History within ~1s of recovery.
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>OOO Core is back</strong></p>
  <p style="margin:0 0 8px;"><strong>Tier:</strong> ${escHtml(label)}</p>
  <p style="margin:0 0 8px;"><strong>Endpoint:</strong> ${escHtml(input.endpoint)}</p>
  ${hint ? `<p style="margin:0 0 16px;">${escHtml(hint)}</p>` : ""}
  <p style="margin:0;">Rhino clients auto-resume History within about 1 second of recovery.</p>`;

  const html = renderEsiEmail({
    eyebrow: "Esi · OOO Core",
    title: "Core recovered",
    bodyHtml,
    includeSocial: false,
    theme: "light",
  });

  return sendResendEmail({ to: admins, subject, html, text, replyTo: productReplyTo() });
}

import { isResendConfigured, sendResendEmail } from "@/lib/email/resend";
import {
  ESI_EMAIL,
  emailCta,
  escHtml,
  renderEsiEmail,
  withEmailSocialText,
} from "@/lib/email/layout";

export type VaultCollaboratorInviteEmailInput = {
  to: string;
  vaultTitle: string;
  inviterLabel: string;
  role: string;
  acceptUrl: string;
};

export type VaultCollaboratorInviteEmailResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not_configured" | "send_failed"; detail?: string };

function buildHtml(input: VaultCollaboratorInviteEmailInput): string {
  const bodyHtml = `
  <p style="margin:0 0 16px;">${escHtml(input.inviterLabel)} invited you to collaborate on <strong style="color:#ffffff;">${escHtml(input.vaultTitle)}</strong> as <strong style="color:#ffffff;">${escHtml(input.role)}</strong>.</p>
  <p style="margin:0 0 16px;">Accept to get vault access, team chat, and shared history tips for Desk and Echo.</p>
  <p style="margin:0 0 16px;">${emailCta(input.acceptUrl, "Accept invite →")}</p>
  <p style="margin:0;font-size:14px;color:#9a9a9a;">If you do not have an Esi account yet, create one with this email, then open the link again.</p>`;

  return renderEsiEmail({
    eyebrow: "Esi · Vault",
    title: "You're invited.",
    bodyHtml,
  });
}

function buildText(input: VaultCollaboratorInviteEmailInput): string {
  return withEmailSocialText(`You're invited to ${input.vaultTitle}

${input.inviterLabel} invited you to collaborate as ${input.role}.

Accept: ${input.acceptUrl}

If you do not have an Esi account yet, create one with this email, then open the link again.

Esi`);
}

export async function sendVaultCollaboratorInviteEmail(
  input: VaultCollaboratorInviteEmailInput
): Promise<VaultCollaboratorInviteEmailResult> {
  return sendResendEmail({
    to: [input.to],
    subject: `Invite: collaborate on ${input.vaultTitle}`,
    html: buildHtml(input),
    text: buildText(input),
    replyTo: ESI_EMAIL.replyTo,
  });
}

export function isVaultInviteEmailConfigured(): boolean {
  return isResendConfigured();
}

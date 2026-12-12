import { getApplicationNotifyRecipients } from "@/lib/billing/admin";
import { productReplyTo } from "@/lib/config/doud-domain-env";
import { env } from "@/config/env";
import {
  cadLaneSubjectPrefix,
  resolveCadApplicationLane,
  type CadApplicationLane,
} from "@/lib/beta/cad-application-lane";
import { ESI_EMAIL, emailCta, escHtml, renderEsiEmail } from "@/lib/email/layout";
import { sendResendEmail } from "@/lib/email/resend";

export type BetaApplicationNotifyInput = {
  applicantEmail: string;
  introCallBookedAt: string;
  introHostEmail?: string | null;
  introHostName?: string | null;
  phone?: string | null;
  cadSoftwares?: string | null;
  /** Raw CAD ids for lane routing (preferred over labels). */
  cadSoftwareIds?: string[] | null;
  versioningTools?: string | null;
  toolsOther?: string | null;
};

export async function sendBetaApplicationNotify(input: BetaApplicationNotifyInput) {
  const admins = getApplicationNotifyRecipients();
  if (!admins.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }

  const lane: CadApplicationLane = resolveCadApplicationLane(input.cadSoftwareIds);
  const lanePrefix = cadLaneSubjectPrefix(lane);
  const adminUrl = `${ESI_EMAIL.siteUrl.replace(/\/$/, "")}/admin/application?lane=${lane}`;
  const when = new Date(input.introCallBookedAt).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York",
  });

  const hostDetail = input.introHostEmail
    ? `${input.introHostName ? `${input.introHostName} · ` : ""}${input.introHostEmail}`
    : null;
  const phone = input.phone?.trim() || "(none)";
  const cad = input.cadSoftwares?.trim() || "(none)";
  const versioning = input.versioningTools?.trim() || "(none)";
  const other = input.toolsOther?.trim() || "";

  const subject = `${lanePrefix} Beta application · ${input.applicantEmail}`;
  const text = `New Esi beta application (${lanePrefix})

Applicant: ${input.applicantEmail}
Phone: ${phone}
Intro call: ${when}
${hostDetail ? `Host: ${hostDetail}\n` : ""}CAD / design: ${cad}
Versioning / sync: ${versioning}
${other ? `Other tools: ${other}\n` : ""}
Lane: ${lane}
Review in admin: ${adminUrl}
`;

  const bodyHtml = `
  <p style="margin:0 0 12px;"><strong>Lane:</strong> ${escHtml(lanePrefix)}</p>
  <p style="margin:0 0 12px;"><strong>Applicant:</strong> ${escHtml(input.applicantEmail)}</p>
  <p style="margin:0 0 12px;"><strong>Phone:</strong> ${escHtml(phone)}</p>
  <p style="margin:0 0 12px;"><strong>Intro call:</strong> ${escHtml(when)}</p>
  ${hostDetail ? `<p style="margin:0 0 12px;"><strong>Host:</strong> ${escHtml(hostDetail)}</p>` : ""}
  <p style="margin:0 0 12px;"><strong>CAD / design:</strong> ${escHtml(cad)}</p>
  <p style="margin:0 0 12px;"><strong>Versioning / sync:</strong> ${escHtml(versioning)}</p>
  ${other ? `<p style="margin:0 0 12px;"><strong>Other tools:</strong> ${escHtml(other)}</p>` : ""}
  <p style="margin:16px 0 0;">${emailCta(adminUrl, "Open applications")}</p>`;

  const html = renderEsiEmail({
    eyebrow: `Esi · Beta · ${lanePrefix}`,
    title: "New beta application",
    bodyHtml,
    includeSocial: false,
  });

  return sendResendEmail({
    to: admins,
    subject,
    html,
    text,
    replyTo: productReplyTo(),
  });
}

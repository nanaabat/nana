import { parseAdminEmails } from "@/lib/billing/admin";
import { env } from "@/config/env";
import {
  cadLaneSubjectPrefix,
  resolveCadApplicationLane,
  type CadApplicationLane,
} from "@/lib/beta/cad-application-lane";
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
  const admins = parseAdminEmails();
  if (!admins.length) {
    return { ok: false as const, reason: "no_admins" as const };
  }

  const lane: CadApplicationLane = resolveCadApplicationLane(input.cadSoftwareIds);
  const lanePrefix = cadLaneSubjectPrefix(lane);
  const adminUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/application?lane=${lane}`;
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

  const html = `<!DOCTYPE html>
<html><body style="font-family: Georgia, serif; line-height: 1.6; max-width: 560px; margin: 0 auto; padding: 24px;">
  <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #666;">Esi · Beta · ${lanePrefix}</p>
  <h1 style="font-size: 22px; font-weight: 500;">New beta application</h1>
  <p><strong>Lane:</strong> ${lanePrefix}</p>
  <p><strong>Applicant:</strong> ${input.applicantEmail}</p>
  <p><strong>Phone:</strong> ${phone}</p>
  <p><strong>Intro call:</strong> ${when}</p>
  ${hostDetail ? `<p><strong>Host:</strong> ${hostDetail}</p>` : ""}
  <p><strong>CAD / design:</strong> ${cad}</p>
  <p><strong>Versioning / sync:</strong> ${versioning}</p>
  ${other ? `<p><strong>Other tools:</strong> ${other}</p>` : ""}
  <p><a href="${adminUrl}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;">Open admin</a></p>
</body></html>`;

  return sendResendEmail({ to: admins, subject, html, text, replyTo: "admin@tryesi.com" });
}

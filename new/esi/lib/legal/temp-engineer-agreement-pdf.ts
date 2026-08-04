import type { TempEngineerAccessRow } from "@/lib/db/temporary-engineer-access";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";
import { buildSimpleTextPdf } from "@/lib/legal/simple-text-pdf";
import { buildTempEngineerAgreementPlainText } from "@/lib/legal/temp-engineer-agreement-copy";

export function tempEngineerRowToPlainText(
  row: TempEngineerAccessRow,
  generatedAt = new Date().toISOString(),
): string {
  return buildTempEngineerAgreementPlainText({
    engineerName: row.name,
    engineerEmail: row.email,
    status: row.status,
    agreementVersion: row.agreement_version || TEMP_ENGINEER_AGREEMENT.version,
    signedAt: row.agreement_signed_at,
    signedIp: row.agreement_signed_ip,
    signedUserAgent: row.agreement_signed_user_agent,
    accessStartAt: row.access_start_at,
    accessEndAt: row.access_end_at,
    systemsInScope: row.systems_in_scope,
    compensationSummary: row.compensation_summary,
    invitedBy: row.invited_by,
    generatedAt,
  });
}

export function buildTempEngineerAgreementPdf(row: TempEngineerAccessRow): Uint8Array {
  return buildSimpleTextPdf(tempEngineerRowToPlainText(row));
}

/** One PDF containing every signed agreement, separated by page breaks. */
export function buildAllSignedTempEngineerAgreementsPdf(
  rows: TempEngineerAccessRow[],
): Uint8Array {
  const generatedAt = new Date().toISOString();
  const signed = rows
    .filter((r) => Boolean(r.agreement_signed_at))
    .sort((a, b) => String(b.agreement_signed_at).localeCompare(String(a.agreement_signed_at)));

  const parts: string[] = [
    "ESI TEMPORARY ENGINEER SIGNED AGREEMENTS PACK",
    `Generated: ${generatedAt}`,
    `Count: ${signed.length}`,
    "",
  ];

  if (signed.length === 0) {
    parts.push("No signed temporary engineer agreements yet.");
  } else {
    signed.forEach((row, index) => {
      parts.push("=".repeat(72));
      parts.push(`SIGNED AGREEMENT ${index + 1} OF ${signed.length}`);
      parts.push("=".repeat(72));
      parts.push("");
      parts.push(tempEngineerRowToPlainText(row, generatedAt));
      parts.push("");
      parts.push("");
    });
  }

  return buildSimpleTextPdf(parts.join("\n"));
}

import { jsonError } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { getTempEngineerById } from "@/lib/db/temporary-engineer-access";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";
import { buildSimpleTextPdf } from "@/lib/legal/simple-text-pdf";
import { buildTempEngineerAgreementPlainText } from "@/lib/legal/temp-engineer-agreement-copy";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  const { id } = await params;
  const row = await getTempEngineerById(id);
  if (!row) {
    return jsonError(request, 404, {
      code: "not_found",
      message: "Temporary engineer record not found",
    });
  }

  const plain = buildTempEngineerAgreementPlainText({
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
    generatedAt: new Date().toISOString(),
  });

  const pdf = buildSimpleTextPdf(plain);
  const safeEmail = row.email.replace(/[^a-z0-9._-]+/gi, "_");
  const filename = `esi-temp-engineer-agreement-${safeEmail}.pdf`;

  return new Response(Buffer.from(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

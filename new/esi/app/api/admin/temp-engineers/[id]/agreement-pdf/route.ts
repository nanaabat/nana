import { jsonError } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { getTempEngineerById } from "@/lib/db/temporary-engineer-access";
import { buildTempEngineerAgreementPdf } from "@/lib/legal/temp-engineer-agreement-pdf";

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

  const pdf = buildTempEngineerAgreementPdf(row);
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

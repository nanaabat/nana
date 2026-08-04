import { jsonError } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { listTempEngineerAccess } from "@/lib/db/temporary-engineer-access";
import { buildAllSignedTempEngineerAgreementsPdf } from "@/lib/legal/temp-engineer-agreement-pdf";

/** Download one PDF containing every signed temporary engineer agreement. */
export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  const rows = await listTempEngineerAccess({ limit: 500 });
  const signed = rows.filter((r) => Boolean(r.agreement_signed_at));
  if (signed.length === 0) {
    return jsonError(request, 404, {
      code: "none_signed",
      message: "No signed temporary engineer agreements yet",
    });
  }

  const pdf = buildAllSignedTempEngineerAgreementsPdf(rows);
  const day = new Date().toISOString().slice(0, 10);
  const filename = `esi-temp-engineer-agreements-signed-${day}.pdf`;

  return new Response(Buffer.from(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

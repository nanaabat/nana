import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { markPayoutPaid } from "@/lib/db/head-lead-payouts";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const { id } = await ctx.params;
  if (!id) {
    return jsonError(request, 400, { code: "validation_error", message: "payout id required" });
  }

  let body: {
    payment_method?: string;
    payment_reference?: string;
    invoice_url?: string;
    notes?: string;
    force?: boolean;
  } = {};
  try {
    body = await request.json();
  } catch {
    // empty body ok
  }

  try {
    const result = await markPayoutPaid(id, admin.id, body);
    return jsonOk(request, result);
  } catch (e) {
    return jsonError(request, 400, {
      code: "payout_pay_failed",
      message: e instanceof Error ? e.message : "Could not mark payout paid",
    });
  }
}

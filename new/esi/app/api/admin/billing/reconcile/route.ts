import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  reconcileAllActiveStripeSubscriptions,
  reconcileUserSubscriptionFromStripe,
} from "@/lib/billing/reconcile-stripe-subscriptions";
import { findAuthUserIdByEmail } from "@/lib/db/vault-collaborator-invites";

/**
 * Admin repair: re-sync user_subscriptions from Stripe after AWS RDS migration / restore.
 * POST { email?, user_id?, all?: boolean, limit?: number }
 */
export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "beta_invites");
  if (!gate.ok) return gate.response;

  let body: { email?: string; user_id?: string; all?: boolean; limit?: number } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    if (body.all) {
      const rows = await reconcileAllActiveStripeSubscriptions({
        limit: body.limit ?? 500,
      });
      const synced = rows.filter((r) => r.synced).length;
      const unresolved = rows.filter((r) => !r.synced).length;
      return jsonOk(request, {
        mode: "bulk",
        synced,
        unresolved,
        rows,
      });
    }

    const userId = body.user_id?.trim() || null;
    const email = body.email?.trim().toLowerCase() || null;

    if (!userId && !email) {
      return jsonError(request, 400, {
        code: "target_required",
        message: "Provide email, user_id, or all: true",
      });
    }

    const resolvedUserId = userId || (email ? await findAuthUserIdByEmail(email) : null);
    if (!resolvedUserId) {
      return jsonError(request, 404, {
        code: "user_not_found",
        message: "No auth user for that email",
      });
    }

    const result = await reconcileUserSubscriptionFromStripe({
      userId: resolvedUserId,
      email,
    });

    return jsonOk(request, {
      mode: "single",
      user_id: resolvedUserId,
      email,
      ...result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "reconcile_failed";
    console.error("[admin/billing/reconcile]", message, err);
    return jsonError(request, 502, { code: "reconcile_failed", message });
  }
}

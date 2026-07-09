import { jsonError } from "@/lib/api/http-error";
import { buildOooSessionPayload } from "@/lib/ooo/session";

export type OooBetaAccessOk = { ok: true; userId: string };
export type OooBetaAccessDenied = { ok: false; response: Response };

/** Paid beta: active subscription (or staff email) + OOO modules + hosted Core when on esi-test/main. */
export async function requireOooBetaAccess(
  request: Request,
  userId: string | null,
  email?: string | null
): Promise<OooBetaAccessOk | OooBetaAccessDenied> {
  if (!userId) {
    return {
      ok: false,
      response: jsonError(request, 401, { code: "unauthorized", message: "Sign in first" }),
    };
  }

  let session;
  try {
    session = await buildOooSessionPayload(userId, email);
  } catch (err) {
    console.error("[requireOooBetaAccess]", err);
    return {
      ok: false,
      response: jsonError(request, 503, {
        code: "session_unavailable",
        message: "Could not verify your subscription. Try again in a minute.",
      }),
    };
  }

  if (!session.ready) {
    const message =
      session.block_reason === "subscription_missing"
        ? "Active Esi beta subscription required. Subscribe at /billing."
        : session.block_reason === "subscription_inactive"
          ? "Your beta subscription is not active. Manage billing at /billing."
          : session.block_reason === "hosted_core_missing"
            ? "OOO cloud is not configured on this site yet. Try again shortly."
            : "OOO beta access is not enabled for this account.";
    return {
      ok: false,
      response: jsonError(request, 403, {
        code: session.block_reason ?? "beta_access_denied",
        message,
      }),
    };
  }

  return { ok: true, userId };
}

import { jsonError } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { buildOooSessionPayload } from "@/lib/ooo/session";

export type OooBetaAccessOk = { ok: true; userId: string };
export type OooBetaAccessDenied = { ok: false; response: Response };

export type OooBetaAccessOptions = {
  /**
   * Plugin / EchoSetup downloads do not need hosted OOO Core.
   * When true, allow staff or paid beta even if Core URL is unset on this host.
   */
  allowWithoutHostedCore?: boolean;
};

/** True when session is ready, or download-only and only Core URL is missing. */
export function isOooBetaDownloadAllowed(
  session: { ready: boolean; block_reason?: string | null },
  opts?: OooBetaAccessOptions,
): boolean {
  if (session.ready) return true;
  return Boolean(
    opts?.allowWithoutHostedCore && session.block_reason === "hosted_core_missing",
  );
}

/**
 * Paid beta: active subscription (or staff email) + OOO modules.
 * Hosted Core is required by default (session / connect); downloads can opt out.
 * Always pass email when available so staff bypass works (ESI_ADMIN_EMAILS / team admins).
 */
export async function requireOooBetaAccess(
  request: Request,
  userId: string | null,
  email?: string | null,
  opts?: OooBetaAccessOptions,
): Promise<OooBetaAccessOk | OooBetaAccessDenied> {
  if (!userId) {
    return {
      ok: false,
      response: jsonError(request, 401, { code: "unauthorized", message: "Sign in first" }),
    };
  }

  let resolvedEmail = email?.trim() || null;
  // Safety net: many routes forgot to pass email, which silently disabled staff bypass.
  if (!resolvedEmail) {
    const user = await getCurrentUser();
    if (user?.id === userId) {
      resolvedEmail = user.email?.trim() || null;
    }
  }

  let session;
  try {
    session = await buildOooSessionPayload(userId, resolvedEmail);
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

  if (!isOooBetaDownloadAllowed(session, opts)) {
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

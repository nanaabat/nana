import { jsonError } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { hasTempEngineerOooGrant } from "@/lib/billing/grant-temp-engineer-ooo";
import {
  resolveOooAccess,
  shouldRequirePaidSubscription,
  subscriptionSummaryFromRow,
} from "@/lib/billing/require-subscription";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import {
  getEffectiveOOOEntitlements,
  isModuleEnabled,
  type OOOEntitlementsPayload,
} from "@/lib/ooo/entitlements";

export type OooBetaDownloadOk = {
  ok: true;
  userId: string;
  entitlements: OOOEntitlementsPayload;
};

export type OooBetaDownloadDenied = { ok: false; response: Response };

/**
 * Fast gate for Dood / EchoSetup downloads.
 * Skips full OOO session (mist grants, vault links, host models, Core JWT mint)
 * so Content-Disposition can return without multi-second TTFB.
 */
export async function requireOooBetaAccessForDownload(
  request: Request,
  userId: string | null,
  email?: string | null,
): Promise<OooBetaDownloadOk | OooBetaDownloadDenied> {
  if (!userId) {
    return {
      ok: false,
      response: jsonError(request, 401, { code: "unauthorized", message: "Sign in first" }),
    };
  }

  let resolvedEmail = email?.trim() || null;
  if (!resolvedEmail) {
    const user = await getCurrentUser();
    if (user?.id === userId) {
      resolvedEmail = user.email?.trim() || null;
    }
  }

  try {
    const [entitlements, subRow, isStaff, isTempEngineerOoo] = await Promise.all([
      getEffectiveOOOEntitlements(userId),
      fetchUserSubscription(userId),
      resolvedEmail ? isEmailAdmin(resolvedEmail) : Promise.resolve(false),
      resolvedEmail ? hasTempEngineerOooGrant(resolvedEmail) : Promise.resolve(false),
    ]);

    const subscription = subscriptionSummaryFromRow(subRow);
    const access = resolveOooAccess({
      requireSubscription: shouldRequirePaidSubscription(),
      subscription,
      hasCommitModule: isModuleEnabled(entitlements, "OOO-COMMIT-1"),
      isStaff,
      isTempEngineerOoo,
    });

    if (!access.ready) {
      const message =
        access.block_reason === "subscription_missing"
          ? "Active Esi beta subscription required. Subscribe at /billing."
          : access.block_reason === "subscription_inactive"
            ? "Your beta subscription is not active. Manage billing at /billing."
            : "OOO beta access is not enabled for this account.";
      return {
        ok: false,
        response: jsonError(request, 403, {
          code: access.block_reason ?? "beta_access_denied",
          message,
        }),
      };
    }

    return { ok: true, userId, entitlements };
  } catch (err) {
    console.error("[requireOooBetaAccessForDownload]", err);
    return {
      ok: false,
      response: jsonError(request, 503, {
        code: "session_unavailable",
        message: "Could not verify your subscription. Try again in a minute.",
      }),
    };
  }
}

import { jsonError } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { hasTempEngineerOooGrant } from "@/lib/billing/grant-temp-engineer-ooo";
import {
  isSubscriptionRowActive,
  resolveOooAccess,
  shouldRequirePaidSubscription,
  subscriptionSummaryFromRow,
} from "@/lib/billing/require-subscription";
import { planSlugFromProduct } from "@/lib/billing/resolve-plan";
import { fetchUserSubscription, fetchUserSubscriptionAdmin } from "@/lib/db/subscriptions";
import {
  lookupDeviceLease,
  readDeviceLeaseHeader,
} from "@/lib/echo/device-lease";
import {
  getDeploymentCeilingModules,
  getEffectiveOOOEntitlements,
  isModuleEnabled,
  type OOOEntitlementsPayload,
} from "@/lib/ooo/entitlements";

export type OooBetaDownloadOk = {
  ok: true;
  userId: string;
  /** Email used for staff / plan gates (cookie user or device lease). */
  email: string | null;
  entitlements: OOOEntitlementsPayload;
  /** True when a valid device lease soft-allowed the download past a billing blip. */
  leaseGrace?: boolean;
};

export type OooBetaDownloadDenied = { ok: false; response: Response };

export type OooBetaDownloadOptions = {
  /**
   * Apple-style plugin update path: a valid device lease (parking permit) may
   * download even when live subscription lookup throws or is briefly unavailable.
   * Setup script downloads should leave this false (strict billing).
   */
  leaseGrace?: boolean;
};

function ceilingEntitlements(): OOOEntitlementsPayload {
  const { modules, ceiling_source } = getDeploymentCeilingModules();
  return {
    modules,
    bundle_hint: null,
    source: ceiling_source === "env" ? "env" : "default",
  };
}

/**
 * Fast gate for Dood / EchoSetup downloads.
 * Skips full OOO session (mist grants, vault links, host models, Core JWT mint)
 * so Content-Disposition can return without multi-second TTFB.
 *
 * With `leaseGrace`, a valid `x-echo-device-lease` is enough to serve the plugin
 * zip when billing/entitlement reads fail (device trust first, commerce second).
 */
export async function requireOooBetaAccessForDownload(
  request: Request,
  userId: string | null,
  email?: string | null,
  opts?: OooBetaDownloadOptions,
): Promise<OooBetaDownloadOk | OooBetaDownloadDenied> {
  const leaseGrace = Boolean(opts?.leaseGrace);
  let resolvedUserId = userId?.trim() || null;
  let resolvedEmail = email?.trim() || null;
  let leaseValid = false;

  const leaseToken = readDeviceLeaseHeader(request.headers);
  if (leaseToken) {
    try {
      const row = await lookupDeviceLease(leaseToken);
      if (row?.user_id) {
        leaseValid = true;
        if (!resolvedUserId) resolvedUserId = row.user_id;
        if (!resolvedEmail && row.user_email?.includes("@")) {
          resolvedEmail = row.user_email.trim();
        }
      }
    } catch (err) {
      console.error(
        "[requireOooBetaAccessForDownload] lease lookup",
        err instanceof Error ? err.message.slice(0, 200) : "error",
      );
    }
  }

  if (!resolvedUserId) {
    return {
      ok: false,
      response: jsonError(request, 401, { code: "unauthorized", message: "Sign in first" }),
    };
  }

  if (!resolvedEmail) {
    try {
      const user = await getCurrentUser();
      if (user?.id === resolvedUserId) {
        resolvedEmail = user.email?.trim() || null;
      }
    } catch {
      // ignore
    }
  }

  const allowLeaseGrace = leaseGrace && leaseValid;

  try {
    const [entitlementsSettled, subSettled, staffSettled, tempSettled] = await Promise.allSettled([
      getEffectiveOOOEntitlements(resolvedUserId),
      fetchUserSubscriptionAdmin(resolvedUserId).then(
        (row) => row ?? fetchUserSubscription(resolvedUserId),
      ),
      resolvedEmail ? isEmailAdmin(resolvedEmail) : Promise.resolve(false),
      resolvedEmail ? hasTempEngineerOooGrant(resolvedEmail) : Promise.resolve(false),
    ]);

    const billingLookupFailed =
      entitlementsSettled.status === "rejected" || subSettled.status === "rejected";

    if (billingLookupFailed) {
      console.error("[requireOooBetaAccessForDownload] billing lookup failed", {
        entitlements:
          entitlementsSettled.status === "rejected"
            ? String(entitlementsSettled.reason).slice(0, 200)
            : "ok",
        subscription:
          subSettled.status === "rejected" ? String(subSettled.reason).slice(0, 200) : "ok",
      });
      if (allowLeaseGrace) {
        return {
          ok: true,
          userId: resolvedUserId,
          email: resolvedEmail,
          entitlements:
            entitlementsSettled.status === "fulfilled"
              ? entitlementsSettled.value
              : ceilingEntitlements(),
          leaseGrace: true,
        };
      }
      return {
        ok: false,
        response: jsonError(request, 503, {
          code: "session_unavailable",
          message: "Could not verify your subscription. Try again in a minute.",
        }),
      };
    }

    const entitlements = entitlementsSettled.value;
    const subRow = subSettled.value;
    const isStaff = staffSettled.status === "fulfilled" ? staffSettled.value : false;
    const isTempEngineerOoo = tempSettled.status === "fulfilled" ? tempSettled.value : false;

    const subscription = subscriptionSummaryFromRow(subRow);
    const access = resolveOooAccess({
      requireSubscription: shouldRequirePaidSubscription(),
      subscription,
      hasCommitModule: isModuleEnabled(entitlements, "OOO-COMMIT-1"),
      isStaff,
      isTempEngineerOoo,
    });

    const modelPlan = planSlugFromProduct(subRow?.product);
    const betaSeat =
      isSubscriptionRowActive(subRow) &&
      (modelPlan === "beta" || modelPlan === "plus" || modelPlan === "pro_plus");
    if (!access.ready && !betaSeat && !isStaff) {
      // Device already parked (lease): serve plugin updates; billing can catch up later.
      if (allowLeaseGrace) {
        console.warn(
          "[requireOooBetaAccessForDownload] lease grace: billing not ready",
          access.block_reason ?? "unknown",
        );
        return {
          ok: true,
          userId: resolvedUserId,
          email: resolvedEmail,
          entitlements,
          leaseGrace: true,
        };
      }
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

    return { ok: true, userId: resolvedUserId, email: resolvedEmail, entitlements };
  } catch (err) {
    console.error("[requireOooBetaAccessForDownload]", err);
    if (allowLeaseGrace) {
      return {
        ok: true,
        userId: resolvedUserId,
        email: resolvedEmail,
        entitlements: ceilingEntitlements(),
        leaseGrace: true,
      };
    }
    return {
      ok: false,
      response: jsonError(request, 503, {
        code: "session_unavailable",
        message: "Could not verify your subscription. Try again in a minute.",
      }),
    };
  }
}

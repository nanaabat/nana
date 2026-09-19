import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { restoreExpiredActiveTesterAccess } from "@/lib/billing/sync-tester-complimentary-seat";
import { recordAdminAccessEvent } from "@/lib/db/admin-access-events";
import { listTesterEngagement } from "@/lib/db/beta-engagement";
import { after } from "next/server";

/** Dedicated Beta Testers roster API (not Issue Care). */
export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "beta_testers");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const url = new URL(request.url);
  const view = url.searchParams.get("view") || "engagement";

  if (view === "engagement" || view === "roster") {
    const testers = await listTesterEngagement();
    after(() => {
      void recordAdminAccessEvent({
        actorEmail: admin.email!,
        actorUserId: admin.id,
        action: "view_engagement",
        resource: "beta_testers",
        meta: { count: testers.length, view },
      });
    });

    const active = testers.filter((t) => !t.discontinuedAt).length;
    const discontinued = testers.filter((t) => t.discontinuedAt).length;
    const silent = testers.filter(
      (t) => !t.discontinuedAt && !t.reportsThisWeek && !t.lastCheckinAt,
    ).length;

    return jsonOk(request, {
      ok: true,
      testers,
      summary: {
        total: testers.length,
        active,
        discontinued,
        silent,
      },
    });
  }

  return jsonError(request, 400, {
    code: "invalid_view",
    message: "view must be engagement or roster",
  });
}

/**
 * Bulk repair: extend program windows + complimentary seats for accepted
 * testers who are still in the roster but lost plan access.
 */
export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "beta_testers");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: { action?: string } = {};
  try {
    body = (await request.json()) as { action?: string };
  } catch {
    return jsonError(request, 400, {
      code: "invalid_json",
      message: "Expected JSON body",
    });
  }

  if (body.action !== "restore_expired_access") {
    return jsonError(request, 400, {
      code: "invalid_action",
      message: 'action must be "restore_expired_access"',
    });
  }

  const summary = await restoreExpiredActiveTesterAccess();

  after(() => {
    void recordAdminAccessEvent({
      actorEmail: admin.email!,
      actorUserId: admin.id,
      action: "restore_expired_access",
      resource: "beta_testers",
      meta: {
        scanned: summary.scanned,
        extended: summary.extended,
        seats_synced: summary.seats_synced,
        skipped_stripe: summary.skipped_stripe,
        skipped_unlinked: summary.skipped_unlinked,
        failed: summary.failed,
      },
    });
  });

  return jsonOk(request, { ok: true, summary });
}

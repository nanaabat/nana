import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import {
  acknowledgeTrustPolicy,
  addTrustException,
  assertKnownTest,
  loadTrustSnapshot,
  recordTrustEvidence,
  reviewTrustVendor,
} from "@/lib/db/trust-program";
import { runAutomatedTrustChecks, runTrustCheck } from "@/lib/trust/checks";

async function requireTrustAdmin(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
    return {
      ok: false as const,
      response: jsonError(request, 403, { code: "forbidden", message: "Admin required" }),
    };
  }
  return { ok: true as const, email: admin.email };
}

export async function GET(request: Request) {
  const gate = await requireTrustAdmin(request);
  if (!gate.ok) return gate.response;
  const snapshot = await loadTrustSnapshot();
  return jsonOk(request, snapshot);
}

export async function POST(request: Request) {
  const gate = await requireTrustAdmin(request);
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(request, 400, { code: "bad_json", message: "Expected JSON." });
  }

  const action = String(body.action || "");
  try {
    if (action === "run_test") {
      const testKey = String(body.testKey || "");
      assertKnownTest(testKey);
      const result = await runTrustCheck(testKey);
      await recordTrustEvidence(gate.email, [result]);
    } else if (action === "run_all") {
      const results = await runAutomatedTrustChecks();
      await recordTrustEvidence(gate.email, results);
    } else if (action === "add_exception") {
      await addTrustException({
        actorEmail: gate.email,
        controlKey: String(body.controlKey || ""),
        reason: String(body.reason || ""),
        expiresOn: String(body.expiresOn || ""),
      });
    } else if (action === "ack_policy") {
      await acknowledgeTrustPolicy(gate.email, String(body.policyKey || ""));
    } else if (action === "review_vendor") {
      await reviewTrustVendor({
        actorEmail: gate.email,
        vendorKey: String(body.vendorKey || ""),
        dpaOnFile: Boolean(body.dpaOnFile),
        notes: String(body.notes || ""),
        markReviewed: Boolean(body.markReviewed),
      });
    } else {
      return jsonError(request, 400, { code: "bad_action", message: "Unknown action." });
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not update trust records.";
    const status = /not set|not migrated/i.test(message) ? 503 : 400;
    return jsonError(request, status, { code: "trust_write_failed", message });
  }

  const snapshot = await loadTrustSnapshot();
  return jsonOk(request, snapshot);
}

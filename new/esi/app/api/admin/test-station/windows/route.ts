import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { parseTestWindows } from "@/lib/beta/join-beta-program";
import {
  listAcceptedTestersWithWindows,
  updateTesterTestWindows,
} from "@/lib/beta/test-station";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  const testers = await listAcceptedTestersWithWindows();
  return jsonOk(request, {
    testers,
    missing_windows: testers.filter((t) => t.missingWindows),
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  let body: {
    email?: string;
    betaRequestId?: string | null;
    name?: string | null;
    testWindows?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const email = body.email?.trim().toLowerCase() || "";
  if (!email || !email.includes("@")) {
    return jsonError(request, 400, { code: "missing_email", message: "email required" });
  }

  const testWindows = parseTestWindows(body.testWindows);
  if (!testWindows.length) {
    return jsonError(request, 400, {
      code: "test_windows_required",
      message: "At least one Mon–Fri 9–20 ET window required",
    });
  }

  const result = await updateTesterTestWindows({
    email,
    testWindows,
    name: body.name,
    betaRequestId: body.betaRequestId,
  });
  if (!result.ok) {
    const status = result.reason === "not_accepted_tester" ? 404 : 502;
    return jsonError(request, status, {
      code: result.reason,
      message:
        result.reason === "not_accepted_tester"
          ? "Tester must be an accepted beta request first"
          : result.reason,
    });
  }

  const testers = await listAcceptedTestersWithWindows();
  const updated = testers.find((t) => t.email === email) ?? null;
  return jsonOk(request, { ok: true, tester: updated });
}

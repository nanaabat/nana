import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  inviteTempEngineer,
  listTempEngineerAccess,
  terminateTempEngineer,
  updateTempEngineerProvisioning,
} from "@/lib/db/temporary-engineer-access";
import { isResendConfigured } from "@/lib/email/resend";
import {
  sendTempEngineerAgreementEmail,
  tempEngineerSignUrl,
} from "@/lib/email/send-temp-engineer-agreement-email";

export const maxDuration = 60;

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const status = url.searchParams.get("status") as
    | "invited"
    | "active"
    | "terminated"
    | null;
  const rows = await listTempEngineerAccess({
    limit: 150,
    status: status || undefined,
  });

  return jsonOk(request, {
    ok: true,
    engineers: rows.map((row) => ({
      ...row,
      // Never expose active sign tokens in list; admin gets sign_url only on invite.
      agreement_sign_token: row.agreement_sign_token ? "[set]" : null,
    })),
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "beta_program");
  if (!gate.ok) return gate.response;

  let body: {
    action?: "invite" | "terminate" | "provision";
    name?: string;
    email?: string;
    id?: string;
    access_start_at?: string;
    access_end_at?: string;
    systems_in_scope?: string;
    scope_notes?: string;
    compensation_summary?: string;
    github_username?: string;
    admin_note?: string;
    reason?: string;
    github_provisioned?: boolean;
    docs_access_granted?: boolean;
    ooo_models_granted?: boolean;
    send_email?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const action = body.action ?? "invite";

  if (action === "invite") {
    const ready = await inviteTempEngineer({
      name: body.name ?? "",
      email: body.email ?? "",
      invitedBy: gate.admin.email,
      accessStartAt: body.access_start_at,
      accessEndAt: body.access_end_at,
      systemsInScope: body.systems_in_scope,
      scopeNotes: body.scope_notes,
      compensationSummary: body.compensation_summary,
      githubUsername: body.github_username,
      adminNote: body.admin_note,
    });
    if (!ready.ok) {
      const status =
        ready.reason === "already_active" ? 409 : ready.reason === "validation" ? 400 : 502;
      return jsonError(request, status, {
        code: ready.reason,
        message: ready.detail ?? "Could not invite engineer",
      });
    }

    const signUrl = tempEngineerSignUrl(ready.signToken);
    const shouldEmail = body.send_email !== false;

    if (shouldEmail) {
      if (!isResendConfigured()) {
        return jsonOk(request, {
          ok: true,
          engineer: ready.row,
          sign_url: signUrl,
          email_queued: false,
          warning: "Email not configured; copy the sign link manually",
        });
      }
      after(async () => {
        try {
          await sendTempEngineerAgreementEmail({
            to: ready.row.email,
            name: ready.row.name,
            signUrl,
            accessEndAt: ready.row.access_end_at,
            systemsInScope: ready.row.systems_in_scope,
          });
        } catch (err) {
          console.error("[temp-engineers] background email failed", err);
        }
      });
    }

    return jsonOk(request, {
      ok: true,
      engineer: { ...ready.row, agreement_sign_token: "[set]" },
      sign_url: signUrl,
      email_queued: shouldEmail && isResendConfigured(),
      created: ready.created,
    });
  }

  if (action === "terminate") {
    if (!body.id?.trim()) {
      return jsonError(request, 400, { code: "validation_error", message: "id required" });
    }
    const result = await terminateTempEngineer({
      id: body.id,
      terminatedBy: gate.admin.email,
      reason: body.reason,
    });
    if (!result.ok) {
      const status = result.reason === "already_terminated" ? 409 : 404;
      return jsonError(request, status, {
        code: result.reason,
        message: result.detail ?? "Could not terminate",
      });
    }
    const { revokeTempEngineerOooSeat } = await import("@/lib/billing/grant-temp-engineer-ooo");
    const revoked = await revokeTempEngineerOooSeat(result.row.email);
    return jsonOk(request, {
      ok: true,
      engineer: result.row,
      ooo_seat_revoked: revoked.ok ? revoked.revoked : false,
    });
  }

  if (action === "provision") {
    if (!body.id?.trim()) {
      return jsonError(request, 400, { code: "validation_error", message: "id required" });
    }
    const result = await updateTempEngineerProvisioning({
      id: body.id,
      githubProvisioned: body.github_provisioned,
      docsAccessGranted: body.docs_access_granted,
      oooModelsGranted: body.ooo_models_granted,
      githubUsername: body.github_username,
    });
    if (!result.ok) {
      return jsonError(request, 404, {
        code: result.reason,
        message: result.detail ?? "Could not update provisioning",
      });
    }

    let ooo_seat:
      | { ok: true; userId: string; current_period_end: string }
      | { ok: false; reason: string; detail?: string }
      | { ok: true; revoked: boolean }
      | null = null;

    if (body.ooo_models_granted === true) {
      const { grantTempEngineerOooSeat } = await import("@/lib/billing/grant-temp-engineer-ooo");
      ooo_seat = await grantTempEngineerOooSeat({
        email: result.row.email,
        accessEndAt: result.row.access_end_at,
      });
    } else if (body.ooo_models_granted === false) {
      const { revokeTempEngineerOooSeat } = await import("@/lib/billing/grant-temp-engineer-ooo");
      ooo_seat = await revokeTempEngineerOooSeat(result.row.email);
    }

    return jsonOk(request, { ok: true, engineer: result.row, ooo_seat });
  }

  return jsonError(request, 400, {
    code: "validation_error",
    message: 'action must be "invite", "terminate", or "provision"',
  });
}

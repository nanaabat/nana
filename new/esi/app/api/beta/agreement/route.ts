import { jsonError, jsonOk } from "@/lib/api/http-error";
import { canAccessBetaHub } from "@/lib/beta/hub-access";
import {
  getAgreementSnapshotForEmail,
  signBetaAgreementInApp,
} from "@/lib/beta/agreement";
import { getCurrentUser } from "@/lib/auth/session";

export async function GET(request: Request) {
  const access = await canAccessBetaHub();
  if (!access.ok || !access.email) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Beta hub is for beta testers and staff",
    });
  }
  const snapshot = await getAgreementSnapshotForEmail(access.email);
  return jsonOk(request, { ok: true, agreement: snapshot });
}

export async function POST(request: Request) {
  const access = await canAccessBetaHub();
  if (!access.ok || !access.email || !access.userId) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Beta hub is for beta testers and staff",
    });
  }

  let body: { accepted?: boolean; name?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }
  if (!body.accepted) {
    return jsonError(request, 400, {
      code: "acceptance_required",
      message: "You must accept the Beta Program Agreement",
    });
  }

  const user = await getCurrentUser();
  const result = await signBetaAgreementInApp({
    email: access.email,
    name:
      typeof body.name === "string"
        ? body.name
        : ((user as { user_metadata?: { full_name?: string } } | null)?.user_metadata
            ?.full_name ?? null),
    userId: access.userId,
    request,
  });

  if (!result.ok) {
    return jsonError(request, 409, {
      code: result.reason,
      message: result.detail || "Could not record signature",
    });
  }

  return jsonOk(request, {
    ok: true,
    already_signed: Boolean(result.already_signed),
    agreement: result.snapshot,
  });
}

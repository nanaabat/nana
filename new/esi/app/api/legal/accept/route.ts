import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  clientIpFromRequest,
  clientUserAgentFromRequest,
  recordLegalAcceptance,
} from "@/lib/db/legal-acceptances";
import {
  PRIVACY_POLICY,
  TERMS_OF_SERVICE,
  type LegalAcceptanceSource,
} from "@/lib/legal/legal-docs";

const ALLOWED_SOURCES: LegalAcceptanceSource[] = [
  "signup",
  "checkout",
  "head_lead_apply",
];

/**
 * Record acceptance of public Terms (+ Privacy) when a form refers the user to them.
 * Auth preferred; email allowed for pre-auth apply flows.
 */
export async function POST(request: Request) {
  let body: {
    accepted?: boolean;
    source?: string;
    email?: string;
    docs?: Array<"terms" | "privacy">;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  if (!body.accepted) {
    return jsonError(request, 400, {
      code: "acceptance_required",
      message: "Acceptance required",
    });
  }

  const source = body.source as LegalAcceptanceSource | undefined;
  if (!source || !ALLOWED_SOURCES.includes(source)) {
    return jsonError(request, 400, { code: "invalid_source", message: "Invalid source" });
  }

  const user = await getCurrentUser();
  const email = (body.email?.trim() || user?.email || "").toLowerCase() || null;
  if (!user && !email) {
    return jsonError(request, 401, {
      code: "auth_or_email_required",
      message: "Sign in or provide email to record acceptance",
    });
  }

  const docs = body.docs?.length ? body.docs : (["terms", "privacy"] as const);
  const ip = clientIpFromRequest(request);
  const userAgent = clientUserAgentFromRequest(request);
  const ids: string[] = [];

  for (const doc of docs) {
    const meta =
      doc === "terms"
        ? { slug: TERMS_OF_SERVICE.slug, version: TERMS_OF_SERVICE.version }
        : { slug: PRIVACY_POLICY.slug, version: PRIVACY_POLICY.version };
    const result = await recordLegalAcceptance({
      userId: user?.id ?? null,
      email,
      docSlug: meta.slug,
      docVersion: meta.version,
      source,
      ip,
      userAgent,
    });
    if (result.ok) ids.push(result.id);
  }

  return jsonOk(request, {
    ok: true,
    recorded: ids.length,
    terms_version: TERMS_OF_SERVICE.version,
    privacy_version: PRIVACY_POLICY.version,
  });
}

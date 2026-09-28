import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { campusTermsCoverUser } from "@/lib/db/doud-campus-cover";
import { getDoudUxConsent, upsertDoudUxConsent } from "@/lib/db/doud-ux-consent";
import { parseDoudUxConsentSource } from "@/lib/doud/ux-consent";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  const campus = await campusTermsCoverUser({ id: user.id, email: user.email });
  const row = await getDoudUxConsent(user.id);
  return jsonOk(request, {
    opted_in: campus || row?.opted_in === true,
    campus_terms: campus,
    decided_at: row?.decided_at ?? null,
    source: campus ? "doud_campus_terms" : (row?.source ?? null),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  let body: { opted_in?: unknown; source?: unknown; host?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }
  const campus = await campusTermsCoverUser({ id: user.id, email: user.email });
  const row = await upsertDoudUxConsent({
    userId: user.id,
    optedIn: campus || body.opted_in === true,
    source: campus ? "doud_campus_terms" : parseDoudUxConsentSource(body.source),
    host: body.host != null ? String(body.host).slice(0, 40) : null,
  });
  return jsonOk(request, {
    opted_in: campus || row?.opted_in === true,
    campus_terms: campus,
    decided_at: row?.decided_at ?? null,
    source: campus ? "doud_campus_terms" : (row?.source ?? null),
  });
}

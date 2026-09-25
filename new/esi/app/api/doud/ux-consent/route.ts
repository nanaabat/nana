import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getDoudUxConsent, upsertDoudUxConsent } from "@/lib/db/doud-ux-consent";
import { parseDoudUxConsentSource } from "@/lib/doud/ux-consent";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  const row = await getDoudUxConsent(user.id);
  return jsonOk(request, {
    opted_in: row?.opted_in === true,
    decided_at: row?.decided_at ?? null,
    source: row?.source ?? null,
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
  const row = await upsertDoudUxConsent({
    userId: user.id,
    optedIn: body.opted_in === true,
    source: parseDoudUxConsentSource(body.source),
    host: body.host != null ? String(body.host).slice(0, 40) : null,
  });
  return jsonOk(request, {
    opted_in: row?.opted_in === true,
    decided_at: row?.decided_at ?? null,
    source: row?.source ?? null,
  });
}

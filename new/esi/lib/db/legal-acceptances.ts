import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { LegalAcceptanceSource } from "@/lib/legal/legal-docs";

export type LegalAcceptanceInput = {
  userId?: string | null;
  email?: string | null;
  docSlug: string;
  docVersion: string;
  source: LegalAcceptanceSource;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
};

export async function recordLegalAcceptance(
  input: LegalAcceptanceInput,
): Promise<{ ok: true; id: string } | { ok: false; detail: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, detail: "not_configured" };

  const email = input.email?.trim().toLowerCase() || null;
  const { data, error } = await admin
    .from("legal_acceptances")
    .insert({
      user_id: input.userId ?? null,
      email,
      doc_slug: input.docSlug,
      doc_version: input.docVersion,
      source: input.source,
      ip: input.ip?.trim() || null,
      user_agent: input.userAgent?.trim().slice(0, 512) || null,
      metadata: input.metadata ?? {},
    })
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { ok: false, detail: error?.message ?? "insert_failed" };
  }
  return { ok: true, id: String((data as { id: string }).id) };
}

/** Best-effort client IP from a Request (behind proxies). */
export function clientIpFromRequest(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || null;
}

export function clientUserAgentFromRequest(request: Request): string | null {
  return request.headers.get("user-agent")?.trim() || null;
}

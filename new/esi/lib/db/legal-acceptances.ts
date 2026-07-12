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

export type LegalAcceptanceRow = {
  id: string;
  user_id: string | null;
  email: string | null;
  doc_slug: string;
  doc_version: string;
  source: string;
  accepted_at: string;
  ip: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
};

export async function listLegalAcceptances(params?: {
  limit?: number;
  docSlug?: string;
  email?: string;
}): Promise<LegalAcceptanceRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let query = admin
    .from("legal_acceptances")
    .select(
      "id, user_id, email, doc_slug, doc_version, source, accepted_at, ip, user_agent, metadata",
    )
    .order("accepted_at", { ascending: false })
    .limit(Math.min(Math.max(params?.limit ?? 100, 1), 500));

  if (params?.docSlug?.trim()) {
    query = query.eq("doc_slug", params.docSlug.trim());
  }
  if (params?.email?.trim()) {
    query = query.ilike("email", params.email.trim().toLowerCase());
  }

  const { data, error } = await query;
  if (error || !data) {
    if (error) console.error("[legal_acceptances] list", error.message);
    return [];
  }

  return (data as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    user_id: (row.user_id as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    doc_slug: String(row.doc_slug),
    doc_version: String(row.doc_version),
    source: String(row.source),
    accepted_at: String(row.accepted_at),
    ip: (row.ip as string | null) ?? null,
    user_agent: (row.user_agent as string | null) ?? null,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
  }));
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

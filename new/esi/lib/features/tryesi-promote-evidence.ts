/**
 * Evidence that a production build has been Promoted (aliased) to tryesi.com.
 * Used as a hard guard before Feature-promote to audience ring `public`.
 *
 * Sources (any one is enough):
 * 1. ESI_LAST_TRYESI_PROMOTE_AT — ISO timestamp env set after GitHub Promote
 * 2. release_promote_events — DB stamp written by a release owner via admin API
 */

import { env } from "@/config/env";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type TryesiEvidenceResult = {
  ok: boolean;
  source: "env" | "db" | "none";
  detail: string;
};

function envPromoteStamp(): TryesiEvidenceResult | null {
  const raw = env.ESI_LAST_TRYESI_PROMOTE_AT?.trim();
  if (!raw) return null;
  const ms = Date.parse(raw);
  if (Number.isNaN(ms)) {
    return {
      ok: false,
      source: "env",
      detail: "ESI_LAST_TRYESI_PROMOTE_AT is set but not a valid ISO date.",
    };
  }
  return {
    ok: true,
    source: "env",
    detail: `ESI_LAST_TRYESI_PROMOTE_AT=${new Date(ms).toISOString()}`,
  };
}

async function dbPromoteStamp(): Promise<TryesiEvidenceResult | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("release_promote_events")
    .select("id, created_at, deployment_uid")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    if (/release_promote_events|relation|does not exist/i.test(error.message)) {
      return null;
    }
    return {
      ok: false,
      source: "db",
      detail: error.message,
    };
  }
  if (!data) return null;
  const created = String((data as { created_at?: string }).created_at ?? "");
  return {
    ok: true,
    source: "db",
    detail: `release_promote_events @ ${created}`,
  };
}

/** Server-side: has tryesi.com Promote evidence for this prod environment? */
export async function getTryesiPromoteEvidence(): Promise<TryesiEvidenceResult> {
  const fromEnv = envPromoteStamp();
  if (fromEnv?.ok) return fromEnv;
  if (fromEnv && !fromEnv.ok) return fromEnv;

  const fromDb = await dbPromoteStamp();
  if (fromDb?.ok) return fromDb;
  if (fromDb && !fromDb.ok) return fromDb;

  return {
    ok: false,
    source: "none",
    detail:
      "No tryesi Promote stamp. After GitHub Promote, set ESI_LAST_TRYESI_PROMOTE_AT (ISO) or record a release_promote_events stamp (release owner).",
  };
}

export async function hasTryesiPromoteEvidence(): Promise<boolean> {
  const r = await getTryesiPromoteEvidence();
  return r.ok;
}

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { TrustCheckResult } from "@/lib/trust/checks";
import {
  buildTrustSnapshot,
  emptyTrustRuntime,
  type TrustEvidence,
  type TrustException,
  type TrustPolicyAck,
  type TrustRuntime,
  type TrustSnapshot,
  type TrustVendorReview,
  utcDate,
} from "@/lib/trust/snapshot";
import { TRUST_POLICY_VERSION, trustControl, trustPolicy, trustTest, trustVendor } from "@/lib/trust/catalog";

type EvidenceDb = {
  id: string;
  test_key: string;
  status: TrustEvidence["status"];
  summary: string;
  actor_email: string;
  created_at: string;
};

type ExceptionDb = {
  id: string;
  control_key: string;
  reason: string;
  accepted_by: string;
  expires_on: string;
  created_at: string;
};

type AckDb = {
  policy_key: string;
  policy_version: string;
  email: string;
  created_at: string;
};

type ReviewDb = {
  vendor_key: string;
  reviewed_on: string | null;
  dpa_on_file: boolean;
  notes: string | null;
};

function missingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist/i.test(error.message || "");
}

export async function loadTrustSnapshot(): Promise<TrustSnapshot> {
  const runtime = await loadTrustRuntime();
  return buildTrustSnapshot(runtime);
}

async function loadTrustRuntime(): Promise<TrustRuntime> {
  const db = createSupabaseServiceRoleClient();
  if (!db) {
    return emptyTrustRuntime("Service role key is not set, so runs and acknowledgements cannot be saved yet.");
  }

  const [evidenceRes, exceptionRes, ackRes, reviewRes] = await Promise.all([
    db
      .from("esi_trust_evidence")
      .select("id, test_key, status, summary, actor_email, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    db
      .from("esi_trust_exceptions")
      .select("id, control_key, reason, accepted_by, expires_on, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    db
      .from("esi_trust_policy_acks")
      .select("policy_key, policy_version, email, created_at")
      .eq("policy_version", TRUST_POLICY_VERSION)
      .order("created_at", { ascending: false })
      .limit(80),
    db.from("esi_trust_vendor_reviews").select("vendor_key, reviewed_on, dpa_on_file, notes"),
  ]);

  const firstError = evidenceRes.error || exceptionRes.error || ackRes.error || reviewRes.error;
  if (firstError) {
    const message = missingTable(firstError)
      ? "Apply migration 20261004213000_trust_program.sql before saving evidence."
      : "Trust records could not be loaded.";
    return emptyTrustRuntime(message);
  }

  const evidence: TrustEvidence[] = ((evidenceRes.data || []) as EvidenceDb[]).map((row) => ({
    id: row.id,
    testKey: row.test_key,
    status: row.status,
    summary: row.summary,
    actorEmail: row.actor_email,
    createdAt: row.created_at,
  }));
  const exceptions: TrustException[] = ((exceptionRes.data || []) as ExceptionDb[]).map((row) => ({
    id: row.id,
    controlKey: row.control_key,
    reason: row.reason,
    acceptedBy: row.accepted_by,
    expiresOn: String(row.expires_on).slice(0, 10),
    createdAt: row.created_at,
  }));
  const acks: TrustPolicyAck[] = ((ackRes.data || []) as AckDb[]).map((row) => ({
    policyKey: row.policy_key,
    policyVersion: row.policy_version,
    email: row.email,
    createdAt: row.created_at,
  }));
  const reviews: TrustVendorReview[] = ((reviewRes.data || []) as ReviewDb[]).map((row) => ({
    vendorKey: row.vendor_key,
    reviewedOn: row.reviewed_on ? String(row.reviewed_on).slice(0, 10) : null,
    dpaOnFile: Boolean(row.dpa_on_file),
    notes: row.notes || "",
  }));

  return { dbReady: true, dbMessage: null, evidence, exceptions, acks, reviews };
}

export async function recordTrustEvidence(actorEmail: string, results: TrustCheckResult[]): Promise<void> {
  const db = requireDb();
  if (results.length === 0) return;
  const { error } = await db.from("esi_trust_evidence").insert(
    results.map((result) => ({
      test_key: result.testKey,
      status: result.status,
      summary: result.summary.slice(0, 500),
      detail: result.detail,
      actor_email: actorEmail.slice(0, 200),
    })),
  );
  if (error) throw new Error(missingTable(error) ? "Trust tables are not migrated yet." : "Could not save evidence.");
}

export async function addTrustException(input: {
  actorEmail: string;
  controlKey: string;
  reason: string;
  expiresOn: string;
}): Promise<void> {
  if (!trustControl(input.controlKey)) throw new Error("Unknown control.");
  const reason = input.reason.trim();
  if (reason.length < 8 || reason.length > 500) throw new Error("Reason must be 8 to 500 characters.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiresOn)) throw new Error("Expiry must be a date.");
  const today = utcDate();
  if (input.expiresOn < today) throw new Error("Expiry must be today or later.");
  const max = utcDate(new Date(Date.now() + 400 * 24 * 60 * 60 * 1000));
  if (input.expiresOn > max) throw new Error("Expiry must be within 400 days.");

  const db = requireDb();
  const { error } = await db.from("esi_trust_exceptions").insert({
    control_key: input.controlKey,
    reason,
    accepted_by: input.actorEmail.slice(0, 200),
    expires_on: input.expiresOn,
  });
  if (error) throw new Error(missingTable(error) ? "Trust tables are not migrated yet." : "Could not save the exception.");
}

export async function acknowledgeTrustPolicy(actorEmail: string, policyKey: string): Promise<void> {
  if (!trustPolicy(policyKey)) throw new Error("Unknown policy.");
  const db = requireDb();
  const { error } = await db.from("esi_trust_policy_acks").upsert(
    {
      policy_key: policyKey,
      policy_version: TRUST_POLICY_VERSION,
      email: actorEmail.slice(0, 200),
    },
    { onConflict: "policy_key,policy_version,email" },
  );
  if (error) throw new Error(missingTable(error) ? "Trust tables are not migrated yet." : "Could not save the acknowledgement.");
}

export async function reviewTrustVendor(input: {
  actorEmail: string;
  vendorKey: string;
  dpaOnFile: boolean;
  notes: string;
  markReviewed: boolean;
}): Promise<void> {
  if (!trustVendor(input.vendorKey)) throw new Error("Unknown vendor.");
  const notes = input.notes.trim().slice(0, 500);
  const db = requireDb();
  const existing = await db
    .from("esi_trust_vendor_reviews")
    .select("reviewed_on")
    .eq("vendor_key", input.vendorKey)
    .maybeSingle();
  if (existing.error && !missingTable(existing.error)) {
    throw new Error("Could not read the vendor review.");
  }
  if (existing.error && missingTable(existing.error)) throw new Error("Trust tables are not migrated yet.");

  const reviewedOn = input.markReviewed
    ? utcDate()
    : existing.data?.reviewed_on
      ? String(existing.data.reviewed_on).slice(0, 10)
      : null;

  const { error } = await db.from("esi_trust_vendor_reviews").upsert(
    {
      vendor_key: input.vendorKey,
      reviewed_on: reviewedOn,
      dpa_on_file: input.dpaOnFile,
      notes,
      updated_by: input.actorEmail.slice(0, 200),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "vendor_key" },
  );
  if (error) throw new Error(missingTable(error) ? "Trust tables are not migrated yet." : "Could not save the vendor review.");
}

export function assertKnownTest(testKey: string): void {
  if (!trustTest(testKey)) throw new Error("Unknown test.");
}

function requireDb() {
  const db = createSupabaseServiceRoleClient();
  if (!db) throw new Error("Service role key is not set.");
  return db;
}

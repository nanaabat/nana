import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type BetaRequestStatus = "pending" | "accepted" | "rejected";

export type BetaCodeRequestRow = {
  id: string;
  email: string;
  user_id: string | null;
  status: BetaRequestStatus;
  invite_code_id: string | null;
  processed_at: string | null;
  processed_by: string | null;
  email_sent_at: string | null;
  admin_notes: string | null;
  intro_call_booked_at: string | null;
  calendly_event_uri: string | null;
  intro_booking_id: string | null;
  intro_host_email: string | null;
  created_at: string;
  invite_code?: string | null;
};

function mapRow(raw: Record<string, unknown>): BetaCodeRequestRow {
  const invite = raw.invite_codes as { code?: string } | null | undefined;
  return {
    id: String(raw.id),
    email: String(raw.email),
    user_id: (raw.user_id as string | null) ?? null,
    status: (raw.status as BetaRequestStatus) ?? "pending",
    invite_code_id: (raw.invite_code_id as string | null) ?? null,
    processed_at: (raw.processed_at as string | null) ?? null,
    processed_by: (raw.processed_by as string | null) ?? null,
    email_sent_at: (raw.email_sent_at as string | null) ?? null,
    admin_notes: (raw.admin_notes as string | null) ?? null,
    intro_call_booked_at: (raw.intro_call_booked_at as string | null) ?? null,
    calendly_event_uri: (raw.calendly_event_uri as string | null) ?? null,
    intro_booking_id: (raw.intro_booking_id as string | null) ?? null,
    intro_host_email: (raw.intro_host_email as string | null) ?? null,
    created_at: String(raw.created_at),
    invite_code: invite?.code ?? null,
  };
}

export async function insertBetaCodeRequest(params: {
  email: string;
  userId?: string | null;
  phone?: string | null;
  introCallBookedAt?: string | null;
  introBookingId?: string | null;
  introHostEmail?: string | null;
}): Promise<{ ok: true } | { ok: false; reason: "duplicate" | "not_configured" }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "not_configured" };

  const { error } = await admin.from("beta_code_requests").insert({
    email,
    user_id: params.userId ?? null,
    phone: params.phone?.trim() || null,
    status: "pending",
    intro_call_booked_at: params.introCallBookedAt ?? null,
    intro_booking_id: params.introBookingId ?? null,
    intro_host_email: params.introHostEmail?.trim().toLowerCase() || null,
  });

  if (error) {
    if (/duplicate|unique/i.test(error.message)) {
      return { ok: false, reason: "duplicate" };
    }
    throw new Error(error.message);
  }

  return { ok: true };
}

export async function markBetaCodeRequestComms(
  email: string,
  opts: { zoomInviteSent?: boolean; smsReminderSent?: boolean },
) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const patch: Record<string, string> = {};
  if (opts.zoomInviteSent) patch.zoom_invite_sent_at = new Date().toISOString();
  if (opts.smsReminderSent) patch.sms_reminder_sent_at = new Date().toISOString();
  if (!Object.keys(patch).length) return;
  await admin
    .from("beta_code_requests")
    .update(patch)
    .eq("email", email.trim().toLowerCase())
    .eq("status", "pending");
}

export async function listBetaCodeRequests(limit = 200): Promise<BetaCodeRequestRow[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("beta_code_requests")
    .select("*, invite_codes(code)")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapRow(row as Record<string, unknown>));
}

export async function getBetaCodeRequestById(id: string): Promise<BetaCodeRequestRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("beta_code_requests")
    .select("*, invite_codes(code)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function markBetaRequestAccepted(params: {
  requestId: string;
  inviteCodeId: string;
  adminUserId: string;
  emailSentAt: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const now = new Date().toISOString();
  const { error } = await admin
    .from("beta_code_requests")
    .update({
      status: "accepted",
      invite_code_id: params.inviteCodeId,
      processed_at: now,
      processed_by: params.adminUserId,
      email_sent_at: params.emailSentAt,
    })
    .eq("id", params.requestId)
    .eq("status", "pending");

  if (error) throw new Error(error.message);
}

export async function markBetaRequestRejected(params: {
  requestId: string;
  adminUserId: string;
  notes?: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin
    .from("beta_code_requests")
    .update({
      status: "rejected",
      processed_at: new Date().toISOString(),
      processed_by: params.adminUserId,
      admin_notes: params.notes?.trim() || null,
    })
    .eq("id", params.requestId)
    .eq("status", "pending");

  if (error) throw new Error(error.message);
}

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { BetaFutureCategory } from "@/lib/beta/future-pipeline";

export type BetaRequestStatus =
  | "pending"
  | "agreement_sent"
  | "signed"
  | "accepted"
  | "rejected";

export type BetaCodeRequestRow = {
  id: string;
  email: string;
  name: string | null;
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
  phone?: string | null;
  cad_softwares: string[];
  versioning_tools: string[];
  tools_other: string | null;
  rejection_reason: string | null;
  future_category: string | null;
  rejection_email_sent_at: string | null;
  program_starts_at?: string | null;
  program_ends_at?: string | null;
  discontinued_at?: string | null;
  discontinued_by?: string | null;
  discontinued_reason?: string | null;
  continued_at?: string | null;
  warm_join_id?: string | null;
  agreement_sign_token?: string | null;
  agreement_email_sent_at?: string | null;
  agreement_signed_at?: string | null;
  agreement_version?: string | null;
  /** Admin: waive Pro Beta for one month (complimentary). */
  one_month_free_override?: boolean;
  one_month_free_granted_at?: string | null;
  created_at: string;
  invite_code?: string | null;
};

function asStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((v) => String(v)).filter(Boolean);
}

function mapRow(raw: Record<string, unknown>): BetaCodeRequestRow {
  const invite = raw.invite_codes as { code?: string } | null | undefined;
  return {
    id: String(raw.id),
    email: String(raw.email),
    name: (raw.name as string | null)?.trim() || null,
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
    phone: (raw.phone as string | null) ?? null,
    cad_softwares: asStringArray(raw.cad_softwares),
    versioning_tools: asStringArray(raw.versioning_tools),
    tools_other: (raw.tools_other as string | null) ?? null,
    rejection_reason: (raw.rejection_reason as string | null) ?? null,
    future_category: (raw.future_category as string | null) ?? null,
    rejection_email_sent_at: (raw.rejection_email_sent_at as string | null) ?? null,
    program_starts_at: (raw.program_starts_at as string | null) ?? null,
    program_ends_at: (raw.program_ends_at as string | null) ?? null,
    discontinued_at: (raw.discontinued_at as string | null) ?? null,
    discontinued_by: (raw.discontinued_by as string | null) ?? null,
    discontinued_reason: (raw.discontinued_reason as string | null) ?? null,
    continued_at: (raw.continued_at as string | null) ?? null,
    warm_join_id: (raw.warm_join_id as string | null) ?? null,
    agreement_sign_token: (raw.agreement_sign_token as string | null) ?? null,
    agreement_email_sent_at: (raw.agreement_email_sent_at as string | null) ?? null,
    agreement_signed_at: (raw.agreement_signed_at as string | null) ?? null,
    agreement_version: (raw.agreement_version as string | null) ?? null,
    one_month_free_override: Boolean(raw.one_month_free_override),
    one_month_free_granted_at:
      (raw.one_month_free_granted_at as string | null) ?? null,
    created_at: String(raw.created_at),
    invite_code: invite?.code ?? null,
  };
}

export async function insertBetaCodeRequest(params: {
  email: string;
  name?: string | null;
  userId?: string | null;
  phone?: string | null;
  introCallBookedAt?: string | null;
  introBookingId?: string | null;
  introHostEmail?: string | null;
  warmJoinId?: string | null;
  cadSoftwares?: string[];
  versioningTools?: string[];
  toolsOther?: string | null;
}): Promise<
  | { ok: true; id?: string; updated?: boolean }
  | { ok: false; reason: "duplicate" | "not_configured" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.email.trim().toLowerCase();
  if (!email) return { ok: false, reason: "not_configured" };

  const name = params.name?.trim().slice(0, 120) || null;
  const phone = params.phone?.trim() || null;
  const introCallBookedAt = params.introCallBookedAt ?? null;
  const introBookingId = params.introBookingId ?? null;
  const introHostEmail = params.introHostEmail?.trim().toLowerCase() || null;
  const warmJoinId = params.warmJoinId ?? null;
  const cadSoftwares = params.cadSoftwares ?? [];
  const versioningTools = params.versioningTools ?? [];
  const toolsOther = params.toolsOther?.trim() || null;

  const fullRow = {
    email,
    user_id: params.userId ?? null,
    phone,
    status: "pending" as const,
    intro_call_booked_at: introCallBookedAt,
    intro_booking_id: introBookingId,
    intro_host_email: introHostEmail,
    warm_join_id: warmJoinId,
    cad_softwares: cadSoftwares,
    versioning_tools: versioningTools,
    tools_other: toolsOther,
    name,
  };

  // Progressive payloads for prod DBs that may lag migrations.
  const payloads: Record<string, unknown>[] = [
    fullRow,
    { ...fullRow, warm_join_id: undefined },
    { ...fullRow, warm_join_id: undefined, name: undefined },
    {
      email,
      user_id: params.userId ?? null,
      phone,
      status: "pending",
      intro_call_booked_at: introCallBookedAt,
      intro_booking_id: introBookingId,
      intro_host_email: introHostEmail,
      cad_softwares: cadSoftwares,
      versioning_tools: versioningTools,
      tools_other: toolsOther,
    },
    {
      email,
      user_id: params.userId ?? null,
      status: "pending",
      intro_call_booked_at: introCallBookedAt,
      intro_booking_id: introBookingId,
      intro_host_email: introHostEmail,
    },
    {
      email,
      status: "pending",
    },
  ].map((row) => {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      if (v !== undefined) cleaned[k] = v;
    }
    return cleaned;
  });

  let lastError: string | undefined;
  for (const payload of payloads) {
    const { data, error } = await admin
      .from("beta_code_requests")
      .insert(payload)
      .select("id")
      .maybeSingle();
    if (!error) return { ok: true, id: data?.id ? String(data.id) : undefined };

    if (/duplicate|unique/i.test(error.message)) {
      // Refresh pending application with latest CAD / kickoff so admin inbox stays current.
      const patch: Record<string, unknown> = {
        phone,
        intro_call_booked_at: introCallBookedAt,
        intro_booking_id: introBookingId,
        intro_host_email: introHostEmail,
        cad_softwares: cadSoftwares,
        versioning_tools: versioningTools,
        tools_other: toolsOther,
      };
      if (name) patch.name = name;
      if (warmJoinId) patch.warm_join_id = warmJoinId;

      let { data: updated, error: updErr } = await admin
        .from("beta_code_requests")
        .update(patch)
        .eq("email", email)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (updErr && /column .*name|name.*does not exist|warm_join_id/i.test(updErr.message)) {
        delete patch.name;
        delete patch.warm_join_id;
        ({ data: updated, error: updErr } = await admin
          .from("beta_code_requests")
          .update(patch)
          .eq("email", email)
          .eq("status", "pending")
          .select("id")
          .maybeSingle());
      }
      if (updErr && /cad_softwares|versioning_tools|tools_other/i.test(updErr.message)) {
        delete patch.cad_softwares;
        delete patch.versioning_tools;
        delete patch.tools_other;
        ({ data: updated, error: updErr } = await admin
          .from("beta_code_requests")
          .update(patch)
          .eq("email", email)
          .eq("status", "pending")
          .select("id")
          .maybeSingle());
      }

      if (updErr) {
        console.error("[beta_code_requests] duplicate update", updErr.message);
        return { ok: false, reason: "duplicate" };
      }

      if (updated?.id) {
        return {
          ok: true,
          updated: true,
          id: String(updated.id),
        };
      }

      // Rejected applicants may re-apply: reopen the same row as pending.
      const reopenPatch: Record<string, unknown> = {
        ...patch,
        status: "pending",
        processed_at: null,
        processed_by: null,
        rejection_reason: null,
        future_category: null,
        rejection_email_sent_at: null,
        invite_code_id: null,
        email_sent_at: null,
        agreement_sign_token: null,
        agreement_email_sent_at: null,
        agreement_signed_at: null,
      };

      let { data: reopened, error: reopenErr } = await admin
        .from("beta_code_requests")
        .update(reopenPatch)
        .eq("email", email)
        .eq("status", "rejected")
        .select("id")
        .maybeSingle();

      if (reopenErr && /column .*name|name.*does not exist|warm_join_id|rejection_|future_category/i.test(reopenErr.message)) {
        delete reopenPatch.name;
        delete reopenPatch.warm_join_id;
        delete reopenPatch.rejection_reason;
        delete reopenPatch.future_category;
        delete reopenPatch.rejection_email_sent_at;
        ({ data: reopened, error: reopenErr } = await admin
          .from("beta_code_requests")
          .update(reopenPatch)
          .eq("email", email)
          .eq("status", "rejected")
          .select("id")
          .maybeSingle());
      }

      if (reopenErr) {
        console.error("[beta_code_requests] reopen rejected", reopenErr.message);
        return { ok: false, reason: "duplicate" };
      }
      if (reopened?.id) {
        return {
          ok: true,
          updated: true,
          id: String(reopened.id),
        };
      }

      // Accepted (or other non-pending) — do not overwrite.
      return { ok: false, reason: "duplicate" };
    }

    // Missing column — try a leaner payload.
    if (/column|does not exist/i.test(error.message)) {
      lastError = error.message;
      console.warn("[beta_code_requests] retry without missing column", error.message);
      continue;
    }

    console.error("[beta_code_requests] insert", error.message, error.code, error.details);
    return { ok: false, reason: "db_error", detail: error.message };
  }

  return { ok: false, reason: "db_error", detail: lastError };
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
    .in("status", ["pending", "agreement_sent", "signed"]);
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

export async function getBetaCodeRequestByEmail(
  email: string,
): Promise<BetaCodeRequestRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const { data, error } = await admin
    .from("beta_code_requests")
    .select("*, invite_codes(code)")
    .eq("email", normalized)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

/** Ensure a pending/agreement_sent request exists and has a fresh sign token. */
export async function ensureBetaAgreementSignReady(params: {
  email: string;
  name?: string | null;
}): Promise<
  | { ok: true; request: BetaCodeRequestRow; signToken: string }
  | { ok: false; reason: "not_configured" | "db_error" | "already_accepted"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  let request = await getBetaCodeRequestByEmail(params.email);
  if (!request) {
    const inserted = await insertBetaCodeRequest({
      email: params.email,
      name: params.name,
      userId: null,
    });
    if (!inserted.ok && inserted.reason !== "duplicate") {
      return { ok: false, reason: "db_error", detail: inserted.detail };
    }
    request = await getBetaCodeRequestByEmail(params.email);
  }
  if (!request) return { ok: false, reason: "db_error", detail: "request_missing" };
  if (request.status === "accepted") {
    return { ok: false, reason: "already_accepted" };
  }
  if (request.status === "rejected") {
    await admin
      .from("beta_code_requests")
      .update({
        status: "pending",
        name: params.name?.trim() || request.name,
        updated_at: new Date().toISOString(),
      })
      .eq("id", request.id);
  } else if (params.name?.trim() && !request.name) {
    await admin
      .from("beta_code_requests")
      .update({ name: params.name.trim() })
      .eq("id", request.id);
  }

  const marked = await markBetaAgreementSent({ requestId: request.id });
  if (!marked?.agreement_sign_token) {
    // Signed already — refresh token so they can re-open the doc / confirm record
    if (request.status === "signed") {
      const token = crypto.randomUUID();
      const { data, error } = await admin
        .from("beta_code_requests")
        .update({
          agreement_sign_token: token,
          agreement_email_sent_at: new Date().toISOString(),
        })
        .eq("id", request.id)
        .select("*, invite_codes(code)")
        .maybeSingle();
      if (error || !data) {
        return { ok: false, reason: "db_error", detail: error?.message ?? "token_refresh_failed" };
      }
      return {
        ok: true,
        request: mapRow(data as Record<string, unknown>),
        signToken: token,
      };
    }
    return { ok: false, reason: "db_error", detail: "token_failed" };
  }
  return { ok: true, request: marked, signToken: marked.agreement_sign_token };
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
    .eq("status", "signed");

  if (error) throw new Error(error.message);
}

/** Refresh email_sent_at on resend so the 30-day TTL restarts. */
export async function touchBetaRequestInviteEmailSent(requestId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { error } = await admin
    .from("beta_code_requests")
    .update({ email_sent_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("status", "accepted");

  if (error) throw new Error(error.message);
}

export async function markBetaRequestRejected(params: {
  requestId: string;
  adminUserId: string;
  notes?: string;
  rejectionReason?: string | null;
  futureCategory?: BetaFutureCategory | string | null;
  rejectionEmailSentAt?: string | null;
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
      rejection_reason: params.rejectionReason?.trim() || null,
      future_category: params.futureCategory?.trim() || null,
      rejection_email_sent_at: params.rejectionEmailSentAt ?? null,
    })
    .eq("id", params.requestId)
    .in("status", ["pending", "agreement_sent", "signed"]);

  if (error) throw new Error(error.message);
}

export async function markBetaAgreementSent(params: {
  requestId: string;
  sentAt?: string;
  signToken?: string;
}): Promise<BetaCodeRequestRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const now = params.sentAt ?? new Date().toISOString();
  const token = params.signToken ?? crypto.randomUUID();
  const { data, error } = await admin
    .from("beta_code_requests")
    .update({
      status: "agreement_sent",
      agreement_email_sent_at: now,
      agreement_sign_token: token,
    })
    .eq("id", params.requestId)
    .in("status", ["pending", "agreement_sent"])
    .select("*, invite_codes(code)")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("[beta_code_requests] agreement sent", error.message);
    return null;
  }
  return mapRow(data as Record<string, unknown>);
}

export async function getBetaCodeRequestBySignToken(
  token: string,
): Promise<BetaCodeRequestRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !token.trim()) return null;
  const { data, error } = await admin
    .from("beta_code_requests")
    .select("*, invite_codes(code)")
    .eq("agreement_sign_token", token.trim())
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function markBetaAgreementSigned(params: {
  token: string;
  agreementVersion?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<
  | { ok: true; request: BetaCodeRequestRow }
  | { ok: false; reason: "not_found" | "already_signed" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "db_error", detail: "not_configured" };

  const existing = await getBetaCodeRequestBySignToken(params.token);
  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.status === "signed" || existing.status === "accepted") {
    return { ok: false, reason: "already_signed" };
  }
  if (existing.status !== "agreement_sent" && existing.status !== "pending") {
    return { ok: false, reason: "db_error", detail: `unexpected status ${existing.status}` };
  }

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("beta_code_requests")
    .update({
      status: "signed",
      agreement_signed_at: now,
      agreement_version: params.agreementVersion?.trim() || null,
      agreement_signed_ip: params.ip?.trim() || null,
      agreement_signed_user_agent: params.userAgent?.trim().slice(0, 512) || null,
      // One-time link: invalidate after successful sign.
      agreement_sign_token: null,
    })
    .eq("id", existing.id)
    .in("status", ["pending", "agreement_sent"])
    .select("*, invite_codes(code)")
    .maybeSingle();

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  if (!data) return { ok: false, reason: "not_found" };
  return { ok: true, request: mapRow(data as Record<string, unknown>) };
}

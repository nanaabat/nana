import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getCareersInterviewDurationMinutes } from "@/lib/scheduling/careers-interview";

export type CareersApplicationStatus =
  | "pending"
  | "slots_sent"
  | "interview_booked"
  | "interview_completed"
  | "offer"
  | "declined"
  | "hired";

export type CareersPipelineStage =
  | "applied"
  | "interview"
  | "offer"
  | "hired"
  | "rejected";

export type CareersApplicationInsert = {
  roleSlug: string;
  roleTitle: string;
  name: string;
  email: string;
  linkedin?: string;
  github?: string;
  projectNote: string;
  visa: "yes" | "no";
  referral?: string;
  gender?: string;
  veteran?: string;
  resumeFilename?: string | null;
  resumeStoragePath?: string | null;
  resumeContentType?: string | null;
  resumeBytes?: number | null;
};

export type CareersApplicationRow = {
  id: string;
  role_slug: string;
  role_title: string;
  name: string;
  email: string;
  linkedin: string | null;
  github: string | null;
  project_note: string;
  visa: string;
  referral: string | null;
  resume_filename: string | null;
  resume_storage_path: string | null;
  resume_content_type: string | null;
  resume_bytes: number | null;
  status: CareersApplicationStatus;
  pipeline_stage: CareersPipelineStage;
  current_round: number;
  interview_booking_id: string | null;
  rejection_reason: string | null;
  decision_notes: string | null;
  hired_at: string | null;
  hired_by: string | null;
  beta_request_id: string | null;
  invite_code_id: string | null;
  beta_invite_sent_at: string | null;
  thank_you_sent_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CareersInterviewRoundRow = {
  id: string;
  application_id: string;
  round_number: number;
  kind: string;
  duration_minutes: number;
  booking_id: string | null;
  status: string;
  decision: string | null;
  decision_notes: string | null;
  decided_by: string | null;
  decided_at: string | null;
  slots_sent_at: string | null;
  created_at: string;
  updated_at: string;
};

const APPLICATION_SELECT =
  "id, role_slug, role_title, name, email, linkedin, github, project_note, visa, referral, resume_filename, resume_storage_path, resume_content_type, resume_bytes, status, pipeline_stage, current_round, interview_booking_id, rejection_reason, decision_notes, hired_at, hired_by, beta_request_id, invite_code_id, beta_invite_sent_at, thank_you_sent_at, created_at, updated_at";

export async function insertCareersApplication(input: CareersApplicationInsert) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const row = {
    role_slug: input.roleSlug,
    role_title: input.roleTitle,
    name: input.name,
    email: input.email.toLowerCase(),
    linkedin: input.linkedin?.trim() || null,
    github: input.github?.trim() || null,
    project_note: input.projectNote,
    visa: input.visa,
    referral: input.referral?.trim() || null,
    gender: input.gender?.trim() || null,
    veteran: input.veteran?.trim() || null,
    resume_filename: input.resumeFilename?.trim() || null,
    resume_storage_path: input.resumeStoragePath?.trim() || null,
    resume_content_type: input.resumeContentType?.trim() || null,
    resume_bytes: input.resumeBytes ?? null,
    status: "pending" as const,
    pipeline_stage: "applied" as const,
    current_round: 0,
  };

  const { data, error } = await admin
    .from("careers_applications")
    .insert(row)
    .select("id")
    .single();

  if (error) {
    // Fallback for DBs that have not applied the ATS migration yet.
    if (/resume_storage_path|pipeline_stage|current_round|column/i.test(error.message)) {
      const { data: legacy, error: legacyError } = await admin
        .from("careers_applications")
        .insert({
          role_slug: row.role_slug,
          role_title: row.role_title,
          name: row.name,
          email: row.email,
          linkedin: row.linkedin,
          github: row.github,
          project_note: row.project_note,
          visa: row.visa,
          referral: row.referral,
          gender: row.gender,
          veteran: row.veteran,
          resume_filename: row.resume_filename,
          status: "pending",
        })
        .select("id")
        .single();
      if (legacyError) {
        console.error("[careers-applications] insert legacy", legacyError.message);
        return { ok: false as const, reason: "db_error" as const, detail: legacyError.message };
      }
      return { ok: true as const, id: legacy.id as string };
    }
    console.error("[careers-applications] insert", error.message);
    return { ok: false as const, reason: "db_error" as const, detail: error.message };
  }

  return { ok: true as const, id: data.id as string };
}

export async function markCareersThankYouSent(id: string) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin
    .from("careers_applications")
    .update({ thank_you_sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id);
}

export async function getCareersApplicationById(
  id: string,
): Promise<CareersApplicationRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("careers_applications")
    .select(APPLICATION_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error || !data) {
    if (error && /resume_storage_path|pipeline_stage|column/i.test(error.message)) {
      const { data: legacy } = await admin
        .from("careers_applications")
        .select(
          "id, role_slug, role_title, name, email, linkedin, github, project_note, visa, referral, resume_filename, status, interview_booking_id, thank_you_sent_at, created_at, updated_at",
        )
        .eq("id", id)
        .maybeSingle();
      if (!legacy) return null;
      return {
        ...(legacy as CareersApplicationRow),
        resume_storage_path: null,
        resume_content_type: null,
        resume_bytes: null,
        pipeline_stage: legacy.status === "hired"
          ? "hired"
          : legacy.status === "declined"
            ? "rejected"
            : legacy.status === "interview_booked"
              ? "interview"
              : "applied",
        current_round: legacy.interview_booking_id ? 1 : 0,
        rejection_reason: null,
        decision_notes: null,
        hired_at: null,
        hired_by: null,
        beta_request_id: null,
        invite_code_id: null,
        beta_invite_sent_at: null,
      };
    }
    return null;
  }
  return data as CareersApplicationRow;
}

export async function listCareersApplications(limit = 150): Promise<CareersApplicationRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("careers_applications")
    .select(APPLICATION_SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[careers-applications] list", error.message);
    if (/resume_storage_path|pipeline_stage|column/i.test(error.message)) {
      const { data: legacy } = await admin
        .from("careers_applications")
        .select(
          "id, role_slug, role_title, name, email, linkedin, github, project_note, visa, referral, resume_filename, status, interview_booking_id, thank_you_sent_at, created_at, updated_at",
        )
        .order("created_at", { ascending: false })
        .limit(limit);
      return (legacy ?? []).map((row) => ({
        ...(row as CareersApplicationRow),
        resume_storage_path: null,
        resume_content_type: null,
        resume_bytes: null,
        pipeline_stage: row.status === "hired"
          ? "hired"
          : row.status === "declined"
            ? "rejected"
            : row.status === "interview_booked"
              ? "interview"
              : "applied",
        current_round: row.interview_booking_id ? 1 : 0,
        rejection_reason: null,
        decision_notes: null,
        hired_at: null,
        hired_by: null,
        beta_request_id: null,
        invite_code_id: null,
        beta_invite_sent_at: null,
      }));
    }
    return [];
  }
  return (data ?? []) as CareersApplicationRow[];
}

export async function listCareersRoundsForApplication(
  applicationId: string,
): Promise<CareersInterviewRoundRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("careers_interview_rounds")
    .select("*")
    .eq("application_id", applicationId)
    .order("round_number", { ascending: true });
  if (error) {
    if (!/relation|does not exist/i.test(error.message)) {
      console.error("[careers-rounds] list", error.message);
    }
    return [];
  }
  return (data ?? []) as CareersInterviewRoundRow[];
}

export async function getCareersRoundById(
  roundId: string,
): Promise<CareersInterviewRoundRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("careers_interview_rounds")
    .select("*")
    .eq("id", roundId)
    .maybeSingle();
  if (error || !data) return null;
  return data as CareersInterviewRoundRow;
}

export async function createCareersInterviewRound(params: {
  applicationId: string;
  roundNumber: number;
  kind?: string;
  durationMinutes?: number;
  status?: string;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const duration =
    params.durationMinutes ?? getCareersInterviewDurationMinutes(params.roundNumber);
  const kind =
    params.kind ??
    (params.roundNumber === 1 ? "first" : params.roundNumber >= 3 ? "final" : "interview");

  const { data, error } = await admin
    .from("careers_interview_rounds")
    .insert({
      application_id: params.applicationId,
      round_number: params.roundNumber,
      kind,
      duration_minutes: duration,
      status: params.status ?? "slots_sent",
      slots_sent_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error) {
    console.error("[careers-rounds] create", error.message);
    return { ok: false as const, reason: "db_error" as const, detail: error.message };
  }

  await admin
    .from("careers_applications")
    .update({
      current_round: params.roundNumber,
      status: "slots_sent",
      pipeline_stage: "interview",
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.applicationId);

  return { ok: true as const, round: data as CareersInterviewRoundRow };
}

export async function attachCareersInterviewBooking(params: {
  applicationId: string;
  bookingId: string;
  roundId?: string | null;
  roundNumber?: number;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const { error } = await admin
    .from("careers_applications")
    .update({
      interview_booking_id: params.bookingId,
      status: "interview_booked",
      pipeline_stage: "interview",
      current_round: params.roundNumber ?? 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.applicationId);

  if (error) {
    console.error("[careers-applications] attach booking", error.message);
    return { ok: false as const, reason: "db_error" as const };
  }

  if (params.roundId) {
    await admin
      .from("careers_interview_rounds")
      .update({
        booking_id: params.bookingId,
        status: "booked",
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.roundId);
  }

  return { ok: true as const };
}

export async function markCareersRoundCompleted(params: {
  roundId: string;
  applicationId: string;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const { error } = await admin
    .from("careers_interview_rounds")
    .update({
      status: "completed",
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.roundId);

  if (error) {
    return { ok: false as const, reason: "db_error" as const, detail: error.message };
  }

  await admin
    .from("careers_applications")
    .update({
      status: "interview_completed",
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.applicationId);

  return { ok: true as const };
}

export async function decideCareersRound(params: {
  roundId: string;
  applicationId: string;
  decision: "next_interview" | "reject" | "advance" | "hire";
  notes?: string | null;
  adminUserId: string;
  nextRoundNumber?: number;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const now = new Date().toISOString();
  const { error } = await admin
    .from("careers_interview_rounds")
    .update({
      decision: params.decision,
      decision_notes: params.notes?.trim() || null,
      decided_by: params.adminUserId,
      decided_at: now,
      status: "completed",
      updated_at: now,
    })
    .eq("id", params.roundId);

  if (error) {
    return { ok: false as const, reason: "db_error" as const, detail: error.message };
  }

  if (params.decision === "reject") {
    await admin
      .from("careers_applications")
      .update({
        status: "declined",
        pipeline_stage: "rejected",
        rejection_reason: params.notes?.trim() || "Rejected after interview",
        decision_notes: params.notes?.trim() || null,
        updated_at: now,
      })
      .eq("id", params.applicationId);
    return { ok: true as const };
  }

  if (params.decision === "advance" || params.decision === "hire") {
    await admin
      .from("careers_applications")
      .update({
        status: params.decision === "hire" ? "offer" : "offer",
        pipeline_stage: "offer",
        decision_notes: params.notes?.trim() || null,
        updated_at: now,
      })
      .eq("id", params.applicationId);
    return { ok: true as const };
  }

  // next_interview — open next round shell
  const nextRound = params.nextRoundNumber ?? 2;
  const created = await createCareersInterviewRound({
    applicationId: params.applicationId,
    roundNumber: nextRound,
  });
  if (!created.ok) return created;
  return { ok: true as const, nextRound: created.round };
}

export async function markCareersHired(params: {
  applicationId: string;
  adminUserId: string;
  notes?: string | null;
  actorEmail?: string | null;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const app = await getCareersApplicationById(params.applicationId);
  if (!app) return { ok: false as const, reason: "not_found" as const };
  if (app.status === "hired" || app.pipeline_stage === "hired") {
    // Still ensure a People record exists for legacy hires.
    const { upsertPersonFromHire, departmentForRoleSlug } = await import("@/lib/db/people");
    const personResult = await upsertPersonFromHire({
      email: app.email,
      displayName: app.name,
      title: app.role_title,
      department: departmentForRoleSlug(app.role_slug),
      careersApplicationId: app.id,
      adminUserId: params.adminUserId,
      actorEmail: params.actorEmail,
    });
    return {
      ok: true as const,
      already: true as const,
      personId: personResult.ok ? personResult.person.id : null,
    };
  }
  if (app.pipeline_stage !== "offer" && app.status !== "offer" && app.status !== "interview_completed") {
    return { ok: false as const, reason: "not_ready" as const };
  }

  const now = new Date().toISOString();
  const { error } = await admin
    .from("careers_applications")
    .update({
      status: "hired",
      pipeline_stage: "hired",
      hired_at: now,
      hired_by: params.adminUserId,
      decision_notes: params.notes?.trim() || app.decision_notes,
      updated_at: now,
    })
    .eq("id", params.applicationId);

  if (error) {
    return { ok: false as const, reason: "db_error" as const, detail: error.message };
  }

  const { upsertPersonFromHire, departmentForRoleSlug } = await import("@/lib/db/people");
  const personResult = await upsertPersonFromHire({
    email: app.email,
    displayName: app.name,
    title: app.role_title,
    department: departmentForRoleSlug(app.role_slug),
    careersApplicationId: app.id,
    adminUserId: params.adminUserId,
    actorEmail: params.actorEmail,
  });

  return {
    ok: true as const,
    already: false as const,
    personId: personResult.ok ? personResult.person.id : null,
  };
}

export async function markCareersDeclined(params: {
  applicationId: string;
  reason?: string | null;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const { error } = await admin
    .from("careers_applications")
    .update({
      status: "declined",
      pipeline_stage: "rejected",
      rejection_reason: params.reason?.trim() || "Declined",
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.applicationId);

  if (error) {
    return { ok: false as const, reason: "db_error" as const, detail: error.message };
  }
  return { ok: true as const };
}

export async function linkCareersBetaInvite(params: {
  applicationId: string;
  betaRequestId: string;
  inviteCodeId: string;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const { error } = await admin
    .from("careers_applications")
    .update({
      beta_request_id: params.betaRequestId,
      invite_code_id: params.inviteCodeId,
      beta_invite_sent_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.applicationId);

  if (error) {
    return { ok: false as const, reason: "db_error" as const, detail: error.message };
  }
  return { ok: true as const };
}

export async function getOpenCareersRound(
  applicationId: string,
): Promise<CareersInterviewRoundRow | null> {
  const rounds = await listCareersRoundsForApplication(applicationId);
  return (
    [...rounds].reverse().find((r) => r.status === "slots_sent" || r.status === "booked") ??
    null
  );
}

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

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
};

export type CareersApplicationRow = {
  id: string;
  role_slug: string;
  role_title: string;
  name: string;
  email: string;
  status: string;
  interview_booking_id: string | null;
  created_at: string;
};

export async function insertCareersApplication(input: CareersApplicationInsert) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const { data, error } = await admin
    .from("careers_applications")
    .insert({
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
      status: "pending",
    })
    .select("id")
    .single();

  if (error) {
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

export async function attachCareersInterviewBooking(params: {
  applicationId: string;
  bookingId: string;
}) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const { error } = await admin
    .from("careers_applications")
    .update({
      interview_booking_id: params.bookingId,
      status: "interview_booked",
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.applicationId);

  if (error) {
    console.error("[careers-applications] attach booking", error.message);
    return { ok: false as const, reason: "db_error" as const };
  }
  return { ok: true as const };
}

export async function getCareersApplicationById(
  id: string,
): Promise<CareersApplicationRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("careers_applications")
    .select("id, role_slug, role_title, name, email, status, interview_booking_id, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data as CareersApplicationRow;
}

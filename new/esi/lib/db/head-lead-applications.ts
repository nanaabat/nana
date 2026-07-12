import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type HeadLeadApplicationInsert = {
  name: string;
  email: string;
  cityTimezone?: string;
  portfolioUrl?: string;
  whyYou: string;
  networks: string;
  commitSixMonths: boolean;
  understandCompAfterCommit: boolean;
  screeningBookingId?: string | null;
  screeningStartsAt?: string | null;
  screeningHostEmail?: string | null;
};

export async function insertHeadLeadApplication(input: HeadLeadApplicationInsert) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const fullRow = {
    name: input.name,
    email: input.email.toLowerCase(),
    city_timezone: input.cityTimezone?.trim() || null,
    portfolio_url: input.portfolioUrl?.trim() || null,
    why_you: input.whyYou,
    networks: input.networks,
    commit_six_months: input.commitSixMonths,
    understand_comp_after_commit: input.understandCompAfterCommit,
    status: "pending",
    screening_booking_id: input.screeningBookingId ?? null,
    screening_starts_at: input.screeningStartsAt ?? null,
    screening_host_email: input.screeningHostEmail?.trim().toLowerCase() || null,
  };

  const { data, error } = await admin
    .from("head_lead_applications")
    .insert(fullRow)
    .select("id")
    .single();

  if (!error) {
    return { ok: true as const, id: data.id as string };
  }

  // Pre-migration: screening columns missing — insert without them.
  if (/screening_|column|does not exist/i.test(error.message)) {
    const { data: lean, error: leanErr } = await admin
      .from("head_lead_applications")
      .insert({
        name: fullRow.name,
        email: fullRow.email,
        city_timezone: fullRow.city_timezone,
        portfolio_url: fullRow.portfolio_url,
        why_you: fullRow.why_you,
        networks: fullRow.networks,
        commit_six_months: fullRow.commit_six_months,
        understand_comp_after_commit: fullRow.understand_comp_after_commit,
        status: "pending",
      })
      .select("id")
      .single();
    if (leanErr) {
      console.error("[head-lead-applications] insert", leanErr.message);
      return { ok: false as const, reason: "db_error" as const };
    }
    return { ok: true as const, id: lean.id as string };
  }

  console.error("[head-lead-applications] insert", error.message);
  return { ok: false as const, reason: "db_error" as const };
}

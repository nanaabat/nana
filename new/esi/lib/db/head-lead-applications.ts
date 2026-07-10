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
};

export async function insertHeadLeadApplication(input: HeadLeadApplicationInsert) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const { data, error } = await admin
    .from("head_lead_applications")
    .insert({
      name: input.name,
      email: input.email.toLowerCase(),
      city_timezone: input.cityTimezone?.trim() || null,
      portfolio_url: input.portfolioUrl?.trim() || null,
      why_you: input.whyYou,
      networks: input.networks,
      commit_six_months: input.commitSixMonths,
      understand_comp_after_commit: input.understandCompAfterCommit,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) {
    console.error("[head-lead-applications] insert", error.message);
    return { ok: false as const, reason: "db_error" as const };
  }

  return { ok: true as const, id: data.id as string };
}

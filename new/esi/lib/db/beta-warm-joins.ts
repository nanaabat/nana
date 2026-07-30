import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { JoinBetaRole, TestWindow } from "@/lib/beta/join-beta-program";

export type BetaWarmJoinInsert = {
  name: string;
  email: string;
  phone?: string | null;
  role: JoinBetaRole;
  introBookingId?: string | null;
  kickoffStartsAt?: string | null;
  kickoffEndsAt?: string | null;
  testWindows: TestWindow[];
  cadSoftwares?: string[];
  versioningTools?: string[];
  toolsOther?: string | null;
};

export async function insertBetaWarmJoin(input: BetaWarmJoinInsert) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const, detail: undefined };

  const { data, error } = await admin
    .from("beta_warm_joins")
    .insert({
      name: input.name,
      email: input.email.toLowerCase(),
      phone: input.phone?.trim() || null,
      role: input.role,
      intro_booking_id: input.introBookingId ?? null,
      kickoff_starts_at: input.kickoffStartsAt ?? null,
      kickoff_ends_at: input.kickoffEndsAt ?? null,
      test_windows: input.testWindows,
      cad_softwares: input.cadSoftwares ?? [],
      versioning_tools: input.versioningTools ?? [],
      tools_other: input.toolsOther?.trim() || null,
      commitment_accepted_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) {
    console.error("[beta-warm-joins] insert", error.message, error.code, error.details);
    return {
      ok: false as const,
      reason: "db_error" as const,
      detail: error.message,
    };
  }

  return { ok: true as const, id: data.id as string };
}

export async function markWarmJoinEmailsSent(
  id: string,
  opts: {
    commitmentSent?: boolean;
    adminNotified?: boolean;
    zoomInviteSent?: boolean;
    smsReminderSent?: boolean;
  },
) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const patch: Record<string, string> = {};
  if (opts.commitmentSent) patch.commitment_email_sent_at = new Date().toISOString();
  if (opts.adminNotified) patch.admin_notified_at = new Date().toISOString();
  if (opts.zoomInviteSent) patch.zoom_invite_sent_at = new Date().toISOString();
  if (opts.smsReminderSent) patch.sms_reminder_sent_at = new Date().toISOString();
  if (!Object.keys(patch).length) return;
  await admin.from("beta_warm_joins").update(patch).eq("id", id);
}

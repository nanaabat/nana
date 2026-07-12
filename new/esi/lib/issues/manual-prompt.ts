import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getBetaCodeRequestById } from "@/lib/db/beta-code-requests";
import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";
import {
  claimPromptSend,
  markPromptSendResult,
} from "@/lib/db/program-issues";
import { etParts, etWeekStart } from "@/lib/issues/et-time";
import {
  sendIssueReportPromptEmail,
  sendLinkIdentityEmail,
  sendWeeklyCheckinEmail,
} from "@/lib/email/send-issue-care";
import { isResendConfigured } from "@/lib/email/resend";

export type ManualPromptResult =
  | {
      ok: true;
      stage: "manual" | "manual_weekly" | "manual_link_identity";
      resendId: string;
    }
  | {
      ok: false;
      reason:
        | "not_accepted"
        | "discontinued"
        | "program_ended"
        | "already_sent_today"
        | "already_linked"
        | "email_not_configured"
        | "send_failed"
        | "claim_failed";
      detail?: string;
    };

async function assertEligible(requestId: string) {
  const req = await getBetaCodeRequestById(requestId);
  if (!req || req.status !== "accepted") {
    return { ok: false as const, reason: "not_accepted" as const, req: null };
  }
  if (req.discontinued_at) {
    return { ok: false as const, reason: "discontinued" as const, req };
  }
  if (req.program_ends_at && new Date(req.program_ends_at).getTime() < Date.now()) {
    return { ok: false as const, reason: "program_ended" as const, req };
  }
  return { ok: true as const, req };
}

async function countManualSendsToday(email: string, etDate: string, stage: string) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;
  const { count } = await admin
    .from("program_prompt_sends")
    .select("id", { count: "exact", head: true })
    .eq("email", email.trim().toLowerCase())
    .eq("et_date", etDate)
    .eq("stage", stage)
    .in("status", ["claimed", "sent"]);
  return count ?? 0;
}

/** Admin-triggered report prompt (max 1 successful manual send per ET day). */
export async function sendManualReportPrompt(input: {
  betaRequestId: string;
  adminEmail?: string | null;
}): Promise<ManualPromptResult> {
  if (!isResendConfigured()) {
    return { ok: false, reason: "email_not_configured" };
  }
  const gate = await assertEligible(input.betaRequestId);
  if (!gate.ok || !gate.req) {
    return { ok: false, reason: gate.reason };
  }
  const req = gate.req;
  const email = req.email.trim().toLowerCase();
  const parts = etParts();
  const already = await countManualSendsToday(email, parts.dateStr, "manual");
  if (already > 0) {
    return { ok: false, reason: "already_sent_today" };
  }

  const profile = await getTesterProfileByEmail(email);
  const claim = await claimPromptSend({
    email,
    etDate: parts.dateStr,
    stage: "manual",
    windowKey: input.adminEmail?.slice(0, 40) || "admin",
    betaRequestId: req.id,
  });
  if (claim === "exists") return { ok: false, reason: "already_sent_today" };
  if (claim === "error") return { ok: false, reason: "claim_failed" };

  const result = await sendIssueReportPromptEmail({
    email,
    name: req.name || profile?.name,
    stage: "manual",
    betaRequestId: req.id,
    day: parts.dateStr,
    windows: profile?.test_windows,
  });

  await markPromptSendResult({
    email,
    etDate: parts.dateStr,
    stage: "manual",
    windowKey: input.adminEmail?.slice(0, 40) || "admin",
    status: result.ok ? "sent" : "failed",
    resendId: result.ok ? result.id : null,
  });

  if (!result.ok) {
    return { ok: false, reason: "send_failed", detail: result.detail };
  }
  return { ok: true, stage: "manual", resendId: result.id };
}

/** Admin-triggered weekly check-in (max 1 per ET week via unique week_start date). */
export async function sendManualWeeklyCheckin(input: {
  betaRequestId: string;
  adminEmail?: string | null;
}): Promise<ManualPromptResult> {
  if (!isResendConfigured()) {
    return { ok: false, reason: "email_not_configured" };
  }
  const gate = await assertEligible(input.betaRequestId);
  if (!gate.ok || !gate.req) {
    return { ok: false, reason: gate.reason };
  }
  const req = gate.req;
  const email = req.email.trim().toLowerCase();
  const weekStart = etWeekStart();
  const already = await countManualSendsToday(email, weekStart, "manual_weekly");
  if (already > 0) {
    return { ok: false, reason: "already_sent_today" };
  }

  const profile = await getTesterProfileByEmail(email);
  const claim = await claimPromptSend({
    email,
    etDate: weekStart,
    stage: "manual_weekly",
    windowKey: input.adminEmail?.slice(0, 40) || "admin",
    betaRequestId: req.id,
  });
  if (claim === "exists") return { ok: false, reason: "already_sent_today" };
  if (claim === "error") return { ok: false, reason: "claim_failed" };

  const result = await sendWeeklyCheckinEmail({
    email,
    name: req.name || profile?.name,
    betaRequestId: req.id,
    weekStart,
  });

  await markPromptSendResult({
    email,
    etDate: weekStart,
    stage: "manual_weekly",
    windowKey: input.adminEmail?.slice(0, 40) || "admin",
    status: result.ok ? "sent" : "failed",
    resendId: result.ok ? result.id : null,
  });

  if (!result.ok) {
    return { ok: false, reason: "send_failed", detail: result.detail };
  }
  return { ok: true, stage: "manual_weekly", resendId: result.id };
}

/** Ask unlinked testers to sign in so engagement analytics can attach. */
export async function sendManualLinkIdentity(input: {
  betaRequestId: string;
  adminEmail?: string | null;
}): Promise<ManualPromptResult> {
  if (!isResendConfigured()) {
    return { ok: false, reason: "email_not_configured" };
  }
  const gate = await assertEligible(input.betaRequestId);
  if (!gate.ok || !gate.req) {
    return { ok: false, reason: gate.reason };
  }
  const req = gate.req;
  const email = req.email.trim().toLowerCase();
  const profile = await getTesterProfileByEmail(email);
  if (profile?.user_id) {
    return { ok: false, reason: "already_linked" };
  }

  const parts = etParts();
  const already = await countManualSendsToday(email, parts.dateStr, "manual_link_identity");
  if (already > 0) {
    return { ok: false, reason: "already_sent_today" };
  }

  const claim = await claimPromptSend({
    email,
    etDate: parts.dateStr,
    stage: "manual_link_identity",
    windowKey: input.adminEmail?.slice(0, 40) || "admin",
    betaRequestId: req.id,
  });
  if (claim === "exists") return { ok: false, reason: "already_sent_today" };
  if (claim === "error") return { ok: false, reason: "claim_failed" };

  const result = await sendLinkIdentityEmail({
    email,
    name: req.name || profile?.name,
  });

  await markPromptSendResult({
    email,
    etDate: parts.dateStr,
    stage: "manual_link_identity",
    windowKey: input.adminEmail?.slice(0, 40) || "admin",
    status: result.ok ? "sent" : "failed",
    resendId: result.ok ? result.id : null,
  });

  if (!result.ok) {
    return { ok: false, reason: "send_failed", detail: result.detail };
  }
  return { ok: true, stage: "manual_link_identity", resendId: result.id };
}

export async function getPromptStatusForEmail(email: string): Promise<{
  lastPromptAt: string | null;
  lastPromptStage: string | null;
  promptsThisWeek: number;
  reportsThisWeek: number;
  reportsToday: number;
}> {
  const admin = createSupabaseServiceRoleClient();
  const empty = {
    lastPromptAt: null,
    lastPromptStage: null,
    promptsThisWeek: 0,
    reportsThisWeek: 0,
    reportsToday: 0,
  };
  if (!admin) return empty;

  const e = email.trim().toLowerCase();
  const weekStart = etWeekStart();
  const today = etParts().dateStr;

  const [{ data: last }, { count: promptsWeek }, { data: issues }] = await Promise.all([
    admin
      .from("program_prompt_sends")
      .select("created_at, stage, status")
      .eq("email", e)
      .eq("status", "sent")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("program_prompt_sends")
      .select("id", { count: "exact", head: true })
      .eq("email", e)
      .eq("status", "sent")
      .gte("et_date", weekStart),
    admin
      .from("program_issues")
      .select("created_at, nothing_to_report")
      .eq("reporter_email", e)
      .gte("created_at", `${weekStart}T00:00:00.000-05:00`)
      .limit(200),
  ]);

  let reportsThisWeek = 0;
  let reportsToday = 0;
  for (const row of issues ?? []) {
    if (row.nothing_to_report) continue;
    reportsThisWeek += 1;
    const d = new Date(String(row.created_at));
    const p = etParts(d);
    if (p.dateStr === today) reportsToday += 1;
  }

  return {
    lastPromptAt: last?.created_at ? String(last.created_at) : null,
    lastPromptStage: last?.stage ? String(last.stage) : null,
    promptsThisWeek: promptsWeek ?? 0,
    reportsThisWeek,
    reportsToday,
  };
}

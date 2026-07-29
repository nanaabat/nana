import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";
import { listBlockingIntroBookings } from "@/lib/db/beta-intro-bookings";
import { listUpcomingTestSessions } from "@/lib/beta/upcoming-test-sessions";
import {
  sendPostMeetingThanksEmail,
  type PostMeetingThanksStage,
} from "@/lib/email/send-post-meeting-thanks";
import {
  formatMissedMeetingSlotLabel,
  sendMissedMeetingRebookEmail,
} from "@/lib/email/send-missed-meeting-rebook";
import { listAvailableIntroSlots } from "@/lib/scheduling/beta-intro-slots";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { addCivilDays } from "@/lib/beta/upcoming-test-sessions";
import { etDayBoundsIso, etParts } from "@/lib/issues/et-time";

export type ApplicantMeetingStage = {
  stage: PostMeetingThanksStage;
  name: string | null;
  requestId: string | null;
  status: string | null;
  agreementEmailSentAt: string | null;
};

/** Map beta_code_requests + tester profile into thank-you stage. */
export async function resolveApplicantMeetingStage(
  email: string,
): Promise<ApplicantMeetingStage> {
  const admin = createSupabaseServiceRoleClient();
  const normalized = email.trim().toLowerCase();
  if (!admin || !normalized) {
    return {
      stage: "pending",
      name: null,
      requestId: null,
      status: null,
      agreementEmailSentAt: null,
    };
  }

  const { data: req } = await admin
    .from("beta_code_requests")
    .select("id, name, status, agreement_email_sent_at")
    .eq("email", normalized)
    .maybeSingle();

  const status = (req?.status as string | null) ?? null;
  const name = (req?.name as string | null) ?? null;
  const agreementEmailSentAt =
    (req?.agreement_email_sent_at as string | null) ?? null;
  const requestId = (req?.id as string | null) ?? null;

  if (status === "accepted") {
    const profile = await getTesterProfileByEmail(normalized);
    const windows = profile?.test_windows ?? [];
    const upcoming = listUpcomingTestSessions(windows, new Date(), 1);
    return {
      stage: upcoming.length || windows.length ? "testing" : "accepted",
      name: name || profile?.name || null,
      requestId,
      status,
      agreementEmailSentAt,
    };
  }

  if (status === "signed") {
    return { stage: "signed", name, requestId, status, agreementEmailSentAt };
  }
  if (status === "agreement_sent") {
    return {
      stage: "agreement_sent",
      name,
      requestId,
      status,
      agreementEmailSentAt,
    };
  }

  return {
    stage: "pending",
    name,
    requestId,
    status: status || "pending",
    agreementEmailSentAt,
  };
}

export async function sendStageAwarePostMeetingThanks(input: {
  email: string;
  name?: string | null;
  now?: Date;
}): Promise<{ ok: true; stage: PostMeetingThanksStage } | { ok: false; reason: string }> {
  const resolved = await resolveApplicantMeetingStage(input.email);
  const name = input.name ?? resolved.name;
  const nextSessions =
    resolved.stage === "testing" || resolved.stage === "accepted"
      ? listUpcomingTestSessions(
          (await getTesterProfileByEmail(input.email.trim().toLowerCase()))
            ?.test_windows ?? [],
          input.now ?? new Date(),
          3,
        )
      : [];

  const sent = await sendPostMeetingThanksEmail({
    email: input.email,
    name,
    stage: resolved.stage,
    nextSessions,
  });
  if (!sent.ok) return { ok: false, reason: sent.reason };
  return { ok: true, stage: resolved.stage };
}

/** Never reached agreement_sent after the kickoff. */
export function isPreAgreementMiss(stage: ApplicantMeetingStage): boolean {
  if (stage.agreementEmailSentAt) return false;
  const s = stage.status || "pending";
  return s === "pending";
}

/**
 * Next calendar week open intro slots (Mon–Sun after the current ET week),
 * capped for email readability.
 */
export async function listNextWeekOpenIntroSlots(
  now = new Date(),
  limit = 8,
): Promise<{ startsAt: string; label: string }[]> {
  const parts = etParts(now);
  // Days until next Monday (ISO weekday 1).
  const daysUntilNextMonday = parts.weekday === 1 ? 7 : 8 - parts.weekday;
  const existing = (await listBlockingIntroBookings()) ?? [];
  const slots = listAvailableIntroSlots(existing, now, {
    startOffsetDays: daysUntilNextMonday,
    horizonDays: 7,
  });
  return slots.slice(0, limit).map((s) => ({
    startsAt: s.startsAt,
    label: formatMissedMeetingSlotLabel(s.startsAt),
  }));
}

export async function sendMissedMeetingRebookForApplicant(input: {
  email: string;
  name?: string | null;
  now?: Date;
}): Promise<{ ok: true; slotCount: number } | { ok: false; reason: string }> {
  const slots = await listNextWeekOpenIntroSlots(input.now ?? new Date(), 8);
  const sent = await sendMissedMeetingRebookEmail({
    email: input.email,
    name: input.name,
    slots,
  });
  if (!sent.ok) return { ok: false, reason: sent.reason };
  return { ok: true, slotCount: slots.length };
}

/** Yesterday's ET date string relative to `now`. */
export function etYesterdayDateStr(now = new Date()): string {
  return addCivilDays(etParts(now).dateStr, -1);
}

export function etDayMeetingBounds(dateStr: string): {
  startIso: string;
  endIso: string;
} {
  const bounds = etDayBoundsIso(dateStr);
  return { startIso: bounds.start, endIso: bounds.end };
}

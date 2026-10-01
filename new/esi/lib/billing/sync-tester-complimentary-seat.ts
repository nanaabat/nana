/**
 * Keep waived (complimentary) beta seats aligned with the program window.
 *
 * Product access is gated by user_subscriptions (see isSubscriptionRowActive).
 * Admin "Continue month" used to only bump beta_code_requests.program_ends_at,
 * so testers kept looking active in the roster while Echo / plan access died.
 */
import {
  hasActiveStripeSeat,
  isSubscriptionRowActive,
} from "@/lib/billing/require-subscription";
import { nextProgramEndFromStripe } from "@/lib/billing/beta-program-period";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { upsertUserSubscription } from "@/lib/db/subscriptions";
import { findAuthUserIdByEmail } from "@/lib/db/vault-collaborator-invites";
import { isDoudCampusStudentProduct } from "@/lib/doud-campus/program";
import { BETA_PROGRAM_MONTH_DAYS } from "@/lib/issues/types";
import type { SubscriptionStatus } from "@/types/billing";

export { nextProgramEndFromStripe } from "@/lib/billing/beta-program-period";
export { hasActiveStripeSeat } from "@/lib/billing/require-subscription";

export type SyncTesterSeatResult =
  | {
      ok: true;
      synced: boolean;
      userId: string | null;
      current_period_end: string | null;
      reason?: string;
    }
  | { ok: false; reason: string };

function programMonthMs(): number {
  return BETA_PROGRAM_MONTH_DAYS * 24 * 60 * 60 * 1000;
}

/** Resolve auth user for a tester email (profile link first, then auth admin). */
export async function resolveTesterUserId(email: string): Promise<string | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const { data } = await admin
      .from("beta_tester_profiles")
      .select("user_id")
      .eq("email", normalized)
      .maybeSingle();
    const linked = data?.user_id ? String(data.user_id) : null;
    if (linked) return linked;
  }

  return findAuthUserIdByEmail(normalized);
}

/**
 * Ensure a complimentary (non-Stripe) seat is active through programEndsAt.
 * Never mutates an actively paid Stripe seat.
 * Prefer `userId` when known (signed-in heal) so email mismatch cannot skip the write.
 */
export async function syncComplimentarySeatToProgramEnd(params: {
  email: string;
  programEndsAt: string;
  userId?: string | null;
  inviteCodeId?: string | null;
  product?: string | null;
}): Promise<SyncTesterSeatResult> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const endMs = Date.parse(params.programEndsAt);
  if (!Number.isFinite(endMs)) {
    return { ok: false, reason: "invalid_program_end" };
  }

  const userId =
    (params.userId?.trim() || null) || (await resolveTesterUserId(params.email));
  if (!userId) {
    return {
      ok: true,
      synced: false,
      userId: null,
      current_period_end: params.programEndsAt,
      reason: "user_unlinked",
    };
  }

  // Keep tester profile linked so roster + future heals resolve by user_id.
  const email = params.email.trim().toLowerCase();
  if (email) {
    const { stitchTesterUserId } = await import("@/lib/db/beta-engagement");
    await stitchTesterUserId({ email, userId });
  }

  const { data: existing } = await admin
    .from("user_subscriptions")
    .select(
      "user_id, status, stripe_subscription_id, stripe_customer_id, current_period_end, invite_code_id, product",
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (existing && hasActiveStripeSeat(existing)) {
    return {
      ok: true,
      synced: false,
      userId,
      current_period_end:
        existing.current_period_end != null ? String(existing.current_period_end) : null,
      reason: "stripe_managed",
    };
  }

  const periodEnd = new Date(endMs).toISOString();
  const alreadyActive =
    existing &&
    !existing.stripe_subscription_id &&
    isSubscriptionRowActive({
      status: existing.status as SubscriptionStatus,
      stripe_subscription_id: null,
      current_period_end:
        existing.current_period_end != null ? String(existing.current_period_end) : null,
    }) &&
    existing.current_period_end != null &&
    Date.parse(String(existing.current_period_end)) >= endMs;

  if (alreadyActive) {
    return {
      ok: true,
      synced: false,
      userId,
      current_period_end: String(existing!.current_period_end),
      reason: "already_open",
    };
  }

  try {
    await upsertUserSubscription({
      user_id: userId,
      status: "active",
      current_period_end: periodEnd,
      invite_code_id:
        params.inviteCodeId ??
        (existing?.invite_code_id != null ? String(existing.invite_code_id) : null),
      stripe_customer_id: null,
      stripe_subscription_id: null,
      product:
        params.product ??
        (existing?.product != null ? String(existing.product) : "pro-beta"),
      canceled_at: null,
    });
  } catch (e) {
    return {
      ok: false,
      reason: e instanceof Error ? e.message : "subscription_failed",
    };
  }

  return {
    ok: true,
    synced: true,
    userId,
    current_period_end: periodEnd,
  };
}

/**
 * When Stripe payment keeps a seat active, auto-continue the beta program window
 * to the subscription period end (first charge + renewals).
 *
 * Respects admin Discontinue: product access still follows Stripe, but the program
 * roster stays discontinued until an admin Continues / Re-continues.
 */
export async function extendBetaProgramFromStripePeriod(params: {
  userId: string;
  email?: string | null;
  currentPeriodEnd: string | null;
}): Promise<{
  extended: boolean;
  programEndsAt: string | null;
  reason?: string;
}> {
  if (!params.currentPeriodEnd) {
    return { extended: false, programEndsAt: null, reason: "no_period_end" };
  }
  const stripeEndMs = Date.parse(params.currentPeriodEnd);
  if (!Number.isFinite(stripeEndMs)) {
    return { extended: false, programEndsAt: null, reason: "invalid_period_end" };
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return { extended: false, programEndsAt: null, reason: "not_configured" };
  }

  let email = params.email?.trim().toLowerCase() || null;
  if (!email) {
    const { data: linked } = await admin
      .from("beta_tester_profiles")
      .select("email")
      .eq("user_id", params.userId)
      .maybeSingle();
    if (linked?.email) email = String(linked.email).trim().toLowerCase();
  }
  if (!email) {
    try {
      const { data } = await admin.auth.admin.getUserById(params.userId);
      email = data.user?.email?.trim().toLowerCase() || null;
    } catch {
      email = null;
    }
  }
  if (!email) {
    return { extended: false, programEndsAt: null, reason: "email_unresolved" };
  }

  // Prefer accepted row for this email; also match user_id when present.
  let row: {
    id: string;
    program_ends_at: string | null;
    discontinued_at: string | null;
  } | null = null;

  const byEmail = await admin
    .from("beta_code_requests")
    .select("id, program_ends_at, discontinued_at")
    .eq("email", email)
    .eq("status", "accepted")
    .order("processed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!byEmail.error && byEmail.data?.id) {
    row = {
      id: String(byEmail.data.id),
      program_ends_at:
        byEmail.data.program_ends_at != null
          ? String(byEmail.data.program_ends_at)
          : null,
      discontinued_at:
        byEmail.data.discontinued_at != null
          ? String(byEmail.data.discontinued_at)
          : null,
    };
  } else {
    const byUser = await admin
      .from("beta_code_requests")
      .select("id, program_ends_at, discontinued_at")
      .eq("user_id", params.userId)
      .eq("status", "accepted")
      .order("processed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!byUser.error && byUser.data?.id) {
      row = {
        id: String(byUser.data.id),
        program_ends_at:
          byUser.data.program_ends_at != null
            ? String(byUser.data.program_ends_at)
            : null,
        discontinued_at:
          byUser.data.discontinued_at != null
            ? String(byUser.data.discontinued_at)
            : null,
      };
    }
  }

  if (!row?.id) {
    return { extended: false, programEndsAt: null, reason: "no_accepted_request" };
  }

  if (row.discontinued_at) {
    return {
      extended: false,
      programEndsAt: row.program_ends_at,
      reason: "discontinued",
    };
  }

  const nextEnd = nextProgramEndFromStripe({
    programEndsAt: row.program_ends_at,
    stripePeriodEnd: params.currentPeriodEnd,
  });
  const currentEndMs = row.program_ends_at ? Date.parse(row.program_ends_at) : 0;
  const needsExtend =
    !Number.isFinite(currentEndMs) || Date.parse(nextEnd) > currentEndMs;

  if (!needsExtend) {
    return {
      extended: false,
      programEndsAt: row.program_ends_at ?? nextEnd,
      reason: "already_aligned",
    };
  }

  const { error: updErr } = await admin
    .from("beta_code_requests")
    .update({
      program_ends_at: nextEnd,
      continued_at: new Date().toISOString(),
    })
    .eq("id", row.id)
    .eq("status", "accepted")
    .is("discontinued_at", null);

  if (updErr) {
    console.error("[extend-beta-from-stripe] update", updErr.message);
    return { extended: false, programEndsAt: null, reason: "update_failed" };
  }

  return { extended: true, programEndsAt: nextEnd };
}

/**
 * If the user has an active Stripe seat, keep their beta program window at least
 * through current_period_end (covers renewals that already mirrored to DB).
 */
export async function maybeExtendProgramFromPaidSeat(params: {
  userId: string;
  email?: string | null;
  force?: boolean;
}): Promise<{ extended: boolean } | null> {
  if (!params.force) {
    const last = healAttemptedAt.get(`paid:${params.userId}`) ?? 0;
    if (Date.now() - last < HEAL_COOLDOWN_MS) return null;
  }
  healAttemptedAt.set(`paid:${params.userId}`, Date.now());

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data: existing } = await admin
    .from("user_subscriptions")
    .select("status, stripe_subscription_id, current_period_end")
    .eq("user_id", params.userId)
    .maybeSingle();

  if (!existing?.stripe_subscription_id || !existing.current_period_end) return null;
  if (
    !isSubscriptionRowActive({
      status: existing.status as SubscriptionStatus,
      stripe_subscription_id: String(existing.stripe_subscription_id),
      current_period_end: String(existing.current_period_end),
    })
  ) {
    return null;
  }

  const result = await extendBetaProgramFromStripePeriod({
    userId: params.userId,
    email: params.email,
    currentPeriodEnd: String(existing.current_period_end),
  });
  return { extended: result.extended };
}

/** True when an accepted, non-discontinued tester has an open program window. */
export async function getOpenBetaProgramEndForEmail(
  email: string,
  nowMs: number = Date.now(),
): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const { data, error } = await admin
    .from("beta_code_requests")
    .select("program_ends_at, discontinued_at, status")
    .eq("email", normalized)
    .eq("status", "accepted")
    .is("discontinued_at", null)
    .order("processed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data?.program_ends_at) return null;
  const endMs = Date.parse(String(data.program_ends_at));
  if (!Number.isFinite(endMs) || endMs <= nowMs) return null;
  return String(data.program_ends_at);
}

/**
 * Resolve open program end for a signed-in user (email and/or linked profile / request).
 * If the accepted request lapsed but was never discontinued, extend it one month so
 * Billing heal can restore the seat (Lily-style Free stuck).
 */
export async function getOpenBetaProgramEndForUser(params: {
  userId: string;
  email?: string | null;
  nowMs?: number;
}): Promise<{ programEndsAt: string; email: string | null } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const nowMs = params.nowMs ?? Date.now();
  const emails = new Set<string>();
  const authEmail = params.email?.trim().toLowerCase() || null;
  if (authEmail) emails.add(authEmail);

  const { data: profile } = await admin
    .from("beta_tester_profiles")
    .select("email")
    .eq("user_id", params.userId)
    .maybeSingle();
  if (profile?.email) emails.add(String(profile.email).trim().toLowerCase());

  const loadAccepted = async (filter: {
    column: "user_id" | "email";
    value: string;
  }) => {
    const q = admin
      .from("beta_code_requests")
      .select("id, email, program_ends_at, invite_code_id")
      .eq(filter.column, filter.value)
      .eq("status", "accepted")
      .is("discontinued_at", null)
      .order("processed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return q;
  };

  const candidates: {
    id: string;
    email: string | null;
    program_ends_at: string | null;
    invite_code_id: string | null;
  }[] = [];

  const byUser = await loadAccepted({ column: "user_id", value: params.userId });
  if (!byUser.error && byUser.data?.id) {
    candidates.push({
      id: String(byUser.data.id),
      email: byUser.data.email ? String(byUser.data.email).trim().toLowerCase() : null,
      program_ends_at: byUser.data.program_ends_at
        ? String(byUser.data.program_ends_at)
        : null,
      invite_code_id: byUser.data.invite_code_id
        ? String(byUser.data.invite_code_id)
        : null,
    });
    if (byUser.data.email) emails.add(String(byUser.data.email).trim().toLowerCase());
  }

  for (const email of emails) {
    const byEmail = await loadAccepted({ column: "email", value: email });
    if (!byEmail.error && byEmail.data?.id) {
      candidates.push({
        id: String(byEmail.data.id),
        email,
        program_ends_at: byEmail.data.program_ends_at
          ? String(byEmail.data.program_ends_at)
          : null,
        invite_code_id: byEmail.data.invite_code_id
          ? String(byEmail.data.invite_code_id)
          : null,
      });
    }
  }

  const row = candidates[0];
  if (!row) return null;

  let programEndsAt = row.program_ends_at;
  const endMs = programEndsAt ? Date.parse(programEndsAt) : 0;
  if (!Number.isFinite(endMs) || endMs <= nowMs) {
    const nextEnd = new Date(nowMs + programMonthMs()).toISOString();
    const { error: updErr } = await admin
      .from("beta_code_requests")
      .update({
        program_ends_at: nextEnd,
        continued_at: new Date(nowMs).toISOString(),
      })
      .eq("id", row.id)
      .eq("status", "accepted")
      .is("discontinued_at", null);
    if (updErr) return null;
    programEndsAt = nextEnd;
  }

  return {
    programEndsAt: programEndsAt!,
    email: row.email || authEmail,
  };
}

const healAttemptedAt = new Map<string, number>();
const HEAL_COOLDOWN_MS = 5 * 60 * 1000;

/**
 * If the user is still in an open beta program window, restore complimentary access
 * through that end date. Throttled like Stripe self-heal.
 */
export async function maybeHealComplimentarySeatFromProgram(params: {
  userId: string;
  email?: string | null;
  force?: boolean;
}): Promise<SyncTesterSeatResult | null> {
  if (!params.force) {
    const last = healAttemptedAt.get(params.userId) ?? 0;
    if (Date.now() - last < HEAL_COOLDOWN_MS) return null;
  }
  healAttemptedAt.set(params.userId, Date.now());

  const open = await getOpenBetaProgramEndForUser({
    userId: params.userId,
    email: params.email,
  });
  if (!open) return null;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data: existing } = await admin
    .from("user_subscriptions")
    .select("status, stripe_subscription_id, stripe_customer_id, current_period_end, product")
    .eq("user_id", params.userId)
    .maybeSingle();

  // A waived or paid campus seat is not a tester complimentary row.
  if (isDoudCampusStudentProduct(existing?.product != null ? String(existing.product) : null)) {
    return null;
  }

  if (hasActiveStripeSeat(existing)) {
    return null;
  }

  if (
    existing &&
    !existing.stripe_subscription_id &&
    isSubscriptionRowActive({
      status: existing.status as SubscriptionStatus,
      stripe_subscription_id: null,
      current_period_end:
        existing.current_period_end != null ? String(existing.current_period_end) : null,
    })
  ) {
    const productKey = String(existing.product ?? "").trim().toLowerCase();
    const nextProduct =
      productKey === "pro" || productKey === "gos" || productKey === "gos_core"
        ? "pro-beta"
        : null;
    if (!nextProduct) return null;
    const { error: productErr } = await admin
      .from("user_subscriptions")
      .update({ product: nextProduct })
      .eq("user_id", params.userId);
    if (productErr) {
      return { ok: false, reason: productErr.message };
    }
    return {
      ok: true,
      synced: true,
      userId: params.userId,
      current_period_end:
        existing.current_period_end != null ? String(existing.current_period_end) : null,
      reason: "pro_beta_product",
    };
  }

  return syncComplimentarySeatToProgramEnd({
    email: open.email || params.email || "",
    programEndsAt: open.programEndsAt,
    userId: params.userId,
  });
}

export type RestoreActiveTestersSummary = {
  scanned: number;
  extended: number;
  seats_synced: number;
  skipped_stripe: number;
  skipped_unlinked: number;
  failed: number;
};

/**
 * One-shot repair: every accepted, non-discontinued tester whose program window
 * or complimentary seat has lapsed gets another program month + matching seat.
 * Stripe-managed seats are left alone.
 */
export async function restoreExpiredActiveTesterAccess(
  now: Date = new Date(),
): Promise<RestoreActiveTestersSummary> {
  const admin = createSupabaseServiceRoleClient();
  const summary: RestoreActiveTestersSummary = {
    scanned: 0,
    extended: 0,
    seats_synced: 0,
    skipped_stripe: 0,
    skipped_unlinked: 0,
    failed: 0,
  };
  if (!admin) return summary;

  const { data: requests, error } = await admin
    .from("beta_code_requests")
    .select("id, email, program_ends_at, invite_code_id")
    .eq("status", "accepted")
    .is("discontinued_at", null)
    .limit(500);

  if (error || !requests?.length) {
    if (error) console.error("[restore-tester-access]", error.message);
    return summary;
  }

  const nowMs = now.getTime();

  for (const row of requests) {
    summary.scanned += 1;
    const email = String(row.email ?? "")
      .trim()
      .toLowerCase();
    if (!email) {
      summary.failed += 1;
      continue;
    }

    const userId = await resolveTesterUserId(email);
    let needsExtend = false;
    const programEndMs = row.program_ends_at
      ? Date.parse(String(row.program_ends_at))
      : 0;
    if (!Number.isFinite(programEndMs) || programEndMs <= nowMs) {
      needsExtend = true;
    }

    if (userId) {
      const { data: sub } = await admin
        .from("user_subscriptions")
        .select("status, stripe_subscription_id, stripe_customer_id, current_period_end")
        .eq("user_id", userId)
        .maybeSingle();

      if (hasActiveStripeSeat(sub)) {
        if (needsExtend) {
          const base = Math.max(nowMs, Number.isFinite(programEndMs) ? programEndMs : 0);
          const nextEnd = new Date(base + programMonthMs()).toISOString();
          const { error: updErr } = await admin
            .from("beta_code_requests")
            .update({
              program_ends_at: nextEnd,
              continued_at: now.toISOString(),
              discontinued_at: null,
              discontinued_by: null,
              discontinued_reason: null,
            })
            .eq("id", row.id);
          if (updErr) summary.failed += 1;
          else summary.extended += 1;
        }
        summary.skipped_stripe += 1;
        continue;
      }

      const seatActive =
        sub &&
        !sub.stripe_subscription_id &&
        isSubscriptionRowActive(
          {
            status: sub.status as SubscriptionStatus,
            stripe_subscription_id: null,
            current_period_end:
              sub.current_period_end != null ? String(sub.current_period_end) : null,
          },
          nowMs,
        );

      if (!seatActive) needsExtend = true;
    } else if (needsExtend) {
      // Still extend program window so Issue Care / Continue stay consistent.
    } else {
      summary.skipped_unlinked += 1;
      continue;
    }

    if (!needsExtend) continue;

    const base = Math.max(nowMs, Number.isFinite(programEndMs) ? programEndMs : 0);
    const nextEnd = new Date(base + programMonthMs()).toISOString();
    const { error: updErr } = await admin
      .from("beta_code_requests")
      .update({
        program_ends_at: nextEnd,
        continued_at: now.toISOString(),
        discontinued_at: null,
        discontinued_by: null,
        discontinued_reason: null,
      })
      .eq("id", row.id);

    if (updErr) {
      summary.failed += 1;
      continue;
    }
    summary.extended += 1;

    const seat = await syncComplimentarySeatToProgramEnd({
      email,
      programEndsAt: nextEnd,
      userId,
      inviteCodeId: row.invite_code_id != null ? String(row.invite_code_id) : null,
    });
    if (!seat.ok) {
      summary.failed += 1;
      continue;
    }
    if (seat.reason === "user_unlinked") summary.skipped_unlinked += 1;
    else if (seat.synced) summary.seats_synced += 1;
  }

  return summary;
}

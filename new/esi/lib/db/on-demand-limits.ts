/**
 * Read and write the signed-in user's on-demand monthly cap.
 * Callers must pass the session user id. This module does not pick a user.
 */

import { isEmailAdmin } from "@/lib/auth/require-admin";
import { invoiceLooksOnDemand } from "@/lib/billing/billing-desk";
import { mnemAllowanceForPlan } from "@/lib/billing/mnem-allowance";
import {
  evaluateOnDemandBurn,
  onDemandLimitCents,
  parseOnDemandLimit,
  type OnDemandBurnDecision,
  type OnDemandLimit,
} from "@/lib/billing/on-demand-spend";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import { planSlugFromProduct } from "@/lib/billing/resolve-plan";
import { isStripeConfigured, getStripe } from "@/lib/billing/stripe";
import { sumMnemBurnsForUser } from "@/lib/db/mnem-burns";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { fetchUserSubscription, fetchUserSubscriptionAdmin } from "@/lib/db/subscriptions";
import type { PlanSlug } from "@/types/user";
import type { SupabaseClient } from "@supabase/supabase-js";

const TABLE = "esi_on_demand_limits";

export type OnDemandLimitRead = {
  limit: OnDemandLimit;
  /** False when the table is missing or the read failed. Enforcement stays off. */
  ready: boolean;
  /** False when this user has no saved row yet. */
  stored: boolean;
};

function limitClient(): Promise<SupabaseClient> | SupabaseClient {
  return createSupabaseServiceRoleClient() ?? createSupabaseServerClient();
}

function missingTable(message: string): boolean {
  return /esi_on_demand_limits|relation|does not exist|schema cache|PGRST205/i.test(message);
}

export async function getOnDemandLimit(userId: string): Promise<OnDemandLimitRead> {
  const db = await limitClient();
  const { data, error } = await db
    .from(TABLE)
    .select("monthly_limit")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (!missingTable(error.message)) {
      console.error("[on-demand] read failed", error.message);
    }
    return { limit: "disabled", ready: false, stored: false };
  }
  if (!data) return { limit: "disabled", ready: true, stored: false };
  return { limit: parseOnDemandLimit(data.monthly_limit) ?? "disabled", ready: true, stored: true };
}

export async function setOnDemandLimit(
  userId: string,
  limit: OnDemandLimit
): Promise<{ ok: true; limit: OnDemandLimit } | { ok: false; missing: boolean }> {
  const db = await limitClient();
  const { error } = await db.from(TABLE).upsert(
    {
      user_id: userId,
      monthly_limit: limit,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (error) {
    console.error("[on-demand] write failed", error.message);
    return { ok: false, missing: missingTable(error.message) };
  }
  const read = await getOnDemandLimit(userId);
  if (!read.ready) return { ok: false, missing: true };
  return { ok: true, limit: read.limit };
}

export type OnDemandBurnContext = {
  ready: boolean;
  limit: OnDemandLimit;
  echoUsed: number;
  orwdUsed: number;
  echoIncluded: number | null;
  orwdIncluded: number | null;
  unlimited: boolean;
  billedOnDemandCents: number;
};

async function emailForUser(userId: string, email: string | null | undefined): Promise<string | null> {
  const given = email?.trim();
  if (given) return given;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  try {
    const { data } = await admin.auth.admin.getUserById(userId);
    return data.user?.email ?? null;
  } catch {
    return null;
  }
}

/** Staff stays unlimited. This path does not reconcile Stripe on every burn. */
async function planForLimit(userId: string, email: string | null): Promise<PlanSlug> {
  if (await isEmailAdmin(email)) return "staff";
  const sub = (await fetchUserSubscriptionAdmin(userId)) ?? (await fetchUserSubscription(userId));
  if (sub && isSubscriptionRowActive(sub)) return planSlugFromProduct(sub.product);
  return "free";
}

/** Sum this month's on-demand invoice totals. Unknown lines are not counted. */
async function billedOnDemandCentsThisMonth(userId: string): Promise<number> {
  if (!isStripeConfigured()) return 0;
  const sub = (await fetchUserSubscriptionAdmin(userId)) ?? (await fetchUserSubscription(userId));
  const customerId = sub?.stripe_customer_id;
  if (!customerId) return 0;
  try {
    const since = Math.floor(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1) / 1000);
    const listed = await getStripe().invoices.list({
      customer: customerId,
      limit: 24,
      created: { gte: since },
    });
    let cents = 0;
    for (const invoice of listed.data) {
      if (invoice.status !== "open" && invoice.status !== "paid" && invoice.status !== "uncollectible") {
        continue;
      }
      const line = invoice.lines?.data?.[0];
      const description = line?.description || invoice.description || "";
      const onDemand = invoiceLooksOnDemand({
        billingReason: invoice.billing_reason,
        description,
        metadataKind: invoice.metadata?.esi_charge || invoice.metadata?.kind || null,
      });
      if (onDemand !== true) continue;
      cents += Math.max(0, invoice.total ?? 0);
    }
    return cents;
  } catch (err) {
    const message = err instanceof Error ? err.message : "stripe list failed";
    console.error("[on-demand] billed cents", message);
    return 0;
  }
}

/** One read of the cap, plan, and month-to-date burns. Missing storage does not block. */
export async function onDemandBurnContext(
  userId: string,
  email?: string | null
): Promise<OnDemandBurnContext> {
  const resolvedEmail = await emailForUser(userId, email);
  const [stored, totals, plan] = await Promise.all([
    getOnDemandLimit(userId),
    sumMnemBurnsForUser(userId),
    planForLimit(userId, resolvedEmail),
  ]);
  const allowance = mnemAllowanceForPlan(plan);
  const cap = stored.ready ? onDemandLimitCents(stored.limit) : null;
  const billed = cap != null ? await billedOnDemandCentsThisMonth(userId) : 0;
  return {
    ready: stored.ready,
    limit: stored.limit,
    echoUsed: totals.echoUsed,
    orwdUsed: totals.orwdUsed,
    echoIncluded: allowance.echoIncluded,
    orwdIncluded: allowance.orwdIncluded,
    unlimited: allowance.unlimited,
    billedOnDemandCents: billed,
  };
}

/** Gate a new on-demand burn. Missing storage does not block included work. */
export async function decideOnDemandBurn(input: {
  userId: string;
  email: string | null | undefined;
  channel: "echo" | "orwd";
  mnems: number;
  billedOnDemandCents?: number;
}): Promise<OnDemandBurnDecision & { ready: boolean }> {
  const ctx = await onDemandBurnContext(input.userId, input.email);
  if (!ctx.ready) {
    return { allowed: true, onDemand: false, reason: "included", ready: false };
  }
  const decision = evaluateOnDemandBurn({
    limit: ctx.limit,
    echoUsed: ctx.echoUsed,
    orwdUsed: ctx.orwdUsed,
    echoIncluded: ctx.echoIncluded,
    orwdIncluded: ctx.orwdIncluded,
    unlimited: ctx.unlimited,
    channel: input.channel,
    mnems: input.mnems,
    billedOnDemandCents: input.billedOnDemandCents ?? ctx.billedOnDemandCents,
  });
  return { ...decision, ready: true };
}

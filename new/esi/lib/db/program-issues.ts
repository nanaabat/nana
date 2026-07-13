import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  applyProductionPriority,
  issueFingerprint,
  type IssueCategory,
  type IssueCohort,
  type IssueEnvironment,
  type IssueProduct,
  type IssueSeverity,
  type IssueSentiment,
  type IssueSource,
  type IssueStatus,
} from "@/lib/issues/types";

export type ProgramIssueRow = {
  id: string;
  created_at: string;
  updated_at: string;
  reporter_user_id: string | null;
  reporter_email: string;
  reporter_name: string | null;
  reporter_cohort: IssueCohort;
  beta_request_id: string | null;
  source: IssueSource;
  product: IssueProduct;
  category: IssueCategory;
  severity: IssueSeverity;
  environment: IssueEnvironment;
  title: string;
  summary: string | null;
  expected: string | null;
  actual: string | null;
  steps_to_reproduce: string | null;
  workaround: string | null;
  app_version: string | null;
  platform: string | null;
  os: string | null;
  route_or_screen: string | null;
  status: IssueStatus;
  fingerprint: string | null;
  duplicate_of_id: string | null;
  occurrence_count: number;
  nothing_to_report: boolean;
  fixed_at: string | null;
  fix_summary: string | null;
  fix_version: string | null;
  pinned: boolean;
  test_window: unknown;
  sentiment: IssueSentiment | null;
  feedback_note: string | null;
};

function mapIssue(raw: Record<string, unknown>): ProgramIssueRow {
  return {
    id: String(raw.id),
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
    reporter_user_id: (raw.reporter_user_id as string | null) ?? null,
    reporter_email: String(raw.reporter_email).toLowerCase(),
    reporter_name: (raw.reporter_name as string | null) ?? null,
    reporter_cohort: (raw.reporter_cohort as IssueCohort) ?? "beta",
    beta_request_id: (raw.beta_request_id as string | null) ?? null,
    source: (raw.source as IssueSource) ?? "in_app",
    product: (raw.product as IssueProduct) ?? "unknown",
    category: (raw.category as IssueCategory) ?? "bug",
    severity: (raw.severity as IssueSeverity) ?? "medium",
    environment: (raw.environment as IssueEnvironment) ?? "beta",
    title: String(raw.title),
    summary: (raw.summary as string | null) ?? null,
    expected: (raw.expected as string | null) ?? null,
    actual: (raw.actual as string | null) ?? null,
    steps_to_reproduce: (raw.steps_to_reproduce as string | null) ?? null,
    workaround: (raw.workaround as string | null) ?? null,
    app_version: (raw.app_version as string | null) ?? null,
    platform: (raw.platform as string | null) ?? null,
    os: (raw.os as string | null) ?? null,
    route_or_screen: (raw.route_or_screen as string | null) ?? null,
    status: (raw.status as IssueStatus) ?? "open",
    fingerprint: (raw.fingerprint as string | null) ?? null,
    duplicate_of_id: (raw.duplicate_of_id as string | null) ?? null,
    occurrence_count: Number(raw.occurrence_count ?? 1),
    nothing_to_report: Boolean(raw.nothing_to_report),
    fixed_at: (raw.fixed_at as string | null) ?? null,
    fix_summary: (raw.fix_summary as string | null) ?? null,
    fix_version: (raw.fix_version as string | null) ?? null,
    pinned: Boolean(raw.pinned),
    test_window: raw.test_window ?? null,
    sentiment: (raw.sentiment as IssueSentiment | null) ?? null,
    feedback_note: (raw.feedback_note as string | null) ?? null,
  };
}

function isMissingColumn(message: string): boolean {
  return /sentiment|feedback_note|column|schema cache/i.test(message);
}

function isProductOrCategoryConstraint(message: string): boolean {
  return /product|category|check constraint|invalid input/i.test(message);
}

/** Tag in_app fallback rows so /admin/beta can still list them before beta_hub source ships. */
export const BETA_HUB_CORRELATION_ID = "beta_hub";

const LEGACY_PRODUCTS = new Set([
  "echo",
  "inum",
  "orwrd",
  "mist",
  "system",
  "network",
  "unknown",
]);

const LEGACY_CATEGORIES = new Set([
  "bug",
  "ux",
  "access",
  "performance",
  "data_loss",
  "crash",
  "network",
  "other",
]);

const LEGACY_PRODUCT_MAP: Record<string, string> = {
  chronicle: "system",
  vault: "system",
  portfolio: "system",
  desktop: "system",
  billing: "system",
};

const LEGACY_CATEGORY_MAP: Record<string, string> = {
  design: "ux",
  feature: "other",
  praise: "other",
};

/** Map expanded Beta hub enums onto pre-migration program_issues check constraints. */
export function mapIssueEnumsForLegacyDb(input: {
  product: string;
  category: string;
}): { product: string; category: string } {
  return {
    product: LEGACY_PRODUCTS.has(input.product)
      ? input.product
      : (LEGACY_PRODUCT_MAP[input.product] ?? "unknown"),
    category: LEGACY_CATEGORIES.has(input.category)
      ? input.category
      : (LEGACY_CATEGORY_MAP[input.category] ?? "other"),
  };
}

function foldFeedbackIntoSummary(
  summary: unknown,
  feedbackNote: string | null | undefined,
  sentiment: string | null | undefined,
): string | null {
  const parts: string[] = [];
  if (typeof summary === "string" && summary.trim()) parts.push(summary.trim());
  if (sentiment?.trim()) parts.push(`Sentiment: ${sentiment.trim()}`);
  if (feedbackNote?.trim()) parts.push(`Feedback: ${feedbackNote.trim()}`);
  return parts.length ? parts.join("\n\n") : null;
}

function applySafeInsertDegradations(
  payload: Record<string, unknown>,
  input: { feedbackNote?: string | null; sentiment?: IssueSentiment | null },
): Record<string, unknown> {
  const next = { ...payload };
  if (next.source === "beta_hub") {
    next.source = "in_app";
    next.correlation_id = BETA_HUB_CORRELATION_ID;
  }
  const mapped = mapIssueEnumsForLegacyDb({
    product: String(next.product ?? "unknown"),
    category: String(next.category ?? "bug"),
  });
  next.product = mapped.product;
  next.category = mapped.category;
  next.summary = foldFeedbackIntoSummary(
    next.summary,
    input.feedbackNote,
    input.sentiment,
  );
  delete next.sentiment;
  delete next.feedback_note;
  return next;
}

export async function createProgramIssue(input: {
  reporterEmail: string;
  reporterName?: string | null;
  reporterUserId?: string | null;
  reporterCohort?: IssueCohort;
  betaRequestId?: string | null;
  source?: IssueSource;
  product?: IssueProduct;
  category?: IssueCategory;
  severity?: IssueSeverity;
  environment?: IssueEnvironment;
  title: string;
  summary?: string | null;
  expected?: string | null;
  actual?: string | null;
  stepsToReproduce?: string | null;
  workaround?: string | null;
  appVersion?: string | null;
  platform?: string | null;
  os?: string | null;
  routeOrScreen?: string | null;
  nothingToReport?: boolean;
  testWindow?: unknown;
  sentiment?: IssueSentiment | null;
  feedbackNote?: string | null;
}): Promise<ProgramIssueRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const product = input.product ?? "unknown";
  const category = input.category ?? "bug";
  const environment = input.environment ?? "beta";
  let severity = input.severity ?? "medium";
  const pri = applyProductionPriority({ environment, product, severity });
  severity = pri.severity;

  const title = input.nothingToReport
    ? "Nothing to report"
    : input.title.trim().slice(0, 200);
  const fingerprint = input.nothingToReport
    ? null
    : issueFingerprint({ title, product, category });

  if (fingerprint) {
    const { data: existing } = await admin
      .from("program_issues")
      .select("*")
      .eq("fingerprint", fingerprint)
      .neq("status", "wont_fix")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (existing?.id) {
      const nextCount = Number(existing.occurrence_count ?? 1) + 1;
      const { data: updated, error: updateError } = await admin
        .from("program_issues")
        .update({
          occurrence_count: nextCount,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (updateError) {
        console.error("[program_issues] occurrence bump", updateError.message);
        return mapIssue(existing as Record<string, unknown>);
      }
      await admin.from("program_issue_events").insert({
        issue_id: String(existing.id),
        kind: "occurrence",
        actor_email: input.reporterEmail.trim().toLowerCase(),
        payload: { occurrence_count: nextCount },
      });
      return mapIssue((updated ?? existing) as Record<string, unknown>);
    }
  }

  let payload: Record<string, unknown> = {
    reporter_email: input.reporterEmail.trim().toLowerCase(),
    reporter_name: input.reporterName?.trim() || null,
    reporter_user_id: input.reporterUserId ?? null,
    reporter_cohort: input.reporterCohort ?? "beta",
    beta_request_id: input.betaRequestId ?? null,
    source: input.source ?? "in_app",
    product,
    category,
    severity,
    environment,
    title,
    summary: input.summary?.trim() || null,
    expected: input.expected?.trim() || null,
    actual: input.actual?.trim() || null,
    steps_to_reproduce: input.stepsToReproduce?.trim() || null,
    workaround: input.workaround?.trim() || null,
    app_version: input.appVersion?.trim() || null,
    platform: input.platform?.trim() || null,
    os: input.os?.trim() || null,
    route_or_screen: input.routeOrScreen?.trim() || null,
    nothing_to_report: Boolean(input.nothingToReport),
    fingerprint,
    pinned: pri.pinned,
    test_window: input.testWindow ?? null,
    status: "open",
    sentiment: input.sentiment ?? null,
    feedback_note: input.feedbackNote?.trim() || null,
  };

  let { data, error } = await admin.from("program_issues").insert(payload).select("*").single();

  if (
    error &&
    /beta_hub|source|check constraint|invalid input/i.test(error.message) &&
    payload.source === "beta_hub"
  ) {
    payload = {
      ...payload,
      source: "in_app",
      correlation_id: BETA_HUB_CORRELATION_ID,
    };
    ({ data, error } = await admin.from("program_issues").insert(payload).select("*").single());
  }

  if (error && isMissingColumn(error.message)) {
    payload = { ...payload };
    delete payload.sentiment;
    delete payload.feedback_note;
    // Append feedback into summary when columns are not migrated yet.
    payload.summary = foldFeedbackIntoSummary(
      payload.summary,
      input.feedbackNote,
      input.sentiment,
    );
    ({ data, error } = await admin.from("program_issues").insert(payload).select("*").single());
  }

  // Pre-migration enums: map new product/category values onto legacy allow-list.
  if (error && isProductOrCategoryConstraint(error.message)) {
    const mapped = mapIssueEnumsForLegacyDb({
      product: String(payload.product),
      category: String(payload.category),
    });
    payload = { ...payload, product: mapped.product, category: mapped.category };
    ({ data, error } = await admin.from("program_issues").insert(payload).select("*").single());
  }

  // Final catch-all: apply every graceful degradation at once.
  // Partial retries above can still fail when multiple constraints fire together
  // (e.g. new product + missing sentiment columns after source fallback).
  if (error) {
    const safe = applySafeInsertDegradations(payload, input);
    ({ data, error } = await admin.from("program_issues").insert(safe).select("*").single());
    if (!error) payload = safe;
  }

  if (error) {
    console.error("[program_issues] create", error.message);
    return null;
  }

  const issue = mapIssue(data as Record<string, unknown>);
  await admin.from("program_issue_events").insert({
    issue_id: issue.id,
    kind: "created",
    actor_email: issue.reporter_email,
    payload: { source: issue.source, severity: issue.severity },
  });
  return issue;
}

export async function listProgramIssues(limit = 200): Promise<ProgramIssueRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("program_issues")
    .select("*")
    .eq("nothing_to_report", false)
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[program_issues] list", error.message);
    return [];
  }

  const rows = (data ?? []).map((r) => mapIssue(r as Record<string, unknown>));
  // Pin + production/high first
  const rank = (i: ProgramIssueRow) => {
    let s = 0;
    if (i.pinned) s += 1000;
    if (i.environment === "production") s += 500;
    if (i.severity === "critical") s += 400;
    if (i.severity === "high") s += 300;
    if (i.status === "open" || i.status === "triaging") s += 50;
    return s;
  };
  return rows.sort((a, b) => rank(b) - rank(a) || b.created_at.localeCompare(a.created_at));
}

export async function listProgramIssuesForEmail(
  email: string,
  limit = 50,
): Promise<ProgramIssueRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("program_issues")
    .select("*")
    .eq("reporter_email", email.trim().toLowerCase())
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[program_issues] list for email", error.message);
    return [];
  }
  return (data ?? []).map((r) => mapIssue(r as Record<string, unknown>));
}

export async function listBetaHubIssues(limit = 100): Promise<ProgramIssueRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const byId = new Map<string, ProgramIssueRow>();

  const { data, error } = await admin
    .from("program_issues")
    .select("*")
    .eq("source", "beta_hub")
    .eq("nothing_to_report", false)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    // Pre-migration DBs may reject beta_hub source filter.
    if (!/beta_hub|check|invalid/i.test(error.message)) {
      console.error("[program_issues] list beta hub", error.message);
    }
  } else {
    for (const row of data ?? []) {
      const mapped = mapIssue(row as Record<string, unknown>);
      byId.set(mapped.id, mapped);
    }
  }

  // Creates may fall back to source=in_app and tag correlation_id when beta_hub
  // is not yet allowed — still surface those on /admin/beta.
  const { data: tagged, error: taggedError } = await admin
    .from("program_issues")
    .select("*")
    .eq("correlation_id", BETA_HUB_CORRELATION_ID)
    .eq("nothing_to_report", false)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (taggedError) {
    if (!/correlation_id|column|schema cache/i.test(taggedError.message)) {
      console.error("[program_issues] list beta hub tagged", taggedError.message);
    }
  } else {
    for (const row of tagged ?? []) {
      const mapped = mapIssue(row as Record<string, unknown>);
      byId.set(mapped.id, mapped);
    }
  }

  if (byId.size === 0 && error && /beta_hub|check|invalid/i.test(error.message)) {
    // Last resort before migrations: show the full Issue Care queue.
    return listProgramIssues(limit);
  }

  return [...byId.values()]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}

export async function getProgramIssueById(id: string): Promise<ProgramIssueRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("program_issues")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return mapIssue(data as Record<string, unknown>);
}

export async function updateProgramIssueStatus(input: {
  id: string;
  status: IssueStatus;
  actorEmail?: string | null;
  fixSummary?: string | null;
  fixVersion?: string | null;
}): Promise<ProgramIssueRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const patch: Record<string, unknown> = {
    status: input.status,
    updated_at: new Date().toISOString(),
  };
  if (input.status === "fixed") {
    patch.fixed_at = new Date().toISOString();
    if (input.fixSummary !== undefined) patch.fix_summary = input.fixSummary?.trim() || null;
    if (input.fixVersion !== undefined) patch.fix_version = input.fixVersion?.trim() || null;
  }
  const { data, error } = await admin
    .from("program_issues")
    .update(patch)
    .eq("id", input.id)
    .select("*")
    .maybeSingle();
  if (error || !data) {
    console.error("[program_issues] update status", error?.message);
    return null;
  }
  await admin.from("program_issue_events").insert({
    issue_id: input.id,
    kind: "status",
    actor_email: input.actorEmail ?? null,
    payload: { status: input.status, fix_summary: input.fixSummary ?? null },
  });
  return mapIssue(data as Record<string, unknown>);
}

export async function addProgramIssueComment(input: {
  issueId: string;
  body: string;
  authorEmail?: string | null;
  authorUserId?: string | null;
  visibleToReporter?: boolean;
}): Promise<{ id: string } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("program_issue_comments")
    .insert({
      issue_id: input.issueId,
      body: input.body.trim(),
      author_email: input.authorEmail ?? null,
      author_user_id: input.authorUserId ?? null,
      visible_to_reporter: Boolean(input.visibleToReporter),
    })
    .select("id")
    .single();
  if (error) {
    console.error("[program_issue_comments] insert", error.message);
    return null;
  }
  await admin.from("program_issue_events").insert({
    issue_id: input.issueId,
    kind: "comment",
    actor_email: input.authorEmail ?? null,
    payload: { visible_to_reporter: Boolean(input.visibleToReporter) },
  });
  return { id: String(data.id) };
}

export async function listIssueComments(issueId: string) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data } = await admin
    .from("program_issue_comments")
    .select("*")
    .eq("issue_id", issueId)
    .order("created_at", { ascending: true });
  return data ?? [];
}

export async function countIssuesByEmails(
  emails: string[],
): Promise<Map<string, { total: number; open: number }>> {
  const map = new Map<string, { total: number; open: number }>();
  if (!emails.length) return map;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return map;
  const { data } = await admin
    .from("program_issues")
    .select("reporter_email, status, nothing_to_report")
    .in(
      "reporter_email",
      emails.map((e) => e.toLowerCase()),
    )
    .limit(5000);
  for (const row of data ?? []) {
    if (row.nothing_to_report) continue;
    const email = String(row.reporter_email).toLowerCase();
    const cur = map.get(email) ?? { total: 0, open: 0 };
    cur.total += 1;
    if (
      row.status === "open" ||
      row.status === "triaging" ||
      row.status === "need_info" ||
      row.status === "in_progress"
    ) {
      cur.open += 1;
    }
    map.set(email, cur);
  }
  return map;
}

export async function claimPromptSend(input: {
  email: string;
  etDate: string;
  stage: string;
  windowKey?: string;
  betaRequestId?: string | null;
}): Promise<"claimed" | "exists" | "error"> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return "error";
  const { error } = await admin.from("program_prompt_sends").insert({
    email: input.email.trim().toLowerCase(),
    et_date: input.etDate,
    stage: input.stage,
    window_key: input.windowKey ?? "",
    beta_request_id: input.betaRequestId ?? null,
    status: "claimed",
  });
  if (error) {
    if (error.code === "23505") return "exists";
    console.error("[program_prompt_sends] claim", error.message);
    return "error";
  }
  return "claimed";
}

export async function markPromptSendResult(input: {
  email: string;
  etDate: string;
  stage: string;
  windowKey?: string;
  status: "sent" | "failed" | "skipped";
  resendId?: string | null;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin
    .from("program_prompt_sends")
    .update({
      status: input.status,
      resend_id: input.resendId ?? null,
    })
    .eq("email", input.email.trim().toLowerCase())
    .eq("et_date", input.etDate)
    .eq("stage", input.stage)
    .eq("window_key", input.windowKey ?? "");
}

export async function insertCheckin(input: {
  email: string;
  betaRequestId?: string | null;
  weekStart: string;
  response: string;
  note?: string | null;
}): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { error } = await admin.from("program_checkins").upsert(
    {
      email: input.email.trim().toLowerCase(),
      beta_request_id: input.betaRequestId ?? null,
      week_start: input.weekStart,
      response: input.response,
      note: input.note?.trim() || null,
    },
    { onConflict: "email,week_start" },
  );
  return !error;
}

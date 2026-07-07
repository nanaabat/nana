import crypto from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createMergePlan, getMergeRequestOwned, resolveMergeRequest } from "@/lib/db/merge";
import { canMergePr, canOpenPr, canReadProject, canReviewPr, getProjectRole } from "@/lib/db/project-access";
import { getStateById } from "@/lib/db/states";

type PullRequestRow = {
  id: string;
  project_id: string;
  source_branch: string;
  target_branch: string;
  source_head_state_id: string | null;
  target_head_state_id: string | null;
  title: string;
  description: string | null;
  status: string;
  approvals_required: number;
  merge_request_id: string | null;
  merged_state_id: string | null;
  created_by: string;
  merged_by: string | null;
  created_at: string;
  updated_at: string;
  merged_at: string | null;
};

type PullRequestCheckInsert = {
  pull_request_id: string;
  check_name: string;
  status: "pass" | "warn" | "fail";
  severity: "info" | "warning" | "error";
  summary: string;
  details: Record<string, unknown>;
};

function fileExt(name: string): string {
  const n = String(name || "").toLowerCase();
  const i = n.lastIndexOf(".");
  return i >= 0 ? n.slice(i + 1) : "";
}

function formatCapability(ext: string): { current: "full" | "partial" | "limited"; target: "full"; mergeGate: "allow" | "warn" | "human_required" } {
  const e = String(ext || "").toLowerCase();
  if (e === "obj") return { current: "full", target: "full", mergeGate: "allow" };
  if (e === "fbx" || e === "pdf") return { current: "partial", target: "full", mergeGate: "warn" };
  if (e === "psd" || e === "ai" || e === "indd") return { current: "partial", target: "full", mergeGate: "warn" };
  if (e === "3dm" || e === "rvt" || e === "dwg" || e === "dxf") return { current: "limited", target: "full", mergeGate: "human_required" };
  return { current: "limited", target: "full", mergeGate: "human_required" };
}

type BBox3 = {
  min: [number, number, number];
  max: [number, number, number];
};

function asNum3(value: unknown): [number, number, number] | null {
  if (!Array.isArray(value) || value.length < 3) return null;
  const a = Number(value[0]);
  const b = Number(value[1]);
  const c = Number(value[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return null;
  return [a, b, c];
}

function extractBboxFromManifest(manifest: Record<string, unknown> | null | undefined): BBox3 | null {
  const m = manifest && typeof manifest === "object" ? manifest : null;
  if (!m) return null;
  const candidates: unknown[] = [
    m.bbox,
    (m.semantic_units as Record<string, unknown> | undefined)?.bbox,
    (m.anchor_sidecar as Record<string, unknown> | undefined)?.bbox,
    (m.sidecar as Record<string, unknown> | undefined)?.bbox,
  ];
  for (const c of candidates) {
    const box = c && typeof c === "object" ? (c as Record<string, unknown>) : null;
    if (!box) continue;
    const min = asNum3(box.min);
    const max = asNum3(box.max);
    if (!min || !max) continue;
    if (max[0] < min[0] || max[1] < min[1] || max[2] < min[2]) continue;
    return { min, max };
  }
  return null;
}

function bboxVolume(b: BBox3): number {
  return Math.max(0, b.max[0] - b.min[0]) * Math.max(0, b.max[1] - b.min[1]) * Math.max(0, b.max[2] - b.min[2]);
}

function bboxOverlapRatio(a: BBox3, b: BBox3): number {
  const ix = Math.max(0, Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]));
  const iy = Math.max(0, Math.min(a.max[1], b.max[1]) - Math.max(a.min[1], b.min[1]));
  const iz = Math.max(0, Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]));
  const inter = ix * iy * iz;
  if (inter <= 0) return 0;
  const minV = Math.min(bboxVolume(a), bboxVolume(b));
  if (minV <= 0) return 0;
  return inter / minV;
}

async function computeAndPersistPrChecks(input: {
  prId: string;
  projectId: string;
  sourceStateId: string | null;
  targetStateId: string | null;
  mergeRequestId: string | null;
  userId: string;
}) {
  const supabase = await createSupabaseServerClient();
  await supabase.from("pull_request_checks").delete().eq("pull_request_id", input.prId);

  const checks: PullRequestCheckInsert[] = [];
  const [sourceState, targetState, mergeReq] = await Promise.all([
    input.sourceStateId ? getStateById(input.sourceStateId) : Promise.resolve(null),
    input.targetStateId ? getStateById(input.targetStateId) : Promise.resolve(null),
    input.mergeRequestId
      ? getMergeRequestOwned(input.userId, input.projectId, input.mergeRequestId)
      : Promise.resolve(null),
  ]);

  // Check 1: previews should be present/ready for visual design review.
  const srcPreview = String(sourceState?.preview_job?.status || "");
  const tgtPreview = String(targetState?.preview_job?.status || "");
  const previewOk = ["ready", "degraded"].includes(srcPreview) && ["ready", "degraded"].includes(tgtPreview);
  checks.push({
    pull_request_id: input.prId,
    check_name: "visual_preview_readiness",
    status: previewOk ? "pass" : "warn",
    severity: previewOk ? "info" : "warning",
    summary: previewOk
      ? "Visual previews are available for source and target heads."
      : "Preview(s) missing or pending; reviewers may lack full visual context.",
    details: {
      source_preview_status: srcPreview || "none",
      target_preview_status: tgtPreview || "none",
    },
  });

  // Check 2: format capability/gating for primary artifacts.
  const sourcePrimary = (sourceState?.files || []).find((f) => f.artifact_role === "primary") || null;
  const targetPrimary = (targetState?.files || []).find((f) => f.artifact_role === "primary") || null;
  const exts = [fileExt(sourcePrimary?.original_filename || ""), fileExt(targetPrimary?.original_filename || "")]
    .filter(Boolean);
  const capRows = exts.map((ext) => ({ ext, ...formatCapability(ext) }));
  const hasHumanRequired = capRows.some((r) => r.mergeGate === "human_required");
  const hasWarn = capRows.some((r) => r.mergeGate === "warn");
  checks.push({
    pull_request_id: input.prId,
    check_name: "format_capability_gate",
    status: hasHumanRequired ? "fail" : hasWarn ? "warn" : "pass",
    severity: hasHumanRequired ? "error" : hasWarn ? "warning" : "info",
    summary: hasHumanRequired
      ? "Primary format requires design-human merge gate (limited semantic merge support)."
      : hasWarn
        ? "Primary format is partially supported; visual review required."
        : "Primary format supports current semantic merge path.",
    details: { formats: capRows },
  });

  // Check 3: merge envelope risk / conflict signal.
  const envelope = (mergeReq?.conflict_envelope || {}) as Record<string, unknown>;
  const risk = String(envelope.risk || "medium");
  const conflicts = Array.isArray(envelope.artifact_conflicts) ? envelope.artifact_conflicts : [];
  const requiresHuman = conflicts.some((c) => Boolean((c as Record<string, unknown>).requires_human));
  checks.push({
    pull_request_id: input.prId,
    check_name: "merge_envelope_risk",
    status: requiresHuman || risk === "high" ? "warn" : "pass",
    severity: requiresHuman || risk === "high" ? "warning" : "info",
    summary:
      requiresHuman || risk === "high"
        ? "Merge envelope indicates human review is required for one or more artifacts."
        : "Merge envelope risk is acceptable.",
    details: {
      risk,
      conflict_count: conflicts.length,
      requires_human: requiresHuman,
    },
  });

  // Check 4: first spatial guardrail using bbox overlap metadata.
  const sourceExt = fileExt(sourcePrimary?.original_filename || "");
  const targetExt = fileExt(targetPrimary?.original_filename || "");
  const spatialFormat = new Set(["obj", "fbx", "3dm", "rvt", "dwg", "dxf"]);
  const spatialApplicable = spatialFormat.has(sourceExt) || spatialFormat.has(targetExt);
  const srcBox = extractBboxFromManifest(
    sourceState?.preview_job?.manifest && typeof sourceState.preview_job.manifest === "object"
      ? (sourceState.preview_job.manifest as Record<string, unknown>)
      : null
  );
  const tgtBox = extractBboxFromManifest(
    targetState?.preview_job?.manifest && typeof targetState.preview_job.manifest === "object"
      ? (targetState.preview_job.manifest as Record<string, unknown>)
      : null
  );
  const overlap = srcBox && tgtBox ? bboxOverlapRatio(srcBox, tgtBox) : null;
  const highSpatialOverlap = overlap != null && overlap >= 0.7;
  const mediumSpatialOverlap = overlap != null && overlap >= 0.4;
  const primaryHardConflict = conflicts.some(
    (c) =>
      String((c as Record<string, unknown>).role || "") === "primary" &&
      String((c as Record<string, unknown>).class || "") === "both_changed_different" &&
      Boolean((c as Record<string, unknown>).requires_human)
  );
  const geoStatus: "pass" | "warn" | "fail" = !spatialApplicable
    ? "pass"
    : overlap == null
      ? "warn"
      : highSpatialOverlap && primaryHardConflict
        ? "fail"
        : mediumSpatialOverlap
          ? "warn"
          : "pass";
  const geoSeverity: "info" | "warning" | "error" =
    geoStatus === "fail" ? "error" : geoStatus === "warn" ? "warning" : "info";
  checks.push({
    pull_request_id: input.prId,
    check_name: "geometry_overlap_risk",
    status: geoStatus,
    severity: geoSeverity,
    summary:
      geoStatus === "fail"
        ? "High spatial overlap plus conflicting primary edits; geometry collision risk is blocking."
        : geoStatus === "warn"
          ? overlap == null
            ? "Spatial formats detected but bbox metadata is missing; geometry overlap risk cannot be fully evaluated."
            : "Spatial overlap detected; review geometry envelope before merge."
          : "No significant geometry overlap risk detected for available bbox metadata.",
    details: {
      source_ext: sourceExt || null,
      target_ext: targetExt || null,
      overlap_ratio: overlap,
      primary_conflict_requires_human: primaryHardConflict,
      source_bbox: srcBox,
      target_bbox: tgtBox,
    },
  });

  const { error } = await supabase.from("pull_request_checks").insert(checks.map((c) => ({ id: crypto.randomUUID(), ...c })));
  if (error) {
    const msg = String(error.message || "");
    if (!/pull_request_checks|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      throw new Error(error.message);
    }
  }
}

async function resolveBranchHeadState(projectId: string, branchName: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const run = (withBranch: boolean) =>
    supabase
      .from("states")
      .select(withBranch ? "id, branch_name, created_at" : "id, created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(1000);
  let { data, error } = await run(true);
  const msg = String(error?.message || "");
  if (error && /branch_name|column|schema cache|does not exist|unexpected input/i.test(msg)) {
    ({ data, error } = await run(false));
  }
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Array<{ id: string; branch_name?: string | null }>;
  if (!rows.length) return null;
  const target = String(branchName || "main").trim().toLowerCase();
  const match = rows.find((r) => String(r.branch_name || "main").trim().toLowerCase() === target);
  return match ? String(match.id) : null;
}

export async function listPullRequests(projectId: string, userId: string): Promise<PullRequestRow[]> {
  const role = await getProjectRole(projectId, userId);
  if (!canReadProject(role)) throw new Error("Project not found");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pull_requests")
    .select("*")
    .eq("project_id", projectId)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as PullRequestRow[];
}

export async function createPullRequest(
  user: User,
  input: {
    projectId: string;
    sourceBranch: string;
    targetBranch: string;
    title: string;
    description?: string | null;
    approvalsRequired?: number;
  }
): Promise<PullRequestRow> {
  const role = await getProjectRole(input.projectId, user.id);
  if (!canOpenPr(role)) throw new Error("You do not have permission to open pull requests.");
  const sourceBranch = String(input.sourceBranch || "main").trim();
  const targetBranch = String(input.targetBranch || "main").trim();
  if (!sourceBranch || !targetBranch) throw new Error("Source and target branch are required.");
  if (sourceBranch === targetBranch) throw new Error("Source and target branch must be different.");

  const sourceHead = await resolveBranchHeadState(input.projectId, sourceBranch);
  const targetHead = await resolveBranchHeadState(input.projectId, targetBranch);
  if (!sourceHead) throw new Error(`No states found on source branch '${sourceBranch}'.`);
  if (!targetHead) throw new Error(`No states found on target branch '${targetBranch}'.`);

  const merge = await createMergePlan(user, {
    projectId: input.projectId,
    leftStateId: targetHead,
    rightStateId: sourceHead,
  });
  const supabase = await createSupabaseServerClient();
  const approvalsRequired = Math.max(1, Math.min(10, Number(input.approvalsRequired || 1)));
  const id = crypto.randomUUID();
  const { data, error } = await supabase
    .from("pull_requests")
    .insert({
      id,
      project_id: input.projectId,
      source_branch: sourceBranch,
      target_branch: targetBranch,
      source_head_state_id: sourceHead,
      target_head_state_id: targetHead,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      status: "open",
      approvals_required: approvalsRequired,
      merge_request_id: merge.id,
      merged_state_id: null,
      created_by: user.id,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "Failed to create pull request");
  const out = data as PullRequestRow;
  await computeAndPersistPrChecks({
    prId: out.id,
    projectId: input.projectId,
    sourceStateId: out.source_head_state_id,
    targetStateId: out.target_head_state_id,
    mergeRequestId: out.merge_request_id,
    userId: user.id,
  });
  return out;
}

export async function getPullRequest(projectId: string, prId: string, userId: string) {
  const role = await getProjectRole(projectId, userId);
  if (!canReadProject(role)) throw new Error("Project not found");
  const supabase = await createSupabaseServerClient();
  const { data: pr, error } = await supabase
    .from("pull_requests")
    .select("*")
    .eq("id", prId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!pr) return null;
  const currentSourceHead = await resolveBranchHeadState(projectId, String((pr as Record<string, unknown>).source_branch || "main"));
  const [reviewsRes, commentsRes, assignmentsRes, checksRes, mergeReq] = await Promise.all([
    supabase
      .from("pull_request_reviews")
      .select("*")
      .eq("pull_request_id", prId)
      .order("created_at", { ascending: true }),
    supabase
      .from("pull_request_comments")
      .select("*")
      .eq("pull_request_id", prId)
      .order("created_at", { ascending: true }),
    supabase
      .from("pull_request_reviewer_assignments")
      .select("*")
      .eq("pull_request_id", prId)
      .order("created_at", { ascending: true }),
    supabase
      .from("pull_request_checks")
      .select("*")
      .eq("pull_request_id", prId)
      .order("created_at", { ascending: false }),
    (pr as Record<string, unknown>).merge_request_id
      ? getMergeRequestOwned(userId, projectId, String((pr as Record<string, unknown>).merge_request_id))
      : Promise.resolve(null),
  ]);
  if (reviewsRes.error) throw new Error(reviewsRes.error.message);
  if (commentsRes.error) throw new Error(commentsRes.error.message);
  if (assignmentsRes.error) {
    const msg = String(assignmentsRes.error.message || "");
    if (!/pull_request_reviewer_assignments|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      throw new Error(assignmentsRes.error.message);
    }
  }
  if (checksRes.error) {
    const msg = String(checksRes.error.message || "");
    if (!/pull_request_checks|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      throw new Error(checksRes.error.message);
    }
  }
  const reviews = (reviewsRes.data ?? []) as Array<Record<string, unknown>>;
  // Git-like behavior: approvals become stale when source head changes.
  const staleReviewIds = reviews
    .filter((r) => String(r.reviewed_source_head_state_id || "") !== String(currentSourceHead || ""))
    .map((r) => String(r.id || ""))
    .filter(Boolean);
  if (staleReviewIds.length) {
    await supabase.from("pull_request_reviews").update({ dismissed: true }).in("id", staleReviewIds);
    for (const r of reviews) {
      const id = String(r.id || "");
      r.dismissed = staleReviewIds.includes(id);
    }
  }

  return {
    pr: pr as PullRequestRow,
    reviews,
    comments: commentsRes.data ?? [],
    assignments: assignmentsRes.data ?? [],
    checks: checksRes.data ?? [],
    merge_request: mergeReq,
    role,
  };
}

export async function assignPullRequestReviewer(
  user: User,
  input: { projectId: string; prId: string; reviewerUserId: string }
) {
  const role = await getProjectRole(input.projectId, user.id);
  if (!canMergePr(role)) throw new Error("You do not have permission to assign reviewers.");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("pull_request_reviewer_assignments").upsert(
    {
      id: crypto.randomUUID(),
      pull_request_id: input.prId,
      reviewer_user_id: input.reviewerUserId,
      assigned_by: user.id,
    },
    { onConflict: "pull_request_id,reviewer_user_id", ignoreDuplicates: false }
  );
  if (error) throw new Error(error.message);
}

export async function unassignPullRequestReviewer(
  user: User,
  input: { projectId: string; prId: string; reviewerUserId: string }
) {
  const role = await getProjectRole(input.projectId, user.id);
  if (!canMergePr(role)) throw new Error("You do not have permission to assign reviewers.");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("pull_request_reviewer_assignments")
    .delete()
    .eq("pull_request_id", input.prId)
    .eq("reviewer_user_id", input.reviewerUserId);
  if (error) throw new Error(error.message);
}

export async function addPullRequestComment(
  user: User,
  input: { projectId: string; prId: string; body: string; filePath?: string | null; lineStart?: number | null; lineEnd?: number | null }
) {
  const role = await getProjectRole(input.projectId, user.id);
  if (!canReadProject(role)) throw new Error("Project not found");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("pull_request_comments").insert({
    id: crypto.randomUUID(),
    pull_request_id: input.prId,
    author_user_id: user.id,
    body: input.body.trim(),
    file_path: input.filePath?.trim() || null,
    line_start: input.lineStart ?? null,
    line_end: input.lineEnd ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function submitPullRequestReview(
  user: User,
  input: { projectId: string; prId: string; decision: "approved" | "changes_requested" | "commented"; body?: string | null }
) {
  const role = await getProjectRole(input.projectId, user.id);
  if (!canReviewPr(role)) throw new Error("You do not have permission to review pull requests.");
  const prBundle = await getPullRequest(input.projectId, input.prId, user.id);
  if (!prBundle) throw new Error("Pull request not found");
  const pr = prBundle.pr;
  const currentSourceHead = await resolveBranchHeadState(input.projectId, String(pr.source_branch || "main"));

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("pull_request_reviews").insert({
    id: crypto.randomUUID(),
    pull_request_id: input.prId,
    reviewer_user_id: user.id,
    decision: input.decision,
    body: input.body?.trim() || null,
    reviewed_source_head_state_id: currentSourceHead,
    dismissed: false,
  });
  if (error) throw new Error(error.message);

  // Keep PR status in sync with latest review signal.
  const nextStatus = input.decision === "approved" ? "approved" : input.decision === "changes_requested" ? "changes_requested" : "open";
  await supabase
    .from("pull_requests")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", input.prId)
    .eq("project_id", input.projectId);
}

export async function mergePullRequest(
  user: User,
  input: { projectId: string; prId: string; commitMessage?: string; branchName?: string | null }
) {
  const role = await getProjectRole(input.projectId, user.id);
  if (!canMergePr(role)) throw new Error("You do not have permission to merge pull requests.");
  const bundle = await getPullRequest(input.projectId, input.prId, user.id);
  if (!bundle) throw new Error("Pull request not found");
  const pr = bundle.pr;
  if (pr.status === "merged") throw new Error("Pull request already merged.");
  if (!pr.merge_request_id) throw new Error("Pull request has no merge plan.");

  const checks = Array.isArray(bundle.checks) ? bundle.checks : [];
  const blockingChecks = checks.filter(
    (c) => String((c as Record<string, unknown>).status || "") === "fail" && String((c as Record<string, unknown>).severity || "") === "error"
  );
  if (blockingChecks.length) {
    throw new Error("Pull request has blocking design checks. Resolve checks before merge.");
  }

  const currentSourceHead = await resolveBranchHeadState(input.projectId, String(pr.source_branch || "main"));
  const reviews = (bundle.reviews ?? []) as Array<Record<string, unknown>>;
  const latestByReviewer = new Map<string, Record<string, unknown>>();
  for (const r of reviews) {
    const reviewer = String(r.reviewer_user_id || "");
    if (!reviewer) continue;
    latestByReviewer.set(reviewer, r);
  }
  const effective = [...latestByReviewer.values()].filter(
    (r) =>
      String(r.reviewed_source_head_state_id || "") === String(currentSourceHead || "") &&
      !Boolean(r.dismissed)
  );
  const approvals = effective.filter((r) => String(r.decision || "") === "approved").length;
  const changesRequested = effective.some((r) => String(r.decision || "") === "changes_requested");
  if (changesRequested) throw new Error("Cannot merge while changes are requested on current source head.");
  if (approvals < Number(pr.approvals_required || 1)) {
    throw new Error(`Not enough approvals to merge (need ${pr.approvals_required}, got ${approvals}).`);
  }

  const resolved = await resolveMergeRequest(user, {
    projectId: input.projectId,
    mergeRequestId: String(pr.merge_request_id),
    commitMessage: input.commitMessage?.trim() || `Merge PR: ${pr.title}`,
    choices: {},
    branchName: input.branchName || String(pr.target_branch || "main"),
  });
  const supabase = await createSupabaseServerClient();
  const resolvedState = (resolved as Record<string, unknown>).state as Record<string, unknown> | undefined;
  const mergedStateId = String(resolvedState?.id || "");
  await supabase
    .from("pull_requests")
    .update({
      status: "merged",
      merged_by: user.id,
      merged_state_id: mergedStateId || null,
      merged_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.prId)
    .eq("project_id", input.projectId);
  return resolved;
}


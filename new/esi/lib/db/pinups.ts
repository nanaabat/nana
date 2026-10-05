/**
 * Pinups persist on pull_requests.
 * Product: open rows = Office Hours; folded rows = Pinup (progress on main).
 */

import crypto from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/db/server";
import { canMergePr, canOpenPr, canReadProject, canReviewPr, getProjectRole } from "@/lib/db/project-access";
import { listPullRequests } from "@/lib/db/pull-requests";
import { getGosHeadMoment, getGosMomentById, listGosMoments } from "@/lib/gos/moment-store";
import { GOS_LANE_MAIN } from "@/lib/gos/types";
import {
  namedSealRequired,
  encodePinupBranch,
  encodePinupDescription,
  findOpenPinupForSheetLane,
  foldCopy,
  parsePinupBranch,
  parsePinupDescription,
  pinupHumanNote,
  pinupIsStale,
  PINUP_NEW_SEAL_LOOK_AGAIN,
  type PinupMeta,
} from "@/lib/projects/pinup";
import { buildGosCollabStamp } from "@/lib/gos/collab-seal";
import { createGosMoment } from "@/lib/gos/moment-store";
import { isGosSheetManifest } from "@/lib/gos/types";

export type PinupListItem = {
  id: string;
  title: string;
  status: string;
  sheet_key: string | null;
  source_lane_key: string | null;
  target_lane_key: string;
  source_moment_id: string | null;
  target_moment_id: string | null;
  stale: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  critic_count: number;
  note: string | null;
};

function asPinup(row: {
  id: string;
  title: string;
  status: string;
  source_branch: string;
  target_branch: string;
  description: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  source_head_state_id?: string | null;
  target_head_state_id?: string | null;
}): Omit<PinupListItem, "stale" | "critic_count"> {
  const parsed = parsePinupDescription(row.description);
  const src = parsePinupBranch(row.source_branch);
  const tgt = parsePinupBranch(row.target_branch);
  return {
    id: row.id,
    title: row.title,
    status: row.status === "merged" ? "folded" : row.status,
    sheet_key: parsed?.sheet_key || src?.sheet_key || null,
    source_lane_key: parsed?.source_lane_key || src?.lane_key || null,
    target_lane_key: parsed?.target_lane_key || tgt?.lane_key || GOS_LANE_MAIN,
    source_moment_id: parsed?.source_moment_id || null,
    target_moment_id: parsed?.target_moment_id || null,
    created_by: row.created_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
    note: pinupHumanNote(row.description),
  };
}

export async function listPinups(projectId: string, userId: string): Promise<PinupListItem[]> {
  const rows = await listPullRequests(projectId, userId);
  const items = rows.map((r) => asPinup(r));
  const supabase = await createSupabaseServerClient();
  const ids = items.map((i) => i.id);
  const counts = new Map<string, number>();
  if (ids.length) {
    const { data: comments } = await supabase
      .from("pull_request_comments")
      .select("pull_request_id")
      .in("pull_request_id", ids);
    for (const c of comments || []) {
      const id = String((c as { pull_request_id?: string }).pull_request_id || "");
      if (!id) continue;
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  const withStale: PinupListItem[] = [];
  for (const item of items) {
    let stale = false;
    if (item.sheet_key && item.target_moment_id) {
      const head = await getGosHeadMoment({
        vaultId: projectId,
        sheetKey: item.sheet_key,
        laneKey: item.target_lane_key || GOS_LANE_MAIN,
      }).catch(() => null);
      stale = pinupIsStale({
        target_moment_id: item.target_moment_id,
        current_main_moment_id: head?.id ?? null,
      });
    }
    withStale.push({ ...item, stale, critic_count: counts.get(item.id) || 0 });
  }
  return withStale;
}

export async function getPinupDetail(projectId: string, pinupId: string, userId: string) {
  const role = await getProjectRole(projectId, userId);
  if (!canReadProject(role)) throw new Error("Vault not found");
  const { getPullRequest } = await import("@/lib/db/pull-requests");
  const bundle = await getPullRequest(projectId, pinupId, userId);
  if (!bundle) return null;
  const pinup = {
    ...asPinup(bundle.pr),
    stale: false,
    critic_count: (bundle.comments as unknown[]).length,
  };
  if (pinup.sheet_key && pinup.target_moment_id) {
    const head = await getGosHeadMoment({
      vaultId: projectId,
      sheetKey: pinup.sheet_key,
      laneKey: pinup.target_lane_key || GOS_LANE_MAIN,
    }).catch(() => null);
    pinup.stale = pinupIsStale({
      target_moment_id: pinup.target_moment_id,
      current_main_moment_id: head?.id ?? null,
    });
  }
  const critiques = (bundle.comments as Array<Record<string, unknown>>).map((c) => ({
    id: String(c.id || ""),
    body: String(c.body || ""),
    created_by: String(c.author_user_id || c.created_by || ""),
    created_at: String(c.created_at || ""),
  }));
  const reviews = (bundle.reviews as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id || ""),
    decision: String(r.decision || ""),
    created_by: String(r.created_by || ""),
    dismissed: Boolean(r.dismissed),
    created_at: String(r.created_at || ""),
  }));
  return { pinup, critiques, reviews, role };
}

export async function createPinup(
  user: User,
  input: {
    projectId: string;
    sheetKey: string;
    sourceMomentId: string;
    title: string;
    note?: string | null;
  }
) {
  const role = await getProjectRole(input.projectId, user.id);
  if (!canOpenPr(role)) throw new Error("You do not have permission to open Office Hours.");
  const sheetKey = String(input.sheetKey || "").trim();
  const sourceMomentId = String(input.sourceMomentId || "").trim();
  const title = String(input.title || "").trim();
  if (!sheetKey || !sourceMomentId || !title) throw new Error("sheet, Seal, and title are required.");

  const source = await getGosMomentById({ momentId: sourceMomentId, vaultId: input.projectId });
  if (!source) throw new Error("Seal not found in this vault.");
  if (source.sheet_key !== sheetKey) throw new Error("Seal does not belong to this sheet.");
  if (!namedSealRequired(source.label)) throw new Error("Open Office Hours on a named Seal, not an empty moment.");

  const existing = await listPullRequests(input.projectId, user.id);
  const open = findOpenPinupForSheetLane(existing, sheetKey, source.lane_key);
  if (open) {
    throw new Error(
      "This sheet already has open Office Hours on that lane. Seal again to update its tip, or close it."
    );
  }

  const main = await getGosHeadMoment({
    vaultId: input.projectId,
    sheetKey,
    laneKey: GOS_LANE_MAIN,
  });
  const meta: PinupMeta = {
    sheet_key: sheetKey,
    source_moment_id: source.id,
    target_moment_id: main?.id ?? null,
    source_lane_key: source.lane_key,
    target_lane_key: GOS_LANE_MAIN,
    seal_label: source.label,
  };

  const supabase = await createSupabaseServerClient();
  const id = crypto.randomUUID();
  const { data, error } = await supabase
    .from("pull_requests")
    .insert({
      id,
      project_id: input.projectId,
      source_branch: encodePinupBranch(sheetKey, source.lane_key),
      target_branch: encodePinupBranch(sheetKey, GOS_LANE_MAIN),
      source_head_state_id: null,
      target_head_state_id: null,
      title,
      description: encodePinupDescription(meta, input.note),
      status: "open",
      approvals_required: 1,
      merge_request_id: null,
      merged_state_id: null,
      created_by: user.id,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "Failed to open Office Hours");
  const created = { ...asPinup(data as Parameters<typeof asPinup>[0]), stale: false, critic_count: 0 };
  void import("@/lib/db/office-hours-checks").then(({ seedOfficeHoursChecks }) =>
    seedOfficeHoursChecks(created.id, sheetKey).catch(() => null)
  );
  void import("@/lib/db/seat-memory").then(({ recordSeatMemory }) =>
    recordSeatMemory({
      userId: user.id,
      surface: "office_hours",
      action: "open",
      projectId: input.projectId,
    }).catch(() => undefined)
  );
  const { data: proj } = await supabase
    .from("projects")
    .select("owner_id, title")
    .eq("id", input.projectId)
    .maybeSingle();
  void import("@/lib/db/vault-activity").then(({ recordVaultActivity }) =>
    recordVaultActivity({
      projectId: input.projectId,
      kind: "pinup_opened",
      actorId: user.id,
      pinupId: created.id,
      pinupTitle: created.title,
      vaultTitle: String((proj as { title?: string } | null)?.title || ""),
      pinupAuthorId: user.id,
      ownerId: (proj as { owner_id?: string } | null)?.owner_id,
    })
  );
  void import("@/lib/db/vault-chat").then(({ createVaultChatMessage }) =>
    import("@/lib/projects/line").then(({ vaultLineOpenedPing }) => {
      const meta = user.user_metadata as Record<string, unknown> | undefined;
      const actorLabel =
        (typeof meta?.name === "string" && meta.name) ||
        (typeof meta?.full_name === "string" && meta.full_name) ||
        user.email ||
        "Someone";
      return createVaultChatMessage(input.projectId, user, {
        body: vaultLineOpenedPing({
          actorLabel: String(actorLabel),
          pinupTitle: created.title,
          pinupId: created.id,
        }),
      }).catch(() => null);
    })
  );
  return created;
}

/** After a new Seal on an open Pinup lane: track the tip and dismiss critic approve. */
export async function advanceOpenPinupTip(params: {
  vaultId: string;
  sheetKey: string;
  laneKey: string;
  newMomentId: string;
}): Promise<{ updated: number; look_again: string }> {
  const supabase = await createSupabaseServerClient();
  const branch = encodePinupBranch(params.sheetKey, params.laneKey);
  const { data: rows } = await supabase
    .from("pull_requests")
    .select("id, description, status")
    .eq("project_id", params.vaultId)
    .eq("source_branch", branch)
    .in("status", ["open", "approved", "changes_requested"]);
  let updated = 0;
  for (const row of rows || []) {
    const meta = parsePinupDescription(row.description);
    if (!meta) continue;
    const nextMeta: PinupMeta = { ...meta, source_moment_id: params.newMomentId };
    const note = pinupHumanNote(row.description);
    const nextStatus = String(row.status) === "approved" ? "open" : row.status;
    await supabase
      .from("pull_requests")
      .update({
        description: encodePinupDescription(nextMeta, note),
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("project_id", params.vaultId);
    await supabase
      .from("pull_request_reviews")
      .update({ dismissed: true })
      .eq("pull_request_id", row.id)
      .eq("dismissed", false);
    updated += 1;
  }
  return { updated, look_again: PINUP_NEW_SEAL_LOOK_AGAIN };
}

export async function foldPinup(
  user: User,
  input: { projectId: string; pinupId: string; confirmKeepTheirs?: boolean }
) {
  const role = await getProjectRole(input.projectId, user.id);
  if (!canMergePr(role)) throw new Error("Only owners and maintainers can Fold to main.");
  if (!canReadProject(role)) throw new Error("Vault not found");

  const supabase = await createSupabaseServerClient();
  const { data: row, error } = await supabase
    .from("pull_requests")
    .select("*")
    .eq("id", input.pinupId)
    .eq("project_id", input.projectId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) throw new Error("Office Hours not found");
  if (String(row.status) === "merged") throw new Error("Office Hours already folded.");

  const pinup = asPinup(row as Parameters<typeof asPinup>[0]);
  const sheetKey = pinup.sheet_key;
  if (!sheetKey || !pinup.source_moment_id) throw new Error("Office Hours is missing a sheet Seal.");

  const main = await getGosHeadMoment({
    vaultId: input.projectId,
    sheetKey,
    laneKey: pinup.target_lane_key || GOS_LANE_MAIN,
  });
  if (
    pinupIsStale({
      target_moment_id: pinup.target_moment_id,
      current_main_moment_id: main?.id ?? null,
    })
  ) {
    const err = Object.assign(new Error("Main moved on this sheet. Land new main and Zip again."), {
      code: "ZIP_STALE_OURS",
    });
    throw err;
  }

  const { data: checkRows } = await supabase
    .from("pull_request_checks")
    .select("check_name, status, severity, summary")
    .eq("pull_request_id", input.pinupId);
  const checks = (checkRows || []).map((c) => ({
    check_name: String((c as { check_name?: string }).check_name || ""),
    status: String((c as { status?: string }).status || ""),
    severity: String((c as { severity?: string }).severity || ""),
    summary: String((c as { summary?: string }).summary || ""),
  }));
  const { mergeBlockedByDesignChecks } = await import("@/lib/projects/vault-reviews");
  const { foldHumanRequired } = await import("@/lib/projects/pinup");
  const hostRequired = foldHumanRequired(sheetKey);
  const gate = mergeBlockedByDesignChecks(checks);
  if (gate.blocked && !hostRequired) {
    throw new Error(gate.message);
  }

  const copy = foldCopy(sheetKey);
  if (copy.needs_host) {
    return {
      ok: false,
      needs_host: true,
      host: copy.host,
      message: copy.message,
      pinup,
    };
  }

  if (!input.confirmKeepTheirs) {
    return {
      ok: false,
      needs_host: false,
      host: copy.host,
      message: copy.message,
      pinup,
    };
  }

  const theirs = await getGosMomentById({
    momentId: pinup.source_moment_id,
    vaultId: input.projectId,
  });
  if (!theirs) throw new Error("Office Hours Seal not found.");
  if (theirs.sheet_key !== pinup.sheet_key) {
    throw new Error("Fold is same-sheet only. Never Zip across different files.");
  }

  const stamp = buildGosCollabStamp({
    role,
    tool: "desk",
    sealKind: "zip_fold",
    pinupId: pinup.id,
  });
  const zip = {
    schema: "gos_zip_v1" as const,
    sheet_key: pinup.sheet_key,
    ours_moment_id: main?.id ?? pinup.source_moment_id,
    theirs_moment_id: pinup.source_moment_id,
    from_lane_key: pinup.source_lane_key || "main",
    into_lane_key: GOS_LANE_MAIN,
    host_tool: "desk",
    ops: [{ op: "keep_theirs" as const }],
    accepted_at: new Date().toISOString(),
  };
  const manifest = isGosSheetManifest(theirs.manifest)
    ? { ...theirs.manifest, collab: stamp, zip }
    : theirs.manifest;

  const folded = await createGosMoment({
    vaultId: input.projectId,
    actorUserId: user.id,
    label: `Fold: ${pinup.title}`.slice(0, 500),
    parentMomentId: main?.id ?? null,
    laneKey: GOS_LANE_MAIN,
    mode: theirs.mode,
    manifest,
  });

  await supabase
    .from("pull_requests")
    .update({
      status: "merged",
      merged_by: user.id,
      merged_state_id: null,
      description: encodePinupDescription({
        sheet_key: pinup.sheet_key,
        source_moment_id: pinup.source_moment_id,
        target_moment_id: folded.moment.id,
        source_lane_key: pinup.source_lane_key || "main",
        target_lane_key: pinup.target_lane_key,
        seal_label: pinup.title,
      }),
      merged_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
      .eq("id", pinup.id)
      .eq("project_id", input.projectId);

  void import("@/lib/db/vault-activity").then(({ recordVaultActivity }) =>
    recordVaultActivity({
      projectId: input.projectId,
      kind: "pinup_folded",
      actorId: user.id,
      pinupId: pinup.id,
      pinupTitle: pinup.title,
      pinupAuthorId: pinup.created_by,
    })
  );
  void import("@/lib/db/seat-memory").then(({ recordSeatMemory }) =>
    recordSeatMemory({
      userId: user.id,
      surface: "office_hours",
      action: "fold",
      projectId: input.projectId,
    }).catch(() => undefined)
  );

  void import("@/lib/db/vault-chat").then(({ createVaultChatMessage }) =>
    import("@/lib/projects/line").then(({ vaultLineFoldedPing }) => {
      const meta = user.user_metadata as Record<string, unknown> | undefined;
      const actorLabel =
        (typeof meta?.name === "string" && meta.name) ||
        (typeof meta?.full_name === "string" && meta.full_name) ||
        user.email ||
        "Someone";
      return createVaultChatMessage(input.projectId, user, {
        body: vaultLineFoldedPing({
          actorLabel: String(actorLabel),
          pinupTitle: pinup.title,
          pinupId: pinup.id,
          sheetKey: pinup.sheet_key,
        }),
      }).catch(() => null);
    })
  );

  void import("@/lib/db/vault-sheets").then(({ setCurrentGosSeal }) =>
    setCurrentGosSeal({
      projectId: input.projectId,
      sheetKey,
      sealId: folded.moment.id,
      actorUserId: user.id,
      actor: user,
      laneKey: GOS_LANE_MAIN,
    }).catch(() => null)
  );

  return {
    ok: true,
    needs_host: false,
    host: copy.host,
    message: copy.message,
    moment: folded.moment,
    pinup: { ...pinup, status: "folded", stale: false, critic_count: 0 },
  };
}

export async function listVaultSheetsForProject(projectId: string, userId: string) {
  const role = await getProjectRole(projectId, userId);
  if (!canReadProject(role)) throw new Error("Vault not found");
  const moments = await listGosMoments({ vaultId: projectId, limit: 200 });
  return moments;
}

export { canReviewPr };

/**
 * GOS collab Seal helpers: lane rules, stamp on moment manifest, Seal response copy.
 */

import type { ProjectRole } from "@/lib/db/project-access-types";
import { canGosSealVault, canMergePr } from "@/lib/projects/vault-membership";
import { GOS_LANE_MAIN } from "@/lib/gos/types";

export const CRITIC_SEAL_DENIED =
  "Reviewers critique; they do not Seal. Leave notes on Office Hours.";
export const CONTRIBUTOR_MAIN_DENIED =
  "Contributors cannot Seal on main. Open a lane or Knife first.";
export const VIEWER_SEAL_DENIED = "Viewers cannot Seal this vault.";

export type GosSealKind = "work" | "pinup_tip" | "zip_fold";

export type GosCollabActorRole = "owner" | "maintainer" | "collaborator";

export type GosCollabStamp = {
  schema: "gos_collab_v1";
  actor_role_at_seal: GosCollabActorRole;
  seal_kind: GosSealKind;
  tool: string | null;
  pinup_id: string | null;
};

export type ResolveSealLaneOk = {
  ok: true;
  lane_key: string;
  assigned_personal: boolean;
};

export type ResolveSealLaneErr = {
  ok: false;
  error: string;
  code: string;
  status: number;
};

export function gosCollaboratorLaneKey(userId: string): string {
  const id = String(userId || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const short = (id.slice(0, 8) || "user").padEnd(4, "0");
  return `collab-${short}`;
}

export function normalizeSealKind(raw: string | null | undefined): GosSealKind {
  const t = String(raw || "work").trim().toLowerCase();
  if (t === "review" || t === "pinup_tip" || t === "pinup") return "pinup_tip";
  if (t === "zip_fold" || t === "fold" || t === "zip") return "zip_fold";
  return "work";
}

export function normalizeSealTool(raw: string | null | undefined): string | null {
  const t = String(raw || "").trim().toLowerCase();
  if (!t) return null;
  if (t.includes("rhino")) return "rhino";
  if (t.includes("revit")) return "revit";
  if (t.includes("illustrator") || t === "ai") return "illustrator";
  if (t.includes("indesign") || t === "indd") return "indesign";
  if (t.includes("desk") || t === "esi" || t === "gos") return "desk";
  return t.slice(0, 48);
}

function stampRole(role: ProjectRole): GosCollabActorRole {
  if (role === "owner") return "owner";
  if (role === "maintainer") return "maintainer";
  return "collaborator";
}

export function buildGosCollabStamp(input: {
  role: ProjectRole;
  tool?: string | null;
  sealKind: GosSealKind | string;
  pinupId?: string | null;
}): GosCollabStamp {
  return {
    schema: "gos_collab_v1",
    actor_role_at_seal: stampRole(input.role),
    seal_kind: normalizeSealKind(input.sealKind),
    tool: normalizeSealTool(input.tool ?? null),
    pinup_id: String(input.pinupId || "").trim() || null,
  };
}

export function resolveSealLane(input: {
  role: ProjectRole;
  requestedLaneKey?: string | null;
  actorUserId: string;
}): ResolveSealLaneOk | ResolveSealLaneErr {
  const role = input.role;
  if (!canGosSealVault(role)) {
    if (role === "reviewer") {
      return { ok: false, error: CRITIC_SEAL_DENIED, code: "critic_seal_denied", status: 403 };
    }
    return { ok: false, error: VIEWER_SEAL_DENIED, code: "viewer_seal_denied", status: 403 };
  }

  const requestedRaw = String(input.requestedLaneKey || "").trim();
  const requested = requestedRaw || GOS_LANE_MAIN;
  const isMainLane =
    requested === GOS_LANE_MAIN ||
    requested.toLowerCase() === "main" ||
    requested.toLowerCase() === "tl_main";
  const isOwnerLike = role === "owner" || role === "maintainer";

  if (isMainLane) {
    if (!isOwnerLike) {
      return {
        ok: false,
        error: CONTRIBUTOR_MAIN_DENIED,
        code: "contributor_main_denied",
        status: 403,
      };
    }
    return { ok: true, lane_key: isMainLane && requestedRaw ? requested : GOS_LANE_MAIN, assigned_personal: false };
  }

  return { ok: true, lane_key: requested, assigned_personal: false };
}

export function sealSentence(input: {
  role: ProjectRole;
  sheetKey: string;
  laneKey: string;
}): string {
  const sheet = String(input.sheetKey || "sheet").trim() || "sheet";
  const lane = String(input.laneKey || GOS_LANE_MAIN).trim() || GOS_LANE_MAIN;
  if (lane === GOS_LANE_MAIN) {
    return `Sheet ${sheet} sealed on main.`;
  }
  if (input.role === "contributor" || input.role === "maintainer") {
    return `Sheet ${sheet} sealed on your lane ${lane}. Main is unchanged.`;
  }
  return `Sheet ${sheet} sealed on lane ${lane}.`;
}

export function buildSealResponse(input: {
  momentId: string;
  sheetKey: string;
  laneKey: string;
  parentMomentId: string | null;
  actorRoleAtSeal: GosCollabActorRole;
  sealKind: GosSealKind;
  concurrent: boolean;
  yourLaneKey: string;
  mainHeadId: string | null;
  pinupId: string | null;
  role: ProjectRole;
  extra?: Record<string, unknown>;
}): Record<string, unknown> {
  const sentence = sealSentence({
    role: input.role,
    sheetKey: input.sheetKey,
    laneKey: input.laneKey,
  });
  return {
    ok: true,
    moment_id: input.momentId,
    sheet_key: input.sheetKey,
    lane_key: input.laneKey,
    parent_moment_id: input.parentMomentId,
    actor_role_at_seal: input.actorRoleAtSeal,
    seal_kind: input.sealKind,
    concurrent: input.concurrent,
    your_lane_key: input.yourLaneKey,
    main_head_id: input.mainHeadId,
    pinup_id: input.pinupId,
    can_fold: canMergePr(input.role),
    sentence,
    ...(input.extra || {}),
  };
}

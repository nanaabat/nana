import type { StateWithFile } from "@/types/state";

export interface MergeConflictArtifact {
  path: string;
  role: "primary" | "preview" | "other";
  base_hash: string | null;
  left_hash: string | null;
  right_hash: string | null;
  class:
    | "both_changed_same"
    | "both_changed_different"
    | "left_only_changed"
    | "right_only_changed"
    | "left_added"
    | "right_added"
    | "left_deleted"
    | "right_deleted"
    | "unchanged";
  requires_human: boolean;
  recommended_choice: "left" | "right" | "base" | "auto";
}

export interface MergeEnvelope {
  base_state_id: string | null;
  left_state_id: string;
  right_state_id: string;
  risk: "low" | "medium" | "high";
  auto_mergeable: boolean;
  stale_base_warning: boolean;
  artifact_conflicts: MergeConflictArtifact[];
  metadata_conflicts: Array<Record<string, unknown>>;
  recommended_action:
    | "fast_forward"
    | "auto_merge_metadata"
    | "human_select_primary"
    | "human_create_integration_state";
}

type FileLike = {
  artifact_role?: string | null;
  source_relative_path?: string | null;
  original_filename?: string | null;
  sha256?: string | null;
  canonical_hash?: string | null;
  semantic_hash?: string | null;
};

function mapFilesByPath(files: FileLike[]): Map<string, FileLike> {
  const out = new Map<string, FileLike>();
  for (const f of files || []) {
    const p = String(f.source_relative_path || f.original_filename || "").trim().toLowerCase();
    if (!p) continue;
    out.set(p, f);
  }
  return out;
}

function classify(input: {
  path: string;
  base: FileLike | null;
  left: FileLike | null;
  right: FileLike | null;
}): MergeConflictArtifact {
  const b = input.base?.sha256 ? String(input.base.sha256) : null;
  const l = input.left?.sha256 ? String(input.left.sha256) : null;
  const r = input.right?.sha256 ? String(input.right.sha256) : null;
  const lc = input.left?.canonical_hash ? String(input.left.canonical_hash) : null;
  const rc = input.right?.canonical_hash ? String(input.right.canonical_hash) : null;
  const ls = input.left?.semantic_hash ? String(input.left.semantic_hash) : null;
  const rs = input.right?.semantic_hash ? String(input.right.semantic_hash) : null;
  const roleRaw = String(input.left?.artifact_role || input.right?.artifact_role || input.base?.artifact_role || "");
  const role = roleRaw === "primary" || roleRaw === "preview" ? roleRaw : "other";

  if (l === b && r === b) {
    return {
      path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "unchanged",
      requires_human: false, recommended_choice: "auto",
    };
  }
  if (b == null) {
    if (l && r) {
      if (l === r) {
        return {
          path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "both_changed_same",
          requires_human: false, recommended_choice: "left",
        };
      }
      return {
        path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "both_changed_different",
        requires_human: role === "primary", recommended_choice: "auto",
      };
    }
    if (l) {
      return {
        path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "left_added",
        requires_human: false, recommended_choice: "left",
      };
    }
    return {
      path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "right_added",
      requires_human: false, recommended_choice: "right",
    };
  }
  if (l === b && r && r !== b) {
    return {
      path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "right_only_changed",
      requires_human: false, recommended_choice: "right",
    };
  }
  if (r === b && l && l !== b) {
    return {
      path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "left_only_changed",
      requires_human: false, recommended_choice: "left",
    };
  }
  if (!l && r === b) {
    return {
      path: input.path, role, base_hash: b, left_hash: null, right_hash: r, class: "left_deleted",
      requires_human: role === "primary", recommended_choice: "base",
    };
  }
  if (!r && l === b) {
    return {
      path: input.path, role, base_hash: b, left_hash: l, right_hash: null, class: "right_deleted",
      requires_human: role === "primary", recommended_choice: "base",
    };
  }
  if (l && r && l === r) {
    return {
      path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "both_changed_same",
      requires_human: false, recommended_choice: "left",
    };
  }
  if (lc && rc && lc === rc) {
    return {
      path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "both_changed_same",
      requires_human: false, recommended_choice: "left",
    };
  }
  if (ls && rs && ls === rs && role !== "primary") {
    return {
      path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "both_changed_same",
      requires_human: false, recommended_choice: "left",
    };
  }
  return {
    path: input.path, role, base_hash: b, left_hash: l, right_hash: r, class: "both_changed_different",
    requires_human: role === "primary", recommended_choice: "auto",
  };
}

export function buildMergeEnvelope(input: {
  base: StateWithFile | null;
  left: StateWithFile;
  right: StateWithFile;
}): MergeEnvelope {
  const baseByPath = mapFilesByPath(input.base?.files || []);
  const leftByPath = mapFilesByPath(input.left.files || []);
  const rightByPath = mapFilesByPath(input.right.files || []);
  const all = new Set<string>([...baseByPath.keys(), ...leftByPath.keys(), ...rightByPath.keys()]);
  const artifact_conflicts = [...all]
    .sort((a, b) => a.localeCompare(b))
    .map((p) =>
      classify({
        path: p,
        base: baseByPath.get(p) || null,
        left: leftByPath.get(p) || null,
        right: rightByPath.get(p) || null,
      })
    )
    .filter((x) => x.class !== "unchanged");

  const hard = artifact_conflicts.filter((a) => a.requires_human).length;
  const soft = artifact_conflicts.length - hard;
  const risk: "low" | "medium" | "high" = hard > 0 ? "high" : soft > 0 ? "medium" : "low";
  const auto_mergeable = hard === 0;
  const stale_base_warning = !input.base;
  return {
    base_state_id: input.base?.id ?? null,
    left_state_id: input.left.id,
    right_state_id: input.right.id,
    risk,
    auto_mergeable,
    stale_base_warning,
    artifact_conflicts,
    metadata_conflicts: [],
    recommended_action: auto_mergeable
      ? soft > 0
        ? "auto_merge_metadata"
        : "fast_forward"
      : "human_create_integration_state",
  };
}


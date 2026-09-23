import crypto from "node:crypto";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getStateById } from "@/lib/db/states";
import { buildMergeEnvelope } from "@/lib/ooo/merge-planner";
import { tryAutoMergeObj } from "@/lib/ooo/obj-merge";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import type { StateArtifactRole, StateWithFile } from "@/types/state";
import type { User } from "@supabase/supabase-js";
import { objectStore } from "@/lib/storage/object-store";

async function getOwnedState(stateId: string, userId: string): Promise<StateWithFile | null> {
  const state = await getStateById(stateId);
  if (!state) return null;
  const role = await getProjectRole(state.project_id, userId);
  if (!canReadProject(role)) return null;
  return state;
}

function ancestryChainByParentField(
  byId: Map<string, { id: string; parent_state_id: string | null }>,
  startId: string
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  let cur: string | null = startId;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    out.push(cur);
    const row = byId.get(cur);
    cur = row?.parent_state_id ? String(row.parent_state_id) : null;
  }
  return out;
}

async function findCommonAncestor(projectId: string, leftId: string, rightId: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("states")
    .select("id, parent_state_id")
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Array<{ id: string; parent_state_id: string | null }>;
  const byId = new Map(rows.map((r) => [String(r.id), { id: String(r.id), parent_state_id: r.parent_state_id }]));
  const leftChain = ancestryChainByParentField(byId, leftId);
  const rightSet = new Set(ancestryChainByParentField(byId, rightId));
  for (const id of leftChain) if (rightSet.has(id)) return id;
  return null;
}

export async function createMergePlan(user: User, input: { projectId: string; leftStateId: string; rightStateId: string }) {
  const left = await getOwnedState(input.leftStateId, user.id);
  const right = await getOwnedState(input.rightStateId, user.id);
  if (!left || !right) throw new Error("Merge states not found for this project.");
  if (left.project_id !== input.projectId || right.project_id !== input.projectId) {
    throw new Error("Merge states must belong to the selected project.");
  }
  const baseId = await findCommonAncestor(input.projectId, left.id, right.id);
  const base = baseId ? await getStateById(baseId) : null;
  const envelope = buildMergeEnvelope({ base, left, right });
  const supabase = await createSupabaseServerClient();
  const mergeId = crypto.randomUUID();
  const status = envelope.auto_mergeable ? "open" : "conflicted";
  const { error: mergeErr } = await supabase.from("merge_requests").insert({
    id: mergeId,
    project_id: input.projectId,
    base_state_id: envelope.base_state_id,
    left_state_id: left.id,
    right_state_id: right.id,
    status,
    risk: envelope.risk,
    auto_mergeable: envelope.auto_mergeable,
    conflict_envelope: envelope,
    resolution: {},
    created_by: user.id,
  });
  if (mergeErr) throw new Error(mergeErr.message);
  const { error: provErr } = await supabase.from("provenance_events").insert({
    id: crypto.randomUUID(),
    org_id: input.projectId,
    project_id: input.projectId,
    state_id: envelope.base_state_id,
    event_type: "compare",
    actor_user_id: user.id,
    actor_type: "human",
    parent_state_id: left.id,
    child_state_id: right.id,
    source_artifact_sha256: null,
    target_artifact_sha256: null,
    lane_key: null,
    ooo_version: null,
    tool_name: "ooo-merge-plan",
    tool_version: "v1",
    client_surface: "web_manual",
    metadata: { merge_request_id: mergeId, envelope },
  });
  if (provErr && !/provenance_events|relation .* does not exist|schema cache|PGRST/i.test(String(provErr.message || ""))) {
    throw new Error(provErr.message);
  }
  return { id: mergeId, status, envelope };
}

export async function getMergeRequestOwned(userId: string, projectId: string, mergeRequestId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("merge_requests")
    .select("*")
    .eq("id", mergeRequestId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const role = await getProjectRole(projectId, userId);
  if (!canReadProject(role)) return null;
  return data as Record<string, unknown>;
}

export async function resolveMergeRequest(
  user: User,
  input: {
    projectId: string;
    mergeRequestId: string;
    commitMessage: string;
    choices?: Record<string, "left" | "right" | "base">;
    branchName?: string | null;
  }
) {
  const supabase = await createSupabaseServerClient();
  const req = await getMergeRequestOwned(user.id, input.projectId, input.mergeRequestId);
  if (!req) throw new Error("Merge request not found.");
  const status = String(req.status || "");
  if (status === "merged") throw new Error("Merge request already merged.");
  if (status === "cancelled") throw new Error("Merge request is cancelled.");

  const left = await getStateById(String(req.left_state_id || ""));
  const right = await getStateById(String(req.right_state_id || ""));
  const base = req.base_state_id ? await getStateById(String(req.base_state_id || "")) : null;
  if (!left || !right) throw new Error("Merge source states not found.");

  const byPath = (s: StateWithFile | null) => {
    const m = new Map<string, NonNullable<StateWithFile["files"]>[number]>();
    for (const f of s?.files || []) {
      const p = String(f.source_relative_path || f.original_filename || "").trim().toLowerCase();
      if (!p) continue;
      m.set(p, f);
    }
    return m;
  };
  const b = byPath(base);
  const l = byPath(left);
  const r = byPath(right);
  const all = new Set<string>([...b.keys(), ...l.keys(), ...r.keys()]);
  const choices = input.choices || {};
  const conflictRows: Array<Record<string, unknown>> = Array.isArray((req.conflict_envelope as Record<string, unknown> | null)?.artifact_conflicts)
    ? (((req.conflict_envelope as Record<string, unknown>).artifact_conflicts as Record<string, unknown>[]))
    : [];
  const conflictByPath = new Map<string, Record<string, unknown>>();
  for (const c of conflictRows) {
    const p = String(c.path || "").trim().toLowerCase();
    if (p) conflictByPath.set(p, c);
  }

  const stateId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  const selectedFiles: Array<{
    id: string;
    state_id: string;
    storage_path: string;
    original_filename: string;
    source_relative_path?: string | null;
    file_size_bytes: number;
    sha256: string;
    hash_algo?: string | null;
    canonical_hash?: string | null;
    semantic_hash?: string | null;
    cas_object_id?: string | null;
    mime_type: string;
    artifact_role: StateArtifactRole;
  }> = [];

  for (const p of all) {
    const ch = choices[p] || "left";
    const conflict = conflictByPath.get(p) || null;
    const isObj = p.endsWith(".obj");
    const src = ch === "right" ? r.get(p) : ch === "base" ? b.get(p) : l.get(p);
    if (
      isObj &&
      conflict &&
      String(conflict.class || "") === "both_changed_different" &&
      String(conflict.role || "") === "primary"
    ) {
      const bf = b.get(p) || null;
      const lf = l.get(p) || null;
      const rf = r.get(p) || null;
      if (bf?.storage_path && lf?.storage_path && rf?.storage_path) {
        const [bBlob, lBlob, rBlob] = await Promise.all([
          objectStore("state-files").download(String(bf.storage_path)),
          objectStore("state-files").download(String(lf.storage_path)),
          objectStore("state-files").download(String(rf.storage_path)),
        ]);
        if (!bBlob.error && !lBlob.error && !rBlob.error && bBlob.data && lBlob.data && rBlob.data) {
          const dec = new TextDecoder("utf-8", { fatal: false });
          const merged = tryAutoMergeObj({
            baseText: dec.decode(await bBlob.data.arrayBuffer()),
            leftText: dec.decode(await lBlob.data.arrayBuffer()),
            rightText: dec.decode(await rBlob.data.arrayBuffer()),
          });
          if (merged.ok && merged.mergedText) {
            const bytes = new TextEncoder().encode(merged.mergedText);
            const mergedPath = `${user.id}/${input.projectId}/${stateId}/merge-auto-${crypto.randomUUID().slice(0, 8)}.obj`;
            const up = await objectStore("state-files").upload(mergedPath, bytes, {
              contentType: "text/plain",
              upsert: false,
            });
            if (!up.error) {
              selectedFiles.push({
                id: crypto.randomUUID(),
                state_id: stateId,
                storage_path: mergedPath,
                original_filename: (lf.original_filename || rf.original_filename || "merged.obj") as string,
                source_relative_path: lf.source_relative_path ?? rf.source_relative_path ?? null,
                file_size_bytes: bytes.byteLength,
                sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
                hash_algo: "sha256",
                canonical_hash: null,
                semantic_hash: null,
                cas_object_id: null,
                mime_type: "text/plain",
                artifact_role: "primary",
              });
              continue;
            }
          }
        }
      }
    }
    if (!src) continue;
    selectedFiles.push({
      id: crypto.randomUUID(),
      state_id: stateId,
      storage_path: src.storage_path,
      original_filename: src.original_filename,
      source_relative_path: src.source_relative_path ?? null,
      file_size_bytes: src.file_size_bytes,
      sha256: src.sha256,
      hash_algo: src.hash_algo ?? "sha256",
      canonical_hash: src.canonical_hash ?? null,
      semantic_hash: src.semantic_hash ?? null,
      cas_object_id: src.cas_object_id ?? null,
      mime_type: src.mime_type,
      artifact_role: src.artifact_role,
    });
  }
  if (!selectedFiles.length) throw new Error("No files selected for merge result.");

  const primary = selectedFiles.find((f) => f.artifact_role === "primary") || selectedFiles[0];

  const { error: unsetErr } = await supabase
    .from("states")
    .update({ current: false })
    .eq("project_id", input.projectId)
    .eq("current", true);
  if (unsetErr) throw new Error(unsetErr.message);

  const msg = input.commitMessage.trim() || `Merge ${String(req.left_state_id).slice(0, 8)} + ${String(req.right_state_id).slice(0, 8)}`;
  const { error: insertStateErr } = await supabase.from("states").insert({
    id: stateId,
    project_id: input.projectId,
    created_by: user.id,
    state_type: "commit",
    commit_message: msg,
    parent_state_id: String(req.left_state_id),
    current: true,
    source: "web_manual",
    lane_key: primary?.artifact_role === "primary" ? null : null,
    lineage_type: "derived_from",
    branch_name: input.branchName ?? null,
  });
  if (insertStateErr) throw new Error(insertStateErr.message);

  const { error: filesErr } = await supabase.from("state_files").insert(selectedFiles);
  if (filesErr) throw new Error(filesErr.message);

  const parentRows = [
    { id: crypto.randomUUID(), child_state_id: stateId, parent_state_id: String(req.left_state_id), parent_role: "left" },
    { id: crypto.randomUUID(), child_state_id: stateId, parent_state_id: String(req.right_state_id), parent_role: "right" },
    ...(req.base_state_id ? [{ id: crypto.randomUUID(), child_state_id: stateId, parent_state_id: String(req.base_state_id), parent_role: "base" }] : []),
  ];
  const { error: parentErr } = await supabase.from("state_parents").insert(parentRows);
  if (parentErr && !/state_parents|relation .* does not exist|schema cache|PGRST/i.test(String(parentErr.message || ""))) {
    throw new Error(parentErr.message);
  }

  const { error: updReqErr } = await supabase
    .from("merge_requests")
    .update({
      status: "merged",
      merged_state_id: stateId,
      resolution: choices,
      resolved_by: user.id,
      resolved_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", input.mergeRequestId)
    .eq("project_id", input.projectId);
  if (updReqErr) throw new Error(updReqErr.message);

  const { data: project } = await supabase
    .from("projects")
    .select("state_count")
    .eq("id", input.projectId)
    .maybeSingle();
  const stateCount = Number((project as Record<string, unknown> | null)?.state_count ?? 0) + 1;
  const { error: updProjErr } = await supabase
    .from("projects")
    .update({ state_count: stateCount, last_state_at: nowIso, updated_at: nowIso })
    .eq("id", input.projectId)
    .eq("owner_id", user.id);
  if (updProjErr) throw new Error(updProjErr.message);

  const { error: provErr } = await supabase.from("provenance_events").insert({
    id: crypto.randomUUID(),
    org_id: input.projectId,
    project_id: input.projectId,
    state_id: stateId,
    event_type: "commit",
    actor_user_id: user.id,
    actor_type: "human",
    parent_state_id: String(req.left_state_id),
    child_state_id: stateId,
    source_artifact_sha256: null,
    target_artifact_sha256: primary?.sha256 || null,
    lane_key: null,
    ooo_version: null,
    tool_name: "ooo-merge-execute",
    tool_version: "v1",
    client_surface: "web_manual",
    metadata: {
      merge_request_id: input.mergeRequestId,
      left_state_id: req.left_state_id,
      right_state_id: req.right_state_id,
      base_state_id: req.base_state_id ?? null,
      resolution_choices: choices,
      selected_file_count: selectedFiles.length,
    },
  });
  if (provErr && !/provenance_events|relation .* does not exist|schema cache|PGRST/i.test(String(provErr.message || ""))) {
    throw new Error(provErr.message);
  }

  const merged = await getStateById(stateId);
  return { merged_state_id: stateId, state: merged };
}


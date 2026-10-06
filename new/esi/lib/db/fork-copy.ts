import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { randomUUID } from "crypto";

export type ForkCopyScope = "to_point" | "head";

export type ForkCopyInput = {
  parentProjectId: string;
  childProjectId: string;
  ownerUserId: string;
  copyScope: ForkCopyScope;
  atStateId?: string | null;
  atEventId?: string | null;
  /**
   * OOO Core vault id for the child (Rhino Open Exact / Explore fork).
   * Prefer a Core-style `proj_…` id. Never store an Esi UUID as vault_id.
   */
  childVaultId?: string | null;
};

export type ForkCopyResult = {
  states_copied: number;
  events_copied: number;
  moments_copied: number;
  tip_state_id: string | null;
  tip_event_id: string | null;
  child_vault_id: string | null;
};

type StateRow = {
  id: string;
  project_id: string;
  created_by: string;
  created_at: string;
  state_type: string;
  commit_message: string | null;
  branch_name?: string | null;
  parent_state_id: string | null;
  current: boolean;
  source: string;
  lane_key: string | null;
  lineage_type: string | null;
  ooo_version?: string | null;
};

type StateFileRow = {
  state_id: string;
  storage_path: string;
  original_filename: string;
  source_relative_path?: string | null;
  hash_algo?: string | null;
  canonical_hash?: string | null;
  semantic_hash?: string | null;
  cas_object_id?: string | null;
  file_size_bytes: number;
  sha256: string;
  mime_type: string;
  artifact_role: string;
  created_at: string;
};

type EventRow = {
  id: string;
  project_id: string;
  state_id: string | null;
  parent_event_id: string | null;
  client_event_id?: string | null;
  event_kind: string;
  event_name: string;
  lane_key: string | null;
  branch_name: string | null;
  source_tool: string | null;
  source_tool_version: string | null;
  adapter_version: string | null;
  actor_user_id: string | null;
  actor_type: string;
  intent: string | null;
  change_unit_label?: string | null;
  host_model_id?: string | null;
  payload: Record<string, unknown>;
  happened_at: string;
  created_at: string;
};

type MomentRow = {
  record_id: string;
  timeline_id: string;
  label: string | null;
  actor: string | null;
  command: string | null;
  branch_label: string | null;
  recorded_at: string;
  host_tool?: string | null;
  sheet_key?: string | null;
};

function isMissingRelation(message: string): boolean {
  return /relation|does not exist|schema cache|PGRST/i.test(message);
}

/** Resolve which states/events fall within the fork cutoff. Exported for unit tests. */
export function resolveForkCutoff(input: {
  copyScope: ForkCopyScope;
  atStateId?: string | null;
  atEventId?: string | null;
  states: Array<{ id: string; created_at: string }>;
  events: Array<{ id: string; happened_at: string; client_event_id?: string | null }>;
}): { cutoffIso: string | null; includeAll: boolean } {
  if (input.copyScope === "head" && !input.atStateId && !input.atEventId) {
    return { cutoffIso: null, includeAll: true };
  }

  let cutoffIso: string | null = null;

  if (input.atStateId) {
    const state = input.states.find((s) => s.id === input.atStateId);
    if (state) cutoffIso = state.created_at;
  }

  if (input.atEventId) {
    const event = input.events.find(
      (e) => e.id === input.atEventId || e.client_event_id === input.atEventId,
    );
    if (event) {
      if (!cutoffIso || event.happened_at > cutoffIso) cutoffIso = event.happened_at;
    }
  }

  if (!cutoffIso && (input.atStateId || input.atEventId)) {
    // Point not found — fall back to full history rather than empty fork.
    return { cutoffIso: null, includeAll: true };
  }

  if (!cutoffIso) {
    return { cutoffIso: null, includeAll: true };
  }

  return { cutoffIso, includeAll: false };
}

export function filterRowsByCutoff<T extends { created_at?: string; happened_at?: string }>(
  rows: T[],
  cutoffIso: string | null,
  includeAll: boolean,
  timeKey: "created_at" | "happened_at",
): T[] {
  if (includeAll || !cutoffIso) return rows;
  return rows.filter((row) => {
    const t = timeKey === "created_at" ? row.created_at : row.happened_at;
    return typeof t === "string" && t <= cutoffIso;
  });
}

/**
 * Copy parent vault memory (states, files via CAS reuse, ooo_events, ooo_moments)
 * into an already-created child project. Uses service role to bypass RLS mid-copy.
 */
export async function copyProjectMemoryForFork(
  input: ForkCopyInput,
): Promise<ForkCopyResult> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY required to copy vault history");
  }

  const empty: ForkCopyResult = {
    states_copied: 0,
    events_copied: 0,
    moments_copied: 0,
    tip_state_id: null,
    tip_event_id: null,
    child_vault_id: null,
  };

  const { data: stateData, error: stateErr } = await admin
    .from("states")
    .select(
      "id, project_id, created_by, created_at, state_type, commit_message, branch_name, parent_state_id, current, source, lane_key, lineage_type, ooo_version",
    )
    .eq("project_id", input.parentProjectId)
    .order("created_at", { ascending: true });

  if (stateErr) {
    if (isMissingRelation(stateErr.message)) return empty;
    throw new Error(stateErr.message);
  }

  let allStates = (stateData ?? []) as StateRow[];

  const { data: eventData, error: eventErr } = await admin
    .from("ooo_events")
    .select(
      "id, project_id, state_id, parent_event_id, client_event_id, event_kind, event_name, lane_key, branch_name, source_tool, source_tool_version, adapter_version, actor_user_id, actor_type, intent, change_unit_label, host_model_id, payload, happened_at, created_at",
    )
    .eq("project_id", input.parentProjectId)
    .order("happened_at", { ascending: true });

  let allEvents: EventRow[] = [];
  if (eventErr) {
    if (!isMissingRelation(eventErr.message) && !/column|schema cache/i.test(eventErr.message)) {
      throw new Error(eventErr.message);
    }
    // Legacy schema without client_event_id / change_unit_label
    const legacy = await admin
      .from("ooo_events")
      .select(
        "id, project_id, state_id, parent_event_id, event_kind, event_name, lane_key, branch_name, source_tool, source_tool_version, adapter_version, actor_user_id, actor_type, intent, payload, happened_at, created_at",
      )
      .eq("project_id", input.parentProjectId)
      .order("happened_at", { ascending: true });
    if (legacy.error && !isMissingRelation(legacy.error.message)) {
      throw new Error(legacy.error.message);
    }
    allEvents = (legacy.data ?? []) as EventRow[];
  } else {
    allEvents = (eventData ?? []) as EventRow[];
  }

  const { cutoffIso, includeAll } = resolveForkCutoff({
    copyScope: input.copyScope,
    atStateId: input.atStateId,
    atEventId: input.atEventId,
    states: allStates,
    events: allEvents,
  });

  const states = filterRowsByCutoff(allStates, cutoffIso, includeAll, "created_at");
  const events = filterRowsByCutoff(allEvents, cutoffIso, includeAll, "happened_at");

  const stateIdMap = new Map<string, string>();
  for (const s of states) {
    stateIdMap.set(s.id, randomUUID());
  }

  let tipStateId: string | null = null;
  let storageBytes = 0;

  if (states.length > 0) {
    const stateInserts = states.map((s, index) => {
      const newId = stateIdMap.get(s.id)!;
      const isTip = index === states.length - 1;
      if (isTip) tipStateId = newId;
      const parentMapped =
        s.parent_state_id && stateIdMap.has(s.parent_state_id)
          ? stateIdMap.get(s.parent_state_id)!
          : null;
      return {
        id: newId,
        project_id: input.childProjectId,
        created_by: input.ownerUserId,
        created_at: s.created_at,
        state_type: s.state_type,
        commit_message: s.commit_message,
        branch_name: s.branch_name ?? null,
        parent_state_id: parentMapped,
        current: isTip,
        source: s.source,
        lane_key: s.lane_key,
        lineage_type: isTip ? "forks_from" : s.lineage_type,
        ooo_version: s.ooo_version ?? null,
      };
    });

    const { error: insertStatesErr } = await admin.from("states").insert(stateInserts);
    if (insertStatesErr) throw new Error(insertStatesErr.message);

    const parentStateIds = states.map((s) => s.id);
    const { data: filesData, error: filesErr } = await admin
      .from("state_files")
      .select(
        "state_id, storage_path, original_filename, source_relative_path, hash_algo, canonical_hash, semantic_hash, cas_object_id, file_size_bytes, sha256, mime_type, artifact_role, created_at",
      )
      .in("state_id", parentStateIds);

    if (filesErr && !isMissingRelation(filesErr.message)) {
      // Retry without optional hash columns
      const basic = await admin
        .from("state_files")
        .select(
          "state_id, storage_path, original_filename, file_size_bytes, sha256, mime_type, artifact_role, created_at",
        )
        .in("state_id", parentStateIds);
      if (basic.error) throw new Error(basic.error.message);
      const fileRows = (basic.data ?? []) as StateFileRow[];
      const fileInserts = fileRows
        .map((f) => {
          const newStateId = stateIdMap.get(f.state_id);
          if (!newStateId) return null;
          storageBytes += Number(f.file_size_bytes ?? 0);
          return {
            id: randomUUID(),
            state_id: newStateId,
            storage_path: f.storage_path,
            original_filename: f.original_filename,
            file_size_bytes: f.file_size_bytes,
            sha256: f.sha256,
            mime_type: f.mime_type,
            artifact_role: f.artifact_role,
            created_at: f.created_at,
          };
        })
        .filter((row): row is NonNullable<typeof row> => Boolean(row));
      if (fileInserts.length > 0) {
        const { error: insErr } = await admin.from("state_files").insert(fileInserts);
        if (insErr) throw new Error(insErr.message);
      }
    } else if (!filesErr) {
      const fileRows = (filesData ?? []) as StateFileRow[];
      const fileInserts = fileRows
        .map((f) => {
          const newStateId = stateIdMap.get(f.state_id);
          if (!newStateId) return null;
          storageBytes += Number(f.file_size_bytes ?? 0);
          return {
            id: randomUUID(),
            state_id: newStateId,
            storage_path: f.storage_path,
            original_filename: f.original_filename,
            source_relative_path: f.source_relative_path ?? null,
            hash_algo: f.hash_algo ?? null,
            canonical_hash: f.canonical_hash ?? null,
            semantic_hash: f.semantic_hash ?? null,
            cas_object_id: f.cas_object_id ?? null,
            file_size_bytes: f.file_size_bytes,
            sha256: f.sha256,
            mime_type: f.mime_type,
            artifact_role: f.artifact_role,
            created_at: f.created_at,
          };
        })
        .filter((row): row is NonNullable<typeof row> => Boolean(row));
      if (fileInserts.length > 0) {
        const { error: insErr } = await admin.from("state_files").insert(fileInserts);
        if (insErr) throw new Error(insErr.message);
      }
    }
  }

  const eventIdMap = new Map<string, string>();
  for (const e of events) {
    eventIdMap.set(e.id, randomUUID());
  }

  let tipEventId: string | null = null;
  if (events.length > 0) {
    tipEventId = eventIdMap.get(events[events.length - 1]!.id) ?? null;
    const eventInserts = events.map((e) => {
      const newId = eventIdMap.get(e.id)!;
      const parentMapped =
        e.parent_event_id && eventIdMap.has(e.parent_event_id)
          ? eventIdMap.get(e.parent_event_id)!
          : null;
      const stateMapped =
        e.state_id && stateIdMap.has(e.state_id) ? stateIdMap.get(e.state_id)! : null;
      const row: Record<string, unknown> = {
        id: newId,
        project_id: input.childProjectId,
        state_id: stateMapped,
        parent_event_id: parentMapped,
        event_kind: e.event_kind,
        event_name: e.event_name,
        lane_key: e.lane_key,
        branch_name: e.branch_name,
        source_tool: e.source_tool,
        source_tool_version: e.source_tool_version,
        adapter_version: e.adapter_version,
        actor_user_id: input.ownerUserId,
        actor_type: e.actor_type,
        intent: e.intent,
        payload: e.payload ?? {},
        happened_at: e.happened_at,
        created_at: e.created_at,
      };
      if (e.client_event_id != null) row.client_event_id = e.client_event_id;
      if (e.change_unit_label != null) row.change_unit_label = e.change_unit_label;
      if (e.host_model_id != null) row.host_model_id = e.host_model_id;
      else if (
        e.payload &&
        typeof e.payload === "object" &&
        typeof (e.payload as Record<string, unknown>).host_model_id === "string"
      ) {
        row.host_model_id = String((e.payload as Record<string, unknown>).host_model_id).trim() || null;
      }
      return row;
    });

    const { error: insertEventsErr } = await admin.from("ooo_events").insert(eventInserts);
    if (insertEventsErr) throw new Error(insertEventsErr.message);
  }

  // Vault link + moments: prefer host Core vault id when provided (Open Exact).
  let momentsCopied = 0;
  let childVaultId: string | null = null;
  const { data: parentLink } = await admin
    .from("ooo_vault_links")
    .select("vault_id")
    .eq("esi_project_id", input.parentProjectId)
    .maybeSingle();

  const parentVaultId =
    parentLink && typeof (parentLink as { vault_id?: string }).vault_id === "string"
      ? String((parentLink as { vault_id: string }).vault_id)
      : null;

  const requestedChildVault = (input.childVaultId || "").trim();
  // Never fall back to Esi project UUID as Core vault_id (breaks OooConnect / fork rebind).
  const { mintOooVaultId, isCoreStyleVaultId } = await import("@/lib/ooo/vault-bind");
  childVaultId = isCoreStyleVaultId(requestedChildVault)
    ? requestedChildVault
    : mintOooVaultId();
  const { error: linkErr } = await admin.from("ooo_vault_links").upsert(
    {
      vault_id: childVaultId,
      esi_project_id: input.childProjectId,
      owner_id: input.ownerUserId,
      fork_parent_vault_id: parentVaultId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "vault_id" },
  );
  if (linkErr && !isMissingRelation(linkErr.message)) {
    // Non-fatal if vault links table missing
    childVaultId = null;
  } else if (!linkErr && parentVaultId) {
    let momentsQuery = admin
      .from("ooo_moments")
      .select("record_id, timeline_id, label, actor, command, branch_label, recorded_at, host_tool, sheet_key")
      .eq("vault_id", parentVaultId)
      .order("recorded_at", { ascending: true });

    if (!includeAll && cutoffIso) {
      momentsQuery = momentsQuery.lte("recorded_at", cutoffIso);
    }

    let momentsResult: { data: MomentRow[] | null; error: { message: string } | null } =
      await momentsQuery;
    if (momentsResult.error && /host_tool|sheet_key|column|schema cache/i.test(momentsResult.error.message)) {
      let legacy = admin
        .from("ooo_moments")
        .select("record_id, timeline_id, label, actor, command, branch_label, recorded_at")
        .eq("vault_id", parentVaultId)
        .order("recorded_at", { ascending: true });
      if (!includeAll && cutoffIso) legacy = legacy.lte("recorded_at", cutoffIso);
      momentsResult = await legacy;
    }

    const { data: momentsData, error: momentsErr } = momentsResult;
    if (!momentsErr && momentsData?.length) {
      const momentRows = momentsData as MomentRow[];
      const momentInserts = momentRows.map((m) => {
        const row: Record<string, unknown> = {
          id: randomUUID(),
          vault_id: childVaultId,
          record_id: m.record_id,
          timeline_id: m.timeline_id || "tl_main",
          label: m.label,
          actor: m.actor,
          command: m.command,
          branch_label: m.branch_label,
          owner_id: input.ownerUserId,
          recorded_at: m.recorded_at,
        };
        if (m.host_tool) row.host_tool = m.host_tool;
        if (m.sheet_key) row.sheet_key = m.sheet_key;
        return row;
      });
      let { error: insMomentsErr } = await admin.from("ooo_moments").insert(momentInserts);
      if (insMomentsErr && /host_tool|sheet_key|column|schema cache/i.test(insMomentsErr.message)) {
        const legacyInserts = momentInserts.map((row) => {
          const { host_tool: _host, sheet_key: _sheet, ...rest } = row;
          return rest;
        });
        ({ error: insMomentsErr } = await admin.from("ooo_moments").insert(legacyInserts));
      }
      if (!insMomentsErr) momentsCopied = momentInserts.length;
    }

    let sealsQuery = admin
      .from("ooo_echo_seals")
      .select(
        "tip_record_id, timeline_id, sheet_id, sheet_path, name, kind, promise, span_from_record_id, span_to_record_id, pin_requested, pin_status, note, actor, sealed_at, dismissed_at",
      )
      .eq("vault_id", parentVaultId);
    if (!includeAll && cutoffIso) sealsQuery = sealsQuery.lte("sealed_at", cutoffIso);
    const { data: sealsData, error: sealsErr } = await sealsQuery;
    if (!sealsErr && sealsData?.length) {
      const sealInserts = (sealsData as Array<Record<string, unknown>>).map((seal) => ({
        id: randomUUID(),
        vault_id: childVaultId,
        tip_record_id: seal.tip_record_id,
        timeline_id: seal.timeline_id || "tl_main",
        sheet_id: seal.sheet_id ?? null,
        sheet_path: seal.sheet_path ?? null,
        name: seal.name,
        kind: seal.kind,
        promise: seal.promise,
        span_from_record_id: seal.span_from_record_id ?? null,
        span_to_record_id: seal.span_to_record_id || seal.tip_record_id,
        pin_requested: seal.pin_requested ?? true,
        pin_status: seal.pin_status ?? "esi_only",
        note: seal.note ?? null,
        actor: seal.actor ?? null,
        owner_id: input.ownerUserId,
        sealed_at: seal.sealed_at,
        dismissed_at: seal.dismissed_at ?? null,
      }));
      await admin.from("ooo_echo_seals").insert(sealInserts);
    }
  }

  const tipCreatedAt =
    states.length > 0 ? states[states.length - 1]!.created_at : null;

  await admin
    .from("projects")
    .update({
      state_count: states.length,
      last_state_at: tipCreatedAt,
      storage_bytes: storageBytes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.childProjectId);

  if (tipStateId) {
    const { syncTipCadPointerFromStateFile } = await import("@/lib/ooo/tip-cad-pointer");
    await syncTipCadPointerFromStateFile({
      projectId: input.childProjectId,
      stateId: tipStateId,
    }).catch(() => {});
  }

  return {
    states_copied: states.length,
    events_copied: events.length,
    moments_copied: momentsCopied,
    tip_state_id: tipStateId,
    tip_event_id: tipEventId,
    child_vault_id: childVaultId,
  };
}

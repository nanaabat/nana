import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isBillableEchoMoment } from "@/lib/billing/mnem-burn-map";
import { recordEchoMomentBurns } from "@/lib/db/mnem-burns";
import { getStateByIdWithResolvedFiles } from "@/lib/db/states";
import {
  listStoredStudioViewportClientEventIds,
  listStoredViewportClientEventIds,
  previewUrlForViewportPayload,
  modelPresentationFromPayload,
  viewportClientEventIdMatchesStorage,
  viewportPreviewApiUrl,
  viewportStudioPreviewApiUrl,
} from "@/lib/db/ooo-viewport-capture";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { OooHistoryIngestRow } from "@/lib/ooo/chronicle-identity";
import { OOO_CONNECT_COPY } from "@/lib/ooo/chronicle-identity";
import { resolveEchoSourceTool } from "@/lib/ooo/cad-host";
import { chronicleBackupUpdates } from "@/lib/ooo/chronicle-backup";
import { scopeTagsFromPayload } from "@/lib/ooo/scope-payload";
import { inlinePreviewFromStateFiles } from "@/lib/chronicle/chronicle-frame-previews";
import { designFileKind } from "@/lib/utils/file-kind";
import { getStateTitle } from "@/lib/utils/state-display";
import type { StateWithFile } from "@/types/state";

const STATE_SELECT = `id, project_id, created_at, state_type, commit_message, state_files(id, storage_path, original_filename, mime_type, artifact_role)`;

function isMissingTable(message: string): boolean {
  return /relation|does not exist|schema cache|PGRST/i.test(message);
}

function isOooSchemaMismatch(message: string): boolean {
  return /column|schema cache|does not exist|unexpected input/i.test(message);
}

const OOO_EVENT_SELECT_FULL =
  "id, state_id, client_event_id, event_kind, event_name, change_unit_label, intent, actor_type, payload, happened_at, branch_name, source_tool, host_model_id";

const OOO_EVENT_SELECT_LEGACY =
  "id, state_id, event_kind, event_name, change_unit_label, intent, actor_type, payload, happened_at";

function hostModelIdFromRow(row: Record<string, unknown>): string | undefined {
  if (typeof row.host_model_id === "string" && row.host_model_id.trim()) {
    return row.host_model_id.trim();
  }
  const payload =
    row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : {};
  if (typeof payload.host_model_id === "string" && payload.host_model_id.trim()) {
    return payload.host_model_id.trim();
  }
  return undefined;
}

function stringListFromUnknown(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.trim()) out.push(item.trim());
    else if (item && typeof item === "object" && "class" in item) {
      const cls = (item as { class?: unknown }).class;
      if (typeof cls === "string" && cls.trim()) out.push(cls.trim());
    }
  }
  return out;
}

function channelsFromUnknown(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());
}

/** Pull ORWD CAD fields from ooo_events row + payload. */
export function orwdFieldsFromEventRow(row: Record<string, unknown>): {
  tool?: string;
  changeClasses?: string[];
  channels?: string[];
  descriptorFingerprint?: string | null;
  scopeTags?: string[];
  laneKey?: string;
  intent?: string | null;
  hostModelId?: string;
} {
  const payload =
    row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : {};
  const sourceTool = resolveEchoSourceTool({
    sourceTool: typeof row.source_tool === "string" ? row.source_tool : null,
    payload,
  });

  let changeClasses = stringListFromUnknown(payload.change_classes);
  let channels = channelsFromUnknown(payload.channels);

  const summary = payload.change_summary;
  if (summary && typeof summary === "object") {
    const s = summary as Record<string, unknown>;
    if (changeClasses.length === 0) changeClasses = stringListFromUnknown(s.classes ?? s);
    if (channels.length === 0) channels = channelsFromUnknown(s.channels);
    if (Array.isArray(summary) && changeClasses.length === 0) {
      changeClasses = stringListFromUnknown(summary);
      for (const item of summary) {
        if (item && typeof item === "object" && "channels_changed" in item) {
          channels.push(...channelsFromUnknown((item as { channels_changed?: unknown }).channels_changed));
        }
      }
      channels = [...new Set(channels)];
    }
  }

  const fingerprint =
    typeof payload.descriptor_fingerprint === "string"
      ? payload.descriptor_fingerprint
      : typeof payload.topology_fingerprint === "string"
        ? payload.topology_fingerprint
        : null;

  const scopeTags = scopeTagsFromPayload(payload);
  const laneKey =
    row.lane_key != null && String(row.lane_key).trim()
      ? String(row.lane_key).trim()
      : undefined;
  const intent =
    row.intent != null && String(row.intent).trim() ? String(row.intent).trim() : null;

  return {
    tool: sourceTool !== "unknown" ? sourceTool : undefined,
    changeClasses: changeClasses.length ? changeClasses : undefined,
    channels: channels.length ? channels : undefined,
    descriptorFingerprint: fingerprint,
    scopeTags: scopeTags.length ? scopeTags : undefined,
    laneKey,
    intent,
    hostModelId: hostModelIdFromRow(row),
  };
}

function normalizeState(row: Record<string, unknown>): StateWithFile {
  const files = Array.isArray(row.state_files)
    ? (row.state_files as Record<string, unknown>[]).map((f) => ({
        id: String(f.id),
        state_id: String(row.id),
        storage_path: String(f.storage_path ?? ""),
        resolved_storage_path: null,
        original_filename: String(f.original_filename ?? ""),
        source_relative_path: null,
        hash_algo: null,
        canonical_hash: null,
        semantic_hash: null,
        cas_object_id: null,
        file_size_bytes: 0,
        sha256: "",
        mime_type: String(f.mime_type ?? ""),
        artifact_role: f.artifact_role as "primary" | "preview" | "other",
        created_at: "",
        signed_url: null,
      }))
    : [];

  return {
    id: String(row.id),
    project_id: String(row.project_id),
    created_by: "",
    created_at: String(row.created_at),
    state_type: "commit",
    commit_message: row.commit_message != null ? String(row.commit_message) : null,
    branch_name: null,
    parent_state_id: null,
    current: false,
    source: "web_manual",
    lane_key: null,
    lineage_type: null,
    ooo_version: null,
    files,
  };
}

function actorLabel(actorType: string, payload: Record<string, unknown>): string {
  const fromPayload = payload.actor_label ?? payload.actor;
  if (typeof fromPayload === "string" && fromPayload.trim()) return fromPayload.trim();
  if (actorType === "system") return "system";
  if (actorType === "agent") return "agent";
  return "Owner";
}

function displayLabel(row: Record<string, unknown>): string {
  const changeUnit = row.change_unit_label != null ? String(row.change_unit_label).trim() : "";
  if (changeUnit) return changeUnit;
  const intent = row.intent != null ? String(row.intent).trim() : "";
  if (intent) return intent;
  return String(row.event_name || "Event");
}

async function previewForStateId(stateId: string): Promise<{
  previewUrl: string | null;
  previewKind: PublicChronicleFrame["previewKind"];
  filename?: string;
  ext?: string;
  fileKind?: string;
}> {
  const state = await getStateByIdWithResolvedFiles(stateId);
  if (!state) return { previewUrl: null, previewKind: "none" };

  const primaryName =
    state.files?.find((f) => f.artifact_role === "primary")?.original_filename ?? undefined;
  const filename = state.original_filename ?? primaryName;
  const { ext, label: fileKind } = designFileKind(filename);

  // Same-origin preview-inline (not signed_url). Resolve CAS paths before picking artifacts.
  const inline = inlinePreviewFromStateFiles(state.id, state.files);
  if (!inline) {
    return { previewUrl: null, previewKind: "none", filename, ext, fileKind };
  }

  return {
    previewUrl: inline.previewUrl,
    previewKind: inline.previewKind,
    filename,
    ext,
    fileKind,
  };
}

const DEFAULT_BRANCH = "main";

function normalizeBranchName(raw: unknown): string {
  const name = raw != null ? String(raw).trim() : "";
  return name || DEFAULT_BRANCH;
}

/** Distinct branch names on this vault — spindle filters by active branch. */
export async function listOooChronicleBranches(projectId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [DEFAULT_BRANCH];

  const { data, error } = await admin
    .from("ooo_events")
    .select("branch_name")
    .eq("project_id", projectId);

  if (error) {
    if (isMissingTable(error.message)) return [DEFAULT_BRANCH];
    return [DEFAULT_BRANCH];
  }

  const names = new Set<string>();
  for (const row of data ?? []) {
    names.add(normalizeBranchName((row as { branch_name?: string | null }).branch_name));
  }
  if (names.size === 0) return [DEFAULT_BRANCH];
  return [...names].sort((a, b) => (a === DEFAULT_BRANCH ? -1 : b === DEFAULT_BRANCH ? 1 : a.localeCompare(b)));
}

/** OOO History timeline — primary source for time machine + public chronicle. */
export async function listOooChronicleTimeline(
  projectId: string,
  limit = 64,
  branchName?: string | null,
): Promise<PublicChronicleFrame[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let query = admin
    .from("ooo_events")
    .select(OOO_EVENT_SELECT_FULL)
    .eq("project_id", projectId);

  const branch = branchName != null ? normalizeBranchName(branchName) : null;
  if (branch) {
    if (branch === DEFAULT_BRANCH) {
      query = query.or(`branch_name.is.null,branch_name.eq.${DEFAULT_BRANCH}`);
    } else {
      query = query.eq("branch_name", branch);
    }
  }

  let { data: events, error } = await query.order("happened_at", { ascending: false }).order("id", { ascending: false }).range(0, Math.min(limit, 500) - 1);

  if (!error && events) {
    for (let offset = events.length; offset > 0 && offset % 500 === 0 && offset < limit; offset += 500) {
      const page = await query.order("happened_at", { ascending: false }).order("id", { ascending: false }).range(offset, Math.min(offset + 500, limit) - 1);
      if (page.error) throw new Error(page.error.message);
      events.push(...(page.data ?? []));
      if ((page.data?.length ?? 0) < 500) break;
    }
  }
  if (error && isOooSchemaMismatch(error.message)) {
    const legacy = await admin
      .from("ooo_events")
      .select(OOO_EVENT_SELECT_LEGACY)
      .eq("project_id", projectId)
      .order("happened_at", { ascending: true })
      .limit(Number.isFinite(limit) ? limit : 10000);
    events = legacy.data as typeof events;
    error = legacy.error;
  }

  if (error) {
    if (isMissingTable(error.message) || isOooSchemaMismatch(error.message)) {
      return listStateCommitFallback(projectId, limit);
    }
    throw new Error(error.message);
  }

  if (!events?.length) {
    const { listMomentsChronicleFrames } = await import("@/lib/db/ooo-chronicle-bridge");
    const moments = await listMomentsChronicleFrames(projectId);
    if (moments.length > 0) return moments.slice(-limit);
    return listStateCommitFallback(projectId, limit);
  }

  let forkParentProjectId: string | null = null;
  const { data: projectRow } = await admin
    .from("projects")
    .select("fork_parent_id")
    .eq("id", projectId)
    .maybeSingle();
  const parentId = (projectRow as { fork_parent_id?: string | null } | null)?.fork_parent_id;
  forkParentProjectId = parentId != null ? String(parentId).trim() || null : null;

  const storedViewportIds = await listStoredViewportClientEventIds(projectId, forkParentProjectId);
  const storedStudioIds = await listStoredStudioViewportClientEventIds(
    projectId,
    forkParentProjectId,
  );

  // Tip-first window already fetched newest N; chronological for the spindle.
  events.sort((a, b) => String(a.happened_at).localeCompare(String(b.happened_at)) || String(a.id).localeCompare(String(b.id)));
  const frames: PublicChronicleFrame[] = [];
  const total = events.length;

  for (let i = 0; i < events.length; i++) {
    const row = events[i] as Record<string, unknown>;
    const payload =
      row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : {};
    const label = displayLabel(row);
    const stateId = row.state_id != null ? String(row.state_id) : null;
    const clientEventId =
      row.client_event_id != null ? String(row.client_event_id) : null;
    const eventName = String(row.event_name || "");
    const eventKind = String(row.event_kind || "action");
    const sealNoteRaw =
      typeof payload.seal_note === "string" && payload.seal_note.trim()
        ? payload.seal_note.trim()
        : null;
    const isSealTip =
      Boolean(sealNoteRaw) ||
      eventKind === "seal" ||
      /^oooseal$/i.test(eventName.replace(/[\s_-]+/g, "")) ||
      /^\[seal\]/i.test(label);

    let previewUrl: string | null = null;
    let previewKind: PublicChronicleFrame["previewKind"] = "none";
    const presented = modelPresentationFromPayload(projectId, payload, clientEventId);
    const modelUrl = presented.modelUrl;
    const modelRefs = presented.modelRefs;
    let filename: string | undefined;
    let ext: string | undefined;
    let fileKind: string | undefined;

    // Seal chapter card = studio cover when present; moments keep witness stills.
    if (clientEventId && viewportClientEventIdMatchesStorage(storedStudioIds, clientEventId)) {
      previewUrl = viewportStudioPreviewApiUrl(projectId, clientEventId);
      previewKind = "image";
    } else if (
      clientEventId &&
      viewportClientEventIdMatchesStorage(storedViewportIds, clientEventId)
    ) {
      previewUrl = viewportPreviewApiUrl(projectId, clientEventId);
      previewKind = "image";
    } else {
      const viewportUrl = await previewUrlForViewportPayload(
        payload,
        projectId,
        clientEventId,
        forkParentProjectId,
      );
      if (viewportUrl) {
        previewUrl = viewportUrl;
        previewKind = "image";
      }
    }

    if (!previewUrl) {
      if (stateId) {
        const preview = await previewForStateId(stateId);
        previewUrl = preview.previewUrl;
        previewKind = preview.previewKind;
        filename = preview.filename;
        ext = preview.ext;
        fileKind = preview.fileKind;
      }
    }

    // A witness still must not hide the sheet name. Illustrator stamps filename
    // on the event even when the frame also has a preview image.
    if (!filename) {
      const fromPayload =
        (typeof payload.filename === "string" && payload.filename.trim()) ||
        (typeof payload.sheet_key === "string" && payload.sheet_key.trim()) ||
        "";
      if (fromPayload) {
        filename = fromPayload;
        const kind = designFileKind(filename);
        ext = kind.ext;
        fileKind = kind.label;
      }
    }

    frames.push({
      stateId: stateId ?? String(row.id),
      label,
      previewUrl,
      previewKind,
      modelUrl,
      modelRefs,
      createdAt: String(row.happened_at),
      index: i + 1,
      filename,
      ext,
      fileKind,
      isLatest: i === total - 1,
      eventKind,
      actorLabel: actorLabel(String(row.actor_type || "human"), payload),
      oooEventId: clientEventId ?? String(row.id),
      branchName: normalizeBranchName(row.branch_name),
      // Only real Seal tips carry sealNote (Seals ⊂ Moments; ordinary moments stay unmarked).
      sealNote: isSealTip ? sealNoteRaw : null,
      isSealTip,
      ...orwdFieldsFromEventRow(row),
    });
  }

  return frames;
}

async function listStateCommitFallback(projectId: string, limit: number): Promise<PublicChronicleFrame[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("states")
    .select(STATE_SELECT)
    .eq("project_id", projectId)
    .eq("state_type", "commit")
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error || !data?.length) return [];

  const frames: PublicChronicleFrame[] = [];

  for (let i = 0; i < data.length; i++) {
    const row = data[i] as Record<string, unknown>;
    const stateId = String(row.id);
    const preview = await previewForStateId(stateId);
    const state = normalizeState(row);
    const primary = state.files?.find((f) => f.artifact_role === "primary");
    const filename = primary?.original_filename ?? undefined;
    const { ext, label: fileKind } = designFileKind(filename);

    frames.push({
      stateId,
      label: getStateTitle(state),
      previewUrl: preview.previewUrl,
      previewKind: preview.previewKind,
      createdAt: state.created_at,
      index: i + 1,
      filename,
      ext,
      fileKind,
      isLatest: i === data.length - 1,
      eventKind: "decision",
      actorLabel: "Owner",
    });
  }

  return frames;
}

export async function getOooConnectSummary(projectId: string) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return { eventCount: 0, lastHappenedAt: null as string | null };
  }

  const { count } = await admin
    .from("ooo_events")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);

  const { data: last } = await admin
    .from("ooo_events")
    .select("happened_at")
    .eq("project_id", projectId)
    .order("happened_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    eventCount: count ?? 0,
    lastHappenedAt: last?.happened_at != null ? String(last.happened_at) : null,
  };
}

/** A repeat sync fills sheet and Seal identity onto the row already stored for this record. */
async function fillExistingChronicleBackup(
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>,
  projectId: string,
  row: OooHistoryIngestRow,
): Promise<void> {
  const { data, error } = await admin
    .from("ooo_events")
    .select("event_kind, event_name, change_unit_label, payload")
    .eq("project_id", projectId)
    .eq("client_event_id", row.client_event_id)
    .maybeSingle();
  if (error || !data) return;

  const payload =
    data.payload && typeof data.payload === "object"
      ? (data.payload as Record<string, unknown>)
      : null;
  const updates = chronicleBackupUpdates(
    {
      event_kind: data.event_kind != null ? String(data.event_kind) : null,
      event_name: data.event_name != null ? String(data.event_name) : null,
      change_unit_label:
        data.change_unit_label != null ? String(data.change_unit_label) : null,
      payload,
    },
    row,
  );
  if (!updates) return;

  await admin
    .from("ooo_events")
    .update(updates)
    .eq("project_id", projectId)
    .eq("client_event_id", row.client_event_id);
}

export async function ingestOooHistoryRows(input: {
  projectId: string;
  userId: string;
  rows: OooHistoryIngestRow[];
}): Promise<{ inserted: number; skipped: number; ids: string[] }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const clientIds = input.rows.map((r) => r.client_event_id).filter(Boolean);
  const existing = new Set<string>();

  if (clientIds.length) {
    const { data: found } = await admin
      .from("ooo_events")
      .select("client_event_id")
      .eq("project_id", input.projectId)
      .in("client_event_id", clientIds);
    for (const row of found ?? []) {
      if (row.client_event_id) existing.add(String(row.client_event_id));
    }
  }

  const parentClientToId = new Map<string, string>();
  if (input.rows.some((r) => r.parent_client_event_id)) {
    const parentClients = input.rows
      .map((r) => r.parent_client_event_id)
      .filter((id): id is string => Boolean(id));
    if (parentClients.length) {
      const { data: parents } = await admin
        .from("ooo_events")
        .select("id, client_event_id")
        .eq("project_id", input.projectId)
        .in("client_event_id", parentClients);
      for (const p of parents ?? []) {
        if (p.client_event_id) parentClientToId.set(String(p.client_event_id), String(p.id));
      }
    }
  }

  let inserted = 0;
  let skipped = 0;
  const ids: string[] = [];
  const momentBurns: { recordId: string; happenedAt: string }[] = [];

  for (const row of input.rows) {
    if (existing.has(row.client_event_id)) {
      skipped += 1;
      await fillExistingChronicleBackup(admin, input.projectId, row);
      continue;
    }

    const id = crypto.randomUUID();
    const parentEventId = row.parent_client_event_id
      ? parentClientToId.get(row.parent_client_event_id) ?? null
      : null;

    const payloadMerged = {
      ...(row.payload ?? {}),
      actor_label: row.payload?.actor_label ?? "Owner",
    };
    const hostFromPayload =
      typeof (payloadMerged as Record<string, unknown>).host_model_id === "string"
        ? String((payloadMerged as Record<string, unknown>).host_model_id).trim() || null
        : null;

    const insertRow: Record<string, unknown> = {
      id,
      project_id: input.projectId,
      state_id: row.state_id ?? null,
      parent_event_id: parentEventId,
      client_event_id: row.client_event_id,
      event_kind: row.event_kind ?? "action",
      event_name: row.event_name,
      change_unit_label: row.change_unit_label?.trim().slice(0, 500) ?? null,
      lane_key: row.lane_key ?? null,
      branch_name: row.branch_name ?? null,
      source_tool: resolveEchoSourceTool({
        sourceTool: row.source_tool,
        payload: row.payload ?? null,
      }),
      source_tool_version: row.source_tool_version ?? null,
      adapter_version: row.adapter_version ?? null,
      actor_user_id: input.userId,
      actor_type: row.actor_type ?? "human",
      intent: row.intent?.trim().slice(0, 500) ?? null,
      host_model_id: hostFromPayload,
      payload: payloadMerged,
      happened_at: row.happened_at ?? new Date().toISOString(),
    };

    let { error } = await admin.from("ooo_events").insert(insertRow);

    if (error && /host_model_id|schema cache|column/i.test(error.message)) {
      const { host_model_id: _drop, ...legacy } = insertRow;
      ({ error } = await admin.from("ooo_events").insert(legacy));
    }

    if (error) {
      if (/duplicate|unique/i.test(error.message)) {
        skipped += 1;
        existing.add(row.client_event_id);
        continue;
      }
      throw new Error(error.message);
    }

    inserted += 1;
    ids.push(id);
    existing.add(row.client_event_id);
    parentClientToId.set(row.client_event_id, id);
    if (
      isBillableEchoMoment({
        clientEventId: row.client_event_id,
        eventKind: row.event_kind ?? "action",
      })
    ) {
      momentBurns.push({
        recordId: row.client_event_id,
        happenedAt: row.happened_at ?? new Date().toISOString(),
      });
    }
  }

  if (momentBurns.length > 0) {
    await recordEchoMomentBurns({
      userId: input.userId,
      projectId: input.projectId,
      moments: momentBurns,
    }).catch((error) => {
      console.error("[mnem-burns] chronicle sync", error);
    });
  }

  if (inserted > 0) {
    await admin
      .from("projects")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", input.projectId);
  }

  return { inserted, skipped, ids };
}

export async function ensureProjectGenesisEvent(projectId: string, userId: string, title: string) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const { count } = await admin
    .from("ooo_events")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);

  if ((count ?? 0) > 0) return;

  await admin.from("ooo_events").insert({
    project_id: projectId,
    client_event_id: `genesis-${projectId}`,
    event_kind: "decision",
    event_name: "project_genesis",
    change_unit_label: OOO_CONNECT_COPY.genesis,
    source_tool: "esi",
    actor_user_id: userId,
    actor_type: "human",
    intent: title,
    payload: { actor_label: "rhino-user" },
    happened_at: new Date().toISOString(),
  });
}

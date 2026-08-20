import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { II1_PROCESS_MAX_STEPS, II1_PROCESS_MAX_TYPES } from "@/lib/morpho/post-formats";
import {
  isDefaultIi1Focal,
  normalizeIi1Focal,
  serializeIi1Focal,
} from "@/lib/morpho/media-focal";
import type { MomentMediaKind, ProcessStampDraft, ProcessStampRecord } from "@/types/profile";

function missing(message: string): boolean {
  return /esi_moment_process_stamps|esi_moment_process_options|does not exist|relation/i.test(
    message,
  );
}

/** True when an update failed only because process_updated_at isn't migrated yet. */
function missingProcessUpdatedAtColumn(message: string): boolean {
  return /process_updated_at/i.test(message);
}

function missingFocalColumn(message: string): boolean {
  return /focal|schema cache|PGRST204|Could not find/i.test(message);
}

function focalFromUnknown(raw: unknown): string | undefined {
  if (raw == null || raw === "") return undefined;
  const n = normalizeIi1Focal(raw);
  if (isDefaultIi1Focal(n)) return undefined;
  return serializeIi1Focal(n);
}

function normalizeMediaKind(raw: string | null | undefined): MomentMediaKind | undefined {
  if (!raw) return undefined;
  if (raw === "video") return "video";
  if (raw === "photo" || raw === "image") return "photo";
  return undefined;
}

function dbMediaKind(kind: string | null | undefined): "photo" | "video" | null {
  if (!kind) return null;
  if (kind === "video") return "video";
  return "photo";
}

/** Parse process JSON from create-post FormData (max 20 steps × 3 types). */
export function parseProcessDrafts(raw: unknown): ProcessStampDraft[] {
  if (!Array.isArray(raw)) return [];
  const out: ProcessStampDraft[] = [];
  for (const item of raw.slice(0, II1_PROCESS_MAX_STEPS)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const label = String(row.label ?? "").trim().slice(0, 64);
    if (!label) continue;
    const faceMediaUrl =
      typeof row.faceMediaUrl === "string" && row.faceMediaUrl.trim()
        ? row.faceMediaUrl.trim()
        : typeof row.face_media_url === "string" && row.face_media_url.trim()
          ? row.face_media_url.trim()
          : undefined;
    const faceMediaKind = normalizeMediaKind(
      typeof row.faceMediaKind === "string"
        ? row.faceMediaKind
        : typeof row.face_media_kind === "string"
          ? row.face_media_kind
          : undefined,
    );
    const typeLabelsRaw = Array.isArray(row.typeLabels)
      ? row.typeLabels
      : Array.isArray(row.type_labels)
        ? row.type_labels
        : [];
    const typeLabels = typeLabelsRaw
      .slice(0, II1_PROCESS_MAX_TYPES)
      .map((t) => String(t ?? "").trim().slice(0, 64))
      .filter(Boolean);
    const optionsRaw = Array.isArray(row.options) ? row.options : [];
    const options = optionsRaw.slice(0, II1_PROCESS_MAX_TYPES).flatMap((opt, j) => {
      if (!opt || typeof opt !== "object") return [];
      const o = opt as Record<string, unknown>;
      const mediaUrl =
        typeof o.mediaUrl === "string"
          ? o.mediaUrl.trim()
          : typeof o.media_url === "string"
            ? o.media_url.trim()
            : "";
      if (!mediaUrl) return [];
      const sortRaw =
        typeof o.sortOrder === "number"
          ? o.sortOrder
          : typeof o.sort_order === "number"
            ? o.sort_order
            : j;
      const sortOrder = Math.max(
        0,
        Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(Number(sortRaw) || 0)),
      );
      return [
        {
          label: String(o.label ?? `T${sortOrder + 1}`).trim().slice(0, 64) || `T${sortOrder + 1}`,
          mediaUrl,
          mediaKind: normalizeMediaKind(
            typeof o.mediaKind === "string"
              ? o.mediaKind
              : typeof o.media_kind === "string"
                ? o.media_kind
                : undefined,
          ),
          sortOrder,
          focal: focalFromUnknown(o.focal ?? o.objectPosition ?? o.object_position),
        },
      ];
    });
    const typeIndexRaw =
      typeof row.typeIndex === "number"
        ? row.typeIndex
        : typeof row.type_index === "number"
          ? row.type_index
          : typeof row.typeIndex === "string"
            ? Number(row.typeIndex)
            : typeof row.type_index === "string"
              ? Number(row.type_index)
              : undefined;
    const typeIndex =
      typeIndexRaw != null && Number.isFinite(typeIndexRaw)
        ? Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(typeIndexRaw)))
        : undefined;
    out.push({
      label,
      faceMediaUrl,
      faceMediaKind,
      options,
      typeLabels: typeLabels.length > 0 ? typeLabels : undefined,
      typeIndex,
    });
  }
  return out;
}

function optionsForDraft(
  draft: ProcessStampDraft,
  faceUrl: string,
  faceKind: MomentMediaKind | undefined,
): Array<{
  label: string;
  mediaUrl: string;
  mediaKind?: MomentMediaKind;
  sortOrder: number;
  focal?: string;
}> {
  const typeLabels = (draft.typeLabels ?? [])
    .slice(0, II1_PROCESS_MAX_TYPES)
    .map((t) => t.trim())
    .filter(Boolean);
  if (draft.options.length > 0) {
    return draft.options.slice(0, II1_PROCESS_MAX_TYPES).map((opt, j) => ({
      ...opt,
      sortOrder:
        opt.sortOrder != null
          ? Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(opt.sortOrder)))
          : j,
    }));
  }
  // T1 only at create: do not clone the same face across every typeLabel.
  if (faceUrl) {
    const typeIndex =
      draft.typeIndex != null
        ? Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(draft.typeIndex)))
        : 0;
    const label =
      typeIndex === 0
        ? draft.label || typeLabels[0] || "STEP"
        : typeLabels[typeIndex] || `T${typeIndex + 1}`;
    return [{ label, mediaUrl: faceUrl, mediaKind: faceKind, sortOrder: typeIndex }];
  }
  return [];
}

/** Last filled S index (stamp sort_order) on a T lane; -1 if none. */
export function dbLastFilledStepOnType(
  stamps: ProcessStampRecord[],
  typeIndex: number,
): number {
  const t = Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(typeIndex)));
  let last = -1;
  for (const s of stamps) {
    const step = Number(s.sortOrder) || 0;
    const onType = s.options.some((o) => (Number(o.sortOrder) || 0) === t);
    const faceAsT1 = t === 0 && s.options.length === 0 && Boolean(s.faceMediaUrl);
    if (onType || faceAsT1) last = Math.max(last, step);
  }
  return last;
}

/** Next S index to write on a T lane (append to last of that T). */
export function dbNextStepOnType(stamps: ProcessStampRecord[], typeIndex: number): number {
  return dbLastFilledStepOnType(stamps, typeIndex) + 1;
}

/** True when that T lane already has media on this S column. */
export function dbCellFilled(
  stamps: ProcessStampRecord[],
  stepIndex: number,
  typeIndex: number,
): boolean {
  const step = Math.max(0, Math.floor(stepIndex));
  const t = Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(typeIndex)));
  const stamp = stamps.find((s) => (Number(s.sortOrder) || 0) === step);
  if (!stamp) return false;
  if (stamp.options.some((o) => (Number(o.sortOrder) || 0) === t)) return true;
  return t === 0 && stamp.options.length === 0 && Boolean(stamp.faceMediaUrl);
}

/**
 * Place media in any empty cell TnSm (holes allowed anywhere).
 * Creates missing S columns up to stepIndex when needed (contiguous X).
 * typeIndex may equal current type count to start a new lane at that S.
 */
export async function fillMomentProcessCell(opts: {
  momentId: string;
  ownerUserId: string;
  stepIndex: number;
  typeIndex: number;
  mediaUrl: string;
  mediaKind?: MomentMediaKind;
  label?: string;
}): Promise<ProcessStampRecord[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const current = async () =>
    listProcessStampsForMoments([opts.momentId]).then((map) => map.get(opts.momentId) ?? []);

  const stepIndex = Math.max(0, Math.min(MAX_STAMPS_PER_MOMENT - 1, Math.floor(opts.stepIndex)));
  const typeIndex = Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(opts.typeIndex)));

  const moment = await assertCanAppendProcess({
    admin,
    momentId: opts.momentId,
    actorUserId: opts.ownerUserId,
    typeIndex,
  });

  const mediaUrl = opts.mediaUrl.trim();
  if (!mediaUrl) throw new Error("Media is required to fill a cell.");

  let stamps = await current();
  const coverUrl = moment.media_url || undefined;
  const coverKind = normalizeMediaKind(moment.media_kind ?? undefined);

  if (stamps.length === 0 && coverUrl) {
    const { data: inserted, error: stampErr } = await admin
      .from("esi_moment_process_stamps")
      .insert({
        moment_id: opts.momentId,
        sort_order: 0,
        label: "STEP",
        face_media_url: coverUrl,
        face_media_kind: dbMediaKind(coverKind),
      })
      .select("id")
      .maybeSingle();
    if (stampErr) {
      if (missing(stampErr.message)) return [];
      throw new Error(stampErr.message);
    }
    if (inserted?.id) {
      const { error: optErr } = await admin.from("esi_moment_process_options").insert({
        stamp_id: String(inserted.id),
        sort_order: 0,
        label: "STEP",
        media_url: coverUrl,
        media_kind: dbMediaKind(coverKind),
      });
      if (optErr && !missing(optErr.message)) throw new Error(optErr.message);
    }
    stamps = await current();
  }

  const typeCount = Math.max(1, dbProcessTypeCount(stamps));
  if (typeIndex > typeCount) {
    throw new Error("Add the next lane before skipping ahead.");
  }

  let maxOrder =
    stamps.length > 0 ? Math.max(...stamps.map((s) => Number(s.sortOrder) || 0)) : -1;
  if (stepIndex > maxOrder + 1) {
    throw new Error("Add the next moment before skipping ahead on the timeline.");
  }

  // Create contiguous empty S columns up to the target (holes live on Y inside columns).
  while (maxOrder < stepIndex) {
    const nextOrder = maxOrder + 1;
    const faceUrl = typeIndex === 0 && nextOrder === stepIndex ? mediaUrl : coverUrl ?? mediaUrl;
    const { data: inserted, error: stampErr } = await admin
      .from("esi_moment_process_stamps")
      .insert({
        moment_id: opts.momentId,
        sort_order: nextOrder,
        label: "STEP",
        face_media_url: faceUrl ?? null,
        face_media_kind: dbMediaKind(
          typeIndex === 0 && nextOrder === stepIndex ? opts.mediaKind ?? coverKind : coverKind,
        ),
      })
      .select("id")
      .maybeSingle();
    if (stampErr) {
      if (missing(stampErr.message)) return [];
      throw new Error(stampErr.message);
    }
    if (!inserted?.id) throw new Error("Could not extend the process timeline.");
    maxOrder = nextOrder;
    stamps = await current();
  }

  stamps = await current();
  if (dbCellFilled(stamps, stepIndex, typeIndex)) {
    throw new Error("That cell is already filled.");
  }

  const stamp = stamps.find((s) => (Number(s.sortOrder) || 0) === stepIndex);
  if (!stamp) throw new Error("Could not find that moment column.");

  const label =
    (opts.label || typeLabelAt(stamps, typeIndex, `T${typeIndex + 1}`)).slice(0, 64) ||
    `T${typeIndex + 1}`;

  const { error: optErr } = await admin.from("esi_moment_process_options").insert({
    stamp_id: stamp.id,
    sort_order: typeIndex,
    label,
    media_url: mediaUrl,
    media_kind: dbMediaKind(opts.mediaKind ?? coverKind),
  });
  if (optErr) {
    if (missing(optErr.message)) return [];
    throw new Error(optErr.message);
  }

  const coverUpdate =
    typeIndex === 0
      ? { mediaUrl, mediaKind: dbMediaKind(opts.mediaKind ?? coverKind) }
      : undefined;

  await bumpProcessUpdatedAt({
    admin,
    momentId: opts.momentId,
    cover: coverUpdate,
  });

  return current();
}

export async function replaceMomentProcessStamps(opts: {
  momentId: string;
  ownerUserId: string;
  drafts: ProcessStampDraft[];
  /** Fallback face when a draft has no faceMediaUrl. */
  inheritMediaUrl?: string;
  inheritMediaKind?: MomentMediaKind;
}): Promise<ProcessStampRecord[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: moment, error: momentErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id")
    .eq("id", opts.momentId)
    .maybeSingle();

  if (momentErr) {
    if (missing(momentErr.message)) return [];
    throw new Error(momentErr.message);
  }
  if (!moment || String(moment.user_id) !== opts.ownerUserId) {
    throw new Error("Forbidden");
  }

  // Replace strategy: delete existing stamps (options cascade).
  const { error: delErr } = await admin
    .from("esi_moment_process_stamps")
    .delete()
    .eq("moment_id", opts.momentId);
  if (delErr) {
    if (missing(delErr.message)) return [];
    throw new Error(delErr.message);
  }

  if (opts.drafts.length === 0) return [];

  const stampRows = opts.drafts.map((d, i) => ({
    moment_id: opts.momentId,
    sort_order: i,
    label: d.label.slice(0, 64),
    face_media_url: d.faceMediaUrl ?? opts.inheritMediaUrl ?? null,
    face_media_kind: dbMediaKind(d.faceMediaKind ?? opts.inheritMediaKind),
  }));

  const { data: inserted, error: stampErr } = await admin
    .from("esi_moment_process_stamps")
    .insert(stampRows)
    .select("id, sort_order, label, face_media_url, face_media_kind");

  if (stampErr) {
    if (missing(stampErr.message)) return [];
    throw new Error(stampErr.message);
  }

  const byOrder = new Map(
    (inserted ?? []).map((row) => [Number(row.sort_order), row] as const),
  );

  const optionInserts: Array<{
    stamp_id: string;
    sort_order: number;
    label: string;
    media_url: string;
    media_kind: "photo" | "video" | null;
    focal?: string;
  }> = [];

  for (let i = 0; i < opts.drafts.length; i++) {
    const draft = opts.drafts[i]!;
    const stamp = byOrder.get(i);
    if (!stamp) continue;
    const stampId = String(stamp.id);
    const faceUrl =
      (typeof stamp.face_media_url === "string" && stamp.face_media_url) ||
      opts.inheritMediaUrl ||
      "";
    const faceKind = normalizeMediaKind(
      stamp.face_media_kind != null ? String(stamp.face_media_kind) : opts.inheritMediaKind,
    );

    const optsList = optionsForDraft(draft, faceUrl, faceKind);

    optsList.forEach((opt) => {
      optionInserts.push({
        stamp_id: stampId,
        sort_order: opt.sortOrder,
        label: opt.label.slice(0, 64),
        media_url: opt.mediaUrl,
        media_kind: dbMediaKind(opt.mediaKind),
        ...(opt.focal ? { focal: opt.focal } : {}),
      });
    });
  }

  if (optionInserts.length > 0) {
    const { error: optErr } = await admin.from("esi_moment_process_options").insert(optionInserts);
    if (optErr && missingFocalColumn(optErr.message)) {
      const stripped = optionInserts.map(({ focal: _focal, ...rest }) => rest);
      const retry = await admin.from("esi_moment_process_options").insert(stripped);
      if (retry.error && !missing(retry.error.message)) throw new Error(retry.error.message);
    } else if (optErr && !missing(optErr.message)) {
      throw new Error(optErr.message);
    }
  }

  return listProcessStampsForMoments([opts.momentId]).then(
    (map) => map.get(opts.momentId) ?? [],
  );
}

/** Cap on total stamps per moment (seeded START + appended steps included). */
const MAX_STAMPS_PER_MOMENT = II1_PROCESS_MAX_STEPS;

/** Dense type-track count from DB rows (sort_order is the Y index). */
export function dbProcessTypeCount(stamps: ProcessStampRecord[]): number {
  let max = -1;
  for (const s of stamps) {
    if (s.options.length === 0 && s.faceMediaUrl) {
      max = Math.max(max, 0);
      continue;
    }
    for (const o of s.options) {
      max = Math.max(max, Number(o.sortOrder) || 0);
    }
  }
  return max < 0 ? 0 : max + 1;
}

function typeLabelAt(stamps: ProcessStampRecord[], typeIndex: number, fallback: string): string {
  for (const s of stamps) {
    const hit = s.options.find((o) => (Number(o.sortOrder) || 0) === typeIndex);
    if (hit?.label?.trim()) return hit.label.trim().slice(0, 64);
  }
  return fallback.slice(0, 64) || `T${typeIndex + 1}`;
}

async function assertCanAppendProcess(opts: {
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>;
  momentId: string;
  actorUserId: string;
  typeIndex?: number;
}): Promise<{
  media_url: string | null;
  media_kind: string | null;
  user_id: string;
  collab_mode: string | null;
}> {
  const { data: moment, error: momentErr } = await opts.admin
    .from("esi_profile_moments")
    .select("id, user_id, media_url, media_kind, collab_mode")
    .eq("id", opts.momentId)
    .maybeSingle();

  if (momentErr) {
    if (missing(momentErr.message)) throw new Error("Process storage is not available.");
    throw new Error(momentErr.message);
  }
  if (!moment) throw new Error("Forbidden");
  if (String(moment.user_id) !== opts.actorUserId) {
    const collabMode = String(moment.collab_mode ?? "none");
    if (collabMode === "lane_triptych" && opts.typeIndex != null) {
      const { canUserAppendToLane } = await import("@/lib/db/moment-lane-collab");
      const laneOk = await canUserAppendToLane({
        momentId: opts.momentId,
        userId: opts.actorUserId,
        typeIndex: opts.typeIndex,
      });
      if (!laneOk) throw new Error("Forbidden");
    } else {
      const { canUserAddProcessToMoment } = await import("@/lib/db/moment-collab-invites");
      const allowed = await canUserAddProcessToMoment({
        momentId: opts.momentId,
        userId: opts.actorUserId,
      });
      if (!allowed) throw new Error("Forbidden");
    }
  }
  return {
    media_url: moment.media_url != null ? String(moment.media_url) : null,
    media_kind: moment.media_kind != null ? String(moment.media_kind) : null,
    user_id: String(moment.user_id),
    collab_mode: moment.collab_mode != null ? String(moment.collab_mode) : null,
  };
}

async function bumpProcessUpdatedAt(opts: {
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>;
  momentId: string;
  /** When set, also refresh the moment cover (primary type / X face). */
  cover?: { mediaUrl: string; mediaKind: "photo" | "video" | null };
}): Promise<void> {
  const updatePatch: Record<string, unknown> = { process_updated_at: new Date().toISOString() };
  if (opts.cover?.mediaUrl) {
    updatePatch.media_url = opts.cover.mediaUrl;
    updatePatch.media_kind = opts.cover.mediaKind;
  }
  const { error: updateErr } = await opts.admin
    .from("esi_profile_moments")
    .update(updatePatch)
    .eq("id", opts.momentId);

  if (updateErr && !missing(updateErr.message)) {
    if (missingProcessUpdatedAtColumn(updateErr.message)) {
      if (opts.cover?.mediaUrl) {
        await opts.admin
          .from("esi_profile_moments")
          .update({
            media_url: opts.cover.mediaUrl,
            media_kind: opts.cover.mediaKind,
          })
          .eq("id", opts.momentId);
      }
    } else {
      throw new Error(updateErr.message);
    }
  }
}

/**
 * Append process on a T lane: always to the last of that T (next Sm).
 * Reuses an existing S column when present; otherwise appends a new stamp.
 * Seeds S1 from cover when the board is empty. Bumps process_updated_at.
 */
export async function appendMomentProcessStamps(opts: {
  momentId: string;
  /** Actor appending the step (owner, accepted collab, or vault collaborator). */
  ownerUserId: string;
  drafts: ProcessStampDraft[];
  /** Y type track to fill (0 = primary). */
  typeIndex?: number;
  /**
   * When set, fill this S column on the type lane if empty (holes OK).
   * When omitted, append to the last of that T (tip).
   */
  stepIndex?: number;
}): Promise<ProcessStampRecord[]> {
  if (opts.drafts.length === 0) {
    return listProcessStampsForMoments([opts.momentId]).then((map) => map.get(opts.momentId) ?? []);
  }
  const typeIndex = Math.max(
    0,
    Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(opts.typeIndex ?? 0)),
  );

  let stamps: ProcessStampRecord[] | undefined;
  for (let i = 0; i < opts.drafts.length; i++) {
    const draft = opts.drafts[i]!;
    const mediaUrl = (draft.faceMediaUrl ?? "").trim();
    if (!mediaUrl) {
      if (i === 0 && opts.stepIndex == null) {
        const existingBefore = await listProcessStampsForMoments([opts.momentId]).then(
          (map) => map.get(opts.momentId) ?? [],
        );
        const nextStep = dbNextStepOnType(existingBefore, typeIndex);
        const admin = createSupabaseServiceRoleClient();
        if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
        const moment = await assertCanAppendProcess({
          admin,
          momentId: opts.momentId,
          actorUserId: opts.ownerUserId,
        });
        const coverUrl = moment.media_url || undefined;
        if (!coverUrl) throw new Error("Could not add process step.");
        stamps = await fillMomentProcessCell({
          momentId: opts.momentId,
          ownerUserId: opts.ownerUserId,
          stepIndex: nextStep,
          typeIndex,
          mediaUrl: coverUrl,
          mediaKind: normalizeMediaKind(moment.media_kind ?? undefined),
          label: draft.label,
        });
        continue;
      }
      throw new Error("Could not add process step.");
    }

    const existing: ProcessStampRecord[] =
      stamps ??
      (await listProcessStampsForMoments([opts.momentId]).then(
        (map) => map.get(opts.momentId) ?? [],
      ));
    const stepIndex =
      i === 0 && opts.stepIndex != null ? opts.stepIndex : dbNextStepOnType(existing, typeIndex);
    stamps = await fillMomentProcessCell({
      momentId: opts.momentId,
      ownerUserId: opts.ownerUserId,
      stepIndex,
      typeIndex,
      mediaUrl,
      mediaKind: draft.faceMediaKind,
      label: draft.label,
    });
  }

  return (
    stamps ??
    (await listProcessStampsForMoments([opts.momentId]).then((map) => map.get(opts.momentId) ?? []))
  );
}

/**
 * Add a new T lane at a chosen S column (default S1).
 * Other moments on that lane stay empty until filled (holes OK anywhere).
 */
export async function appendMomentProcessType(opts: {
  momentId: string;
  ownerUserId: string;
  typeLabel: string;
  mediaUrl: string;
  mediaKind?: MomentMediaKind;
  /** Prefer this stamp; otherwise stepIndex / S1. */
  stampId?: string;
  /** Column to plant the new lane (default 0). Holes elsewhere on the lane are OK. */
  stepIndex?: number;
}): Promise<ProcessStampRecord[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const current = async () =>
    listProcessStampsForMoments([opts.momentId]).then((map) => map.get(opts.momentId) ?? []);

  await assertCanAppendProcess({
    admin,
    momentId: opts.momentId,
    actorUserId: opts.ownerUserId,
  });

  const mediaUrl = opts.mediaUrl.trim();
  if (!mediaUrl) throw new Error("Media is required to add a type.");

  let stamps = await current();
  const typeCount = dbProcessTypeCount(stamps);
  if (typeCount >= II1_PROCESS_MAX_TYPES) {
    throw new Error(`This process already has ${II1_PROCESS_MAX_TYPES} types.`);
  }

  let stepIndex = 0;
  if (opts.stampId) {
    const found = stamps.find((s) => s.id === opts.stampId);
    if (found) stepIndex = Number(found.sortOrder) || 0;
  } else if (opts.stepIndex != null) {
    stepIndex = Math.max(0, Math.floor(opts.stepIndex));
  }

  return fillMomentProcessCell({
    momentId: opts.momentId,
    ownerUserId: opts.ownerUserId,
    stepIndex,
    typeIndex: Math.max(1, typeCount),
    mediaUrl,
    mediaKind: opts.mediaKind,
    label: opts.typeLabel.trim().slice(0, 64) || `T${Math.min(II1_PROCESS_MAX_TYPES, typeCount + 1)}`,
  });
}

export async function listProcessStampsForMoments(
  momentIds: string[],
): Promise<Map<string, ProcessStampRecord[]>> {
  const result = new Map<string, ProcessStampRecord[]>();
  const uuidRe =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const ids = [...new Set(momentIds.filter((id) => Boolean(id) && uuidRe.test(id)))].slice(0, 200);
  if (ids.length === 0) return result;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return result;

  const { data: stamps, error } = await admin
    .from("esi_moment_process_stamps")
    .select("id, moment_id, sort_order, label, face_media_url, face_media_kind")
    .in("moment_id", ids)
    .order("sort_order", { ascending: true });

  if (error) {
    if (missing(error.message)) return result;
    throw new Error(error.message);
  }

  const stampRows = stamps ?? [];
  const stampIds = stampRows.map((s) => String(s.id));
  const optionsByStamp = new Map<
    string,
    Array<{
      id: string;
      label: string;
      mediaUrl: string;
      mediaKind?: MomentMediaKind;
      sortOrder: number;
      focal?: string;
    }>
  >();

  if (stampIds.length > 0) {
    let { data: options, error: optErr } = await admin
      .from("esi_moment_process_options")
      .select("id, stamp_id, sort_order, label, media_url, media_kind, focal")
      .in("stamp_id", stampIds)
      .order("sort_order", { ascending: true });

    if (optErr && missingFocalColumn(optErr.message)) {
      const retry = await admin
        .from("esi_moment_process_options")
        .select("id, stamp_id, sort_order, label, media_url, media_kind")
        .in("stamp_id", stampIds)
        .order("sort_order", { ascending: true });
      options = retry.data as typeof options;
      optErr = retry.error;
    }

    if (optErr && !missing(optErr.message)) throw new Error(optErr.message);

    for (const opt of options ?? []) {
      const sid = String(opt.stamp_id);
      const list = optionsByStamp.get(sid) ?? [];
      list.push({
        id: String(opt.id),
        label: String(opt.label ?? "BTS"),
        mediaUrl: String(opt.media_url),
        mediaKind: normalizeMediaKind(
          opt.media_kind != null ? String(opt.media_kind) : undefined,
        ),
        sortOrder: Number(opt.sort_order),
        focal: focalFromUnknown((opt as { focal?: unknown }).focal),
      });
      optionsByStamp.set(sid, list);
    }
  }

  for (const stamp of stampRows) {
    const momentId = String(stamp.moment_id);
    const stampId = String(stamp.id);
    const list = result.get(momentId) ?? [];
    list.push({
      id: stampId,
      label: String(stamp.label),
      sortOrder: Number(stamp.sort_order),
      faceMediaUrl:
        stamp.face_media_url != null ? String(stamp.face_media_url) : undefined,
      faceMediaKind: normalizeMediaKind(
        stamp.face_media_kind != null ? String(stamp.face_media_kind) : undefined,
      ),
      options: optionsByStamp.get(stampId) ?? [],
    });
    result.set(momentId, list);
  }

  return result;
}

export async function attachProcessStampsToMoments<
  T extends { id: string; processStamps?: ProcessStampRecord[] },
>(moments: T[]): Promise<T[]> {
  if (moments.length === 0) return moments;
  const map = await listProcessStampsForMoments(moments.map((m) => m.id));
  return moments.map((m) => ({
    ...m,
    processStamps: map.get(m.id) ?? [],
  }));
}

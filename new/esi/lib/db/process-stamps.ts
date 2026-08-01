import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { II1_PROCESS_MAX_STEPS, II1_PROCESS_MAX_TYPES } from "@/lib/morpho/post-formats";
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
    const options = optionsRaw.slice(0, II1_PROCESS_MAX_TYPES).flatMap((opt) => {
      if (!opt || typeof opt !== "object") return [];
      const o = opt as Record<string, unknown>;
      const mediaUrl =
        typeof o.mediaUrl === "string"
          ? o.mediaUrl.trim()
          : typeof o.media_url === "string"
            ? o.media_url.trim()
            : "";
      if (!mediaUrl) return [];
      return [
        {
          label: String(o.label ?? "T1").trim().slice(0, 64) || "T1",
          mediaUrl,
          mediaKind: normalizeMediaKind(
            typeof o.mediaKind === "string"
              ? o.mediaKind
              : typeof o.media_kind === "string"
                ? o.media_kind
                : undefined,
          ),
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
): Array<{ label: string; mediaUrl: string; mediaKind?: MomentMediaKind; sortOrder: number }> {
  const typeLabels = (draft.typeLabels ?? [])
    .slice(0, II1_PROCESS_MAX_TYPES)
    .map((t) => t.trim())
    .filter(Boolean);
  if (draft.options.length > 0) {
    return draft.options.slice(0, II1_PROCESS_MAX_TYPES).map((opt, j) => ({
      ...opt,
      sortOrder: j,
    }));
  }
  if (faceUrl && typeLabels.length > 0) {
    return typeLabels.map((typeLabel, j) => ({
      label: typeLabel,
      mediaUrl: faceUrl,
      mediaKind: faceKind,
      sortOrder: j,
    }));
  }
  if (faceUrl) {
    const typeIndex =
      draft.typeIndex != null
        ? Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(draft.typeIndex)))
        : 0;
    const label =
      typeIndex === 0
        ? draft.label
        : typeLabels[typeIndex] || `T${typeIndex + 1}`;
    return [{ label, mediaUrl: faceUrl, mediaKind: faceKind, sortOrder: typeIndex }];
  }
  return [];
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
      });
    });
  }

  if (optionInserts.length > 0) {
    const { error: optErr } = await admin.from("esi_moment_process_options").insert(optionInserts);
    if (optErr && !missing(optErr.message)) throw new Error(optErr.message);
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
}): Promise<{
  media_url: string | null;
  media_kind: string | null;
  user_id: string;
}> {
  const { data: moment, error: momentErr } = await opts.admin
    .from("esi_profile_moments")
    .select("id, user_id, media_url, media_kind")
    .eq("id", opts.momentId)
    .maybeSingle();

  if (momentErr) {
    if (missing(momentErr.message)) throw new Error("Process storage is not available.");
    throw new Error(momentErr.message);
  }
  if (!moment) throw new Error("Forbidden");
  if (String(moment.user_id) !== opts.actorUserId) {
    const { canUserAddProcessToMoment } = await import("@/lib/db/moment-collab-invites");
    const allowed = await canUserAddProcessToMoment({
      momentId: opts.momentId,
      userId: opts.actorUserId,
    });
    if (!allowed) throw new Error("Forbidden");
  }
  return {
    media_url: moment.media_url != null ? String(moment.media_url) : null,
    media_kind: moment.media_kind != null ? String(moment.media_kind) : null,
    user_id: String(moment.user_id),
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
 * Append process stamps to an existing moment (Continue/Start process).
 * When the moment has zero stamps yet, seeds a leading `START` stamp from the
 * moment's current cover media so the append always lands on a real chain.
 * Bumps `process_updated_at` (and the cover media when filling type 0) so Explore
 * resurfaces the post.
 *
 * `typeIndex` selects the Y track to fill on each new X step (default 0).
 */
export async function appendMomentProcessStamps(opts: {
  momentId: string;
  /** Actor appending the step (owner, accepted collab, or vault collaborator). */
  ownerUserId: string;
  drafts: ProcessStampDraft[];
  /** Y type track to fill (0 = primary). */
  typeIndex?: number;
}): Promise<ProcessStampRecord[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const current = async () =>
    listProcessStampsForMoments([opts.momentId]).then((map) => map.get(opts.momentId) ?? []);

  const moment = await assertCanAppendProcess({
    admin,
    momentId: opts.momentId,
    actorUserId: opts.ownerUserId,
  });
  if (opts.drafts.length === 0) return current();

  const existingBefore = await current();
  const typeCount = Math.max(1, dbProcessTypeCount(existingBefore));
  const typeIndex = Math.max(
    0,
    Math.min(II1_PROCESS_MAX_TYPES - 1, Math.floor(opts.typeIndex ?? 0)),
  );
  if (existingBefore.length > 0 && typeIndex >= typeCount) {
    throw new Error("That type track does not exist yet. Add a type first.");
  }

  const { data: lastStamp, error: lastErr } = await admin
    .from("esi_moment_process_stamps")
    .select("sort_order")
    .eq("moment_id", opts.momentId)
    .order("sort_order", { ascending: false })
    .limit(1);

  if (lastErr) {
    if (missing(lastErr.message)) return [];
    throw new Error(lastErr.message);
  }

  const { count: existingCount, error: countErr } = await admin
    .from("esi_moment_process_stamps")
    .select("id", { count: "exact", head: true })
    .eq("moment_id", opts.momentId);

  if (countErr) {
    if (missing(countErr.message)) return [];
    throw new Error(countErr.message);
  }

  let nextOrder = lastStamp && lastStamp.length > 0 ? Number(lastStamp[0]!.sort_order) + 1 : 0;
  const coverUrl = moment.media_url || undefined;
  const coverKind = normalizeMediaKind(moment.media_kind ?? undefined);

  type StampRow = {
    moment_id: string;
    sort_order: number;
    label: string;
    face_media_url: string | null;
    face_media_kind: "photo" | "video" | null;
  };

  const stampRows: StampRow[] = [];

  // Seed a START stamp from the cover when this post has never had a process chain.
  if ((existingCount ?? 0) === 0 && coverUrl) {
    stampRows.push({
      moment_id: opts.momentId,
      sort_order: nextOrder,
      label: "START",
      face_media_url: coverUrl,
      face_media_kind: dbMediaKind(coverKind),
    });
    nextOrder += 1;
  }

  const seededStart = stampRows.length > 0;
  const room = Math.max(0, MAX_STAMPS_PER_MOMENT - (existingCount ?? 0) - stampRows.length);
  const draftsToInsert = opts.drafts.slice(0, room);

  for (const d of draftsToInsert) {
    const mediaUrl = d.faceMediaUrl ?? coverUrl ?? null;
    // Primary track owns the stamp face / feed cover. Other tracks stay sparse on Y.
    const faceUrl = typeIndex === 0 ? mediaUrl : coverUrl ?? mediaUrl;
    stampRows.push({
      moment_id: opts.momentId,
      sort_order: nextOrder,
      label: d.label.slice(0, 64),
      face_media_url: faceUrl,
      face_media_kind: dbMediaKind(
        typeIndex === 0 ? (d.faceMediaKind ?? coverKind) : coverKind ?? d.faceMediaKind,
      ),
    });
    nextOrder += 1;
  }

  if (stampRows.length === 0) {
    if ((existingCount ?? 0) >= MAX_STAMPS_PER_MOMENT) {
      throw new Error("This process is full. Start a new post to continue.");
    }
    throw new Error("Could not add process step.");
  }

  const { data: inserted, error: stampErr } = await admin
    .from("esi_moment_process_stamps")
    .insert(stampRows)
    .select("id, sort_order, label, face_media_url, face_media_kind");

  if (stampErr) {
    if (missing(stampErr.message)) return [];
    throw new Error(stampErr.message);
  }

  const byOrder = new Map((inserted ?? []).map((row) => [Number(row.sort_order), row] as const));

  const optionInserts: Array<{
    stamp_id: string;
    sort_order: number;
    label: string;
    media_url: string;
    media_kind: "photo" | "video" | null;
  }> = [];

  if (seededStart && coverUrl) {
    const startRow = byOrder.get(stampRows[0]!.sort_order);
    if (startRow) {
      optionInserts.push({
        stamp_id: String(startRow.id),
        sort_order: 0,
        label: "START",
        media_url: coverUrl,
        media_kind: dbMediaKind(coverKind),
      });
    }
  }

  const inheritedTypeLabel = typeLabelAt(
    existingBefore,
    typeIndex,
    typeIndex === 0 ? "T1" : `T${typeIndex + 1}`,
  );

  const draftRows = seededStart ? stampRows.slice(1) : stampRows;
  for (let i = 0; i < draftsToInsert.length; i++) {
    const draft = draftsToInsert[i]!;
    const row = draftRows[i];
    if (!row) continue;
    const stamp = byOrder.get(row.sort_order);
    if (!stamp) continue;
    const stampId = String(stamp.id);
    const mediaUrl =
      draft.faceMediaUrl ||
      (typeof stamp.face_media_url === "string" && stamp.face_media_url) ||
      "";
    if (!mediaUrl) continue;
    const mediaKind = normalizeMediaKind(
      draft.faceMediaKind ??
        (stamp.face_media_kind != null ? String(stamp.face_media_kind) : undefined),
    );

    if (typeIndex === 0) {
      const optsList = optionsForDraft(draft, mediaUrl, mediaKind);
      optsList.forEach((opt) => {
        optionInserts.push({
          stamp_id: stampId,
          sort_order: opt.sortOrder,
          label: opt.label.slice(0, 64),
          media_url: opt.mediaUrl,
          media_kind: dbMediaKind(opt.mediaKind),
        });
      });
    } else {
      const label =
        (draft.typeLabels?.[0] || draft.options[0]?.label || inheritedTypeLabel).slice(0, 64) ||
        `T${typeIndex + 1}`;
      optionInserts.push({
        stamp_id: stampId,
        sort_order: typeIndex,
        label,
        media_url: mediaUrl,
        media_kind: dbMediaKind(mediaKind),
      });
    }
  }

  if (optionInserts.length > 0) {
    const { error: optErr } = await admin.from("esi_moment_process_options").insert(optionInserts);
    if (optErr && !missing(optErr.message)) throw new Error(optErr.message);
  }

  const lastDraftRow = draftRows[draftRows.length - 1] ?? stampRows[stampRows.length - 1]!;
  const coverUpdate =
    typeIndex === 0 && lastDraftRow.face_media_url
      ? {
          mediaUrl: lastDraftRow.face_media_url,
          mediaKind: lastDraftRow.face_media_kind,
        }
      : undefined;

  await bumpProcessUpdatedAt({
    admin,
    momentId: opts.momentId,
    cover: coverUpdate,
  });

  return current();
}

/**
 * Append a new Y type track: inserts one option cell on an existing (or seeded)
 * stamp at the next sort_order. Other steps stay sparse until X is added on that type.
 */
export async function appendMomentProcessType(opts: {
  momentId: string;
  ownerUserId: string;
  typeLabel: string;
  mediaUrl: string;
  mediaKind?: MomentMediaKind;
  /** Prefer this stamp; otherwise the latest step. */
  stampId?: string;
}): Promise<ProcessStampRecord[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const current = async () =>
    listProcessStampsForMoments([opts.momentId]).then((map) => map.get(opts.momentId) ?? []);

  const moment = await assertCanAppendProcess({
    admin,
    momentId: opts.momentId,
    actorUserId: opts.ownerUserId,
  });

  const mediaUrl = opts.mediaUrl.trim();
  if (!mediaUrl) throw new Error("Media is required to add a type.");

  let stamps = await current();
  const coverUrl = moment.media_url || undefined;
  const coverKind = normalizeMediaKind(moment.media_kind ?? undefined);

  // Seed START when the post has never had a process chain.
  if (stamps.length === 0) {
    if (!coverUrl) throw new Error("Could not add type without cover media.");
    const { data: inserted, error: stampErr } = await admin
      .from("esi_moment_process_stamps")
      .insert({
        moment_id: opts.momentId,
        sort_order: 0,
        label: "START",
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
        label: "START",
        media_url: coverUrl,
        media_kind: dbMediaKind(coverKind),
      });
      if (optErr && !missing(optErr.message)) throw new Error(optErr.message);
    }
    stamps = await current();
  }

  const typeCount = dbProcessTypeCount(stamps);
  if (typeCount >= II1_PROCESS_MAX_TYPES) {
    throw new Error(`This process already has ${II1_PROCESS_MAX_TYPES} types.`);
  }
  const newTypeIndex = Math.max(1, typeCount);
  const typeLabel =
    opts.typeLabel.trim().slice(0, 64) || `T${Math.min(II1_PROCESS_MAX_TYPES, newTypeIndex + 1)}`;

  let target =
    (opts.stampId ? stamps.find((s) => s.id === opts.stampId) : undefined) ??
    stamps[stamps.length - 1];
  if (!target) throw new Error("Could not add type.");

  // Avoid unique (stamp_id, sort_order) collisions if a sparse hole already exists.
  const occupied = new Set(target.options.map((o) => Number(o.sortOrder) || 0));
  if (occupied.has(newTypeIndex)) {
    const earlier = [...stamps].reverse().find((s) => {
      const taken = new Set(s.options.map((o) => Number(o.sortOrder) || 0));
      return !taken.has(newTypeIndex);
    });
    if (!earlier) throw new Error("Could not place the new type on this process.");
    target = earlier;
  }

  const { error: optErr } = await admin.from("esi_moment_process_options").insert({
    stamp_id: target.id,
    sort_order: newTypeIndex,
    label: typeLabel,
    media_url: mediaUrl,
    media_kind: dbMediaKind(opts.mediaKind),
  });
  if (optErr) {
    if (missing(optErr.message)) return [];
    throw new Error(optErr.message);
  }

  await bumpProcessUpdatedAt({ admin, momentId: opts.momentId });
  return current();
}

export async function listProcessStampsForMoments(
  momentIds: string[],
): Promise<Map<string, ProcessStampRecord[]>> {
  const result = new Map<string, ProcessStampRecord[]>();
  const ids = [...new Set(momentIds.filter(Boolean))].slice(0, 200);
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
    }>
  >();

  if (stampIds.length > 0) {
    const { data: options, error: optErr } = await admin
      .from("esi_moment_process_options")
      .select("id, stamp_id, sort_order, label, media_url, media_kind")
      .in("stamp_id", stampIds)
      .order("sort_order", { ascending: true });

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

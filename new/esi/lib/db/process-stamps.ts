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
    out.push({
      label,
      faceMediaUrl,
      faceMediaKind,
      options,
      typeLabels: typeLabels.length > 0 ? typeLabels : undefined,
    });
  }
  return out;
}

function optionsForDraft(
  draft: ProcessStampDraft,
  faceUrl: string,
  faceKind: MomentMediaKind | undefined,
): Array<{ label: string; mediaUrl: string; mediaKind?: MomentMediaKind }> {
  const typeLabels = (draft.typeLabels ?? [])
    .slice(0, II1_PROCESS_MAX_TYPES)
    .map((t) => t.trim())
    .filter(Boolean);
  if (draft.options.length > 0) return draft.options.slice(0, II1_PROCESS_MAX_TYPES);
  if (faceUrl && typeLabels.length > 0) {
    return typeLabels.map((typeLabel) => ({
      label: typeLabel,
      mediaUrl: faceUrl,
      mediaKind: faceKind,
    }));
  }
  if (faceUrl) return [{ label: draft.label, mediaUrl: faceUrl, mediaKind: faceKind }];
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

    optsList.forEach((opt, j) => {
      optionInserts.push({
        stamp_id: stampId,
        sort_order: j,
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

/**
 * Append process stamps to an existing moment (Continue/Start process).
 * When the moment has zero stamps yet, seeds a leading `START` stamp from the
 * moment's current cover media so the append always lands on a real chain.
 * Bumps `process_updated_at` (and the cover media) so Explore resurfaces the post.
 */
export async function appendMomentProcessStamps(opts: {
  momentId: string;
  /** Actor appending the step (owner, accepted collab, or vault collaborator). */
  ownerUserId: string;
  drafts: ProcessStampDraft[];
}): Promise<ProcessStampRecord[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const current = async () =>
    listProcessStampsForMoments([opts.momentId]).then((map) => map.get(opts.momentId) ?? []);

  const { data: moment, error: momentErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id, media_url, media_kind")
    .eq("id", opts.momentId)
    .maybeSingle();

  if (momentErr) {
    if (missing(momentErr.message)) return [];
    throw new Error(momentErr.message);
  }
  if (!moment) throw new Error("Forbidden");
  if (String(moment.user_id) !== opts.ownerUserId) {
    const { canUserAddProcessToMoment } = await import("@/lib/db/moment-collab-invites");
    const allowed = await canUserAddProcessToMoment({
      momentId: opts.momentId,
      userId: opts.ownerUserId,
    });
    if (!allowed) throw new Error("Forbidden");
  }
  if (opts.drafts.length === 0) return current();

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
  const coverUrl = typeof moment.media_url === "string" && moment.media_url ? moment.media_url : undefined;
  const coverKind = normalizeMediaKind(
    moment.media_kind != null ? String(moment.media_kind) : undefined,
  );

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
    stampRows.push({
      moment_id: opts.momentId,
      sort_order: nextOrder,
      label: d.label.slice(0, 64),
      face_media_url: d.faceMediaUrl ?? coverUrl ?? null,
      face_media_kind: dbMediaKind(d.faceMediaKind ?? coverKind),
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

  const draftRows = seededStart ? stampRows.slice(1) : stampRows;
  for (let i = 0; i < draftsToInsert.length; i++) {
    const draft = draftsToInsert[i]!;
    const row = draftRows[i];
    if (!row) continue;
    const stamp = byOrder.get(row.sort_order);
    if (!stamp) continue;
    const stampId = String(stamp.id);
    const faceUrl = (typeof stamp.face_media_url === "string" && stamp.face_media_url) || "";
    const faceKind = normalizeMediaKind(
      stamp.face_media_kind != null ? String(stamp.face_media_kind) : undefined,
    );

    const optsList = optionsForDraft(draft, faceUrl, faceKind);

    optsList.forEach((opt, j) => {
      optionInserts.push({
        stamp_id: stampId,
        sort_order: j,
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

  const lastRow = stampRows[stampRows.length - 1]!;
  const updatePatch: Record<string, unknown> = { process_updated_at: new Date().toISOString() };
  if (lastRow.face_media_url) {
    updatePatch.media_url = lastRow.face_media_url;
    updatePatch.media_kind = lastRow.face_media_kind;
  }

  const { error: updateErr } = await admin
    .from("esi_profile_moments")
    .update(updatePatch)
    .eq("id", opts.momentId);

  if (updateErr && !missing(updateErr.message)) {
    if (missingProcessUpdatedAtColumn(updateErr.message)) {
      const fallbackPatch: Record<string, unknown> = {};
      if (lastRow.face_media_url) {
        fallbackPatch.media_url = lastRow.face_media_url;
        fallbackPatch.media_kind = lastRow.face_media_kind;
      }
      if (Object.keys(fallbackPatch).length > 0) {
        await admin.from("esi_profile_moments").update(fallbackPatch).eq("id", opts.momentId);
      }
    } else {
      throw new Error(updateErr.message);
    }
  }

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

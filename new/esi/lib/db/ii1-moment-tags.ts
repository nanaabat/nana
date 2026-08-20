import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export const II1_TAG_MAX = 10;

export type MomentTagPerson = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  x?: number;
  y?: number;
  cellKey?: string;
};

export type MomentTagDraft = {
  userId: string;
  x?: number;
  y?: number;
  cellKey?: string;
};

function clampPct(value: unknown): number | undefined {
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(100, Math.max(0, n));
}

function missing(message: string): boolean {
  return /esi_moment_tags|does not exist|relation|schema cache|PGRST204|x_pct|y_pct|cell_key/i.test(
    message,
  );
}

function mapPerson(row: Record<string, unknown>): MomentTagPerson {
  return {
    userId: String(row.user_id ?? row.tagged_user_id ?? ""),
    handle: String(row.handle ?? ""),
    displayName: String(row.display_name ?? row.handle ?? "Member"),
    avatarUrl: row.avatar_url != null ? String(row.avatar_url) : undefined,
  };
}

export function sanitizeTagDrafts(drafts: MomentTagDraft[], ownerUserId: string): MomentTagDraft[] {
  const out: MomentTagDraft[] = [];
  const seen = new Set<string>();
  for (const draft of drafts) {
    const userId = String(draft.userId ?? "").trim();
    if (!userId || userId === ownerUserId || seen.has(userId)) continue;
    seen.add(userId);
    out.push({
      userId,
      x: clampPct(draft.x),
      y: clampPct(draft.y),
      cellKey: String(draft.cellKey ?? "").trim() || undefined,
    });
    if (out.length >= II1_TAG_MAX) break;
  }
  return out;
}

/** Drop blanks, self-tags, and dupes. Cap at II1_TAG_MAX. */
export function sanitizeTaggedUserIds(ids: string[], ownerUserId: string): string[] {
  return sanitizeTagDrafts(
    ids.map((userId) => ({ userId })),
    ownerUserId,
  ).map((d) => d.userId);
}

export async function listTagsForMoments(
  momentIds: string[],
): Promise<Map<string, MomentTagPerson[]>> {
  const map = new Map<string, MomentTagPerson[]>();
  const ids = [...new Set(momentIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return map;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return map;

  let rows: Array<Record<string, unknown>> = [];
  const withPins = await admin
    .from("esi_moment_tags")
    .select("moment_id, tagged_user_id, x_pct, y_pct, cell_key")
    .in("moment_id", ids);
  if (withPins.error) {
    if (missing(withPins.error.message)) {
      const fallback = await admin
        .from("esi_moment_tags")
        .select("moment_id, tagged_user_id")
        .in("moment_id", ids);
      if (fallback.error) {
        if (missing(fallback.error.message)) return map;
        throw new Error(fallback.error.message);
      }
      rows = (fallback.data ?? []) as Array<Record<string, unknown>>;
    } else {
      throw new Error(withPins.error.message);
    }
  } else {
    rows = (withPins.data ?? []) as Array<Record<string, unknown>>;
  }
  const userIds = [...new Set(rows.map((r) => String(r.tagged_user_id)))];
  const people = new Map<string, MomentTagPerson>();
  if (userIds.length > 0) {
    const { data: profiles } = await admin
      .from("esi_profiles")
      .select("user_id, handle, display_name, avatar_url")
      .in("user_id", userIds);
    for (const p of profiles ?? []) {
      const person = mapPerson(p as Record<string, unknown>);
      people.set(person.userId, person);
    }
  }
  for (const row of rows) {
    const momentId = String(row.moment_id);
    const person = people.get(String(row.tagged_user_id));
    if (!person?.handle) continue;
    const list = map.get(momentId) ?? [];
    list.push({
      ...person,
      x: clampPct(row.x_pct),
      y: clampPct(row.y_pct),
      cellKey: row.cell_key != null ? String(row.cell_key) : undefined,
    });
    map.set(momentId, list);
  }
  return map;
}

export async function replaceMomentTags(input: {
  momentId: string;
  ownerUserId: string;
  taggedUserIds?: string[];
  tags?: MomentTagDraft[];
}): Promise<MomentTagPerson[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: moment, error: mErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id")
    .eq("id", input.momentId)
    .maybeSingle();
  if (mErr) throw new Error(mErr.message);
  if (!moment) throw new Error("Moment not found");
  if (String(moment.user_id) !== input.ownerUserId) {
    throw new Error("Only the post owner can tag people");
  }

  const unique = sanitizeTagDrafts(
    input.tags?.length
      ? input.tags
      : (input.taggedUserIds ?? []).map((userId) => ({ userId })),
    input.ownerUserId,
  );

  const { error: delErr } = await admin.from("esi_moment_tags").delete().eq("moment_id", input.momentId);
  if (delErr) {
    if (missing(delErr.message)) return [];
    throw new Error(delErr.message);
  }

  if (unique.length === 0) return [];

  const withPins = unique.map((tag) => ({
    moment_id: input.momentId,
    tagged_user_id: tag.userId,
    tagged_by: input.ownerUserId,
    x_pct: tag.x ?? null,
    y_pct: tag.y ?? null,
    cell_key: tag.cellKey ?? null,
  }));
  let insErr = (await admin.from("esi_moment_tags").insert(withPins)).error;
  if (insErr && missing(insErr.message)) {
    insErr = (
      await admin.from("esi_moment_tags").insert(
        unique.map((tag) => ({
          moment_id: input.momentId,
          tagged_user_id: tag.userId,
          tagged_by: input.ownerUserId,
        })),
      )
    ).error;
  }
  if (insErr) {
    if (missing(insErr.message)) return [];
    throw new Error(insErr.message);
  }

  const listed = await listTagsForMoments([input.momentId]);
  return listed.get(input.momentId) ?? [];
}

export async function listMomentIdsTaggedForUser(userId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !userId) return [];
  const { data, error } = await admin
    .from("esi_moment_tags")
    .select("moment_id")
    .eq("tagged_user_id", userId)
    .order("created_at", { ascending: false })
    .limit(80);
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  return [...new Set((data ?? []).map((row) => String(row.moment_id)))];
}

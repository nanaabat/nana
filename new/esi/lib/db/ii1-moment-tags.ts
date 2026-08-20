import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export const II1_TAG_MAX = 10;

export type MomentTagPerson = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
};

/** Drop blanks, self-tags, and dupes. Cap at II1_TAG_MAX. */
export function sanitizeTaggedUserIds(ids: string[], ownerUserId: string): string[] {
  return [
    ...new Set(ids.map((id) => id.trim()).filter((id) => id && id !== ownerUserId)),
  ].slice(0, II1_TAG_MAX);
}

function missing(message: string): boolean {
  return /esi_moment_tags|does not exist|relation|schema cache|PGRST204/i.test(message);
}

function mapPerson(row: Record<string, unknown>): MomentTagPerson {
  return {
    userId: String(row.user_id ?? row.tagged_user_id ?? ""),
    handle: String(row.handle ?? ""),
    displayName: String(row.display_name ?? row.handle ?? "Member"),
    avatarUrl: row.avatar_url != null ? String(row.avatar_url) : undefined,
  };
}

export async function listTagsForMoments(
  momentIds: string[],
): Promise<Map<string, MomentTagPerson[]>> {
  const map = new Map<string, MomentTagPerson[]>();
  const ids = [...new Set(momentIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return map;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return map;

  const { data, error } = await admin
    .from("esi_moment_tags")
    .select("moment_id, tagged_user_id")
    .in("moment_id", ids);
  if (error) {
    if (missing(error.message)) return map;
    throw new Error(error.message);
  }
  const userIds = [...new Set((data ?? []).map((r) => String(r.tagged_user_id)))];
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
  for (const row of data ?? []) {
    const momentId = String(row.moment_id);
    const person = people.get(String(row.tagged_user_id));
    if (!person?.handle) continue;
    const list = map.get(momentId) ?? [];
    list.push(person);
    map.set(momentId, list);
  }
  return map;
}

export async function replaceMomentTags(input: {
  momentId: string;
  ownerUserId: string;
  taggedUserIds: string[];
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

  const unique = sanitizeTaggedUserIds(input.taggedUserIds, input.ownerUserId);

  const { error: delErr } = await admin.from("esi_moment_tags").delete().eq("moment_id", input.momentId);
  if (delErr) {
    if (missing(delErr.message)) return [];
    throw new Error(delErr.message);
  }

  if (unique.length === 0) return [];

  const { error: insErr } = await admin.from("esi_moment_tags").insert(
    unique.map((tagged_user_id) => ({
      moment_id: input.momentId,
      tagged_user_id,
      tagged_by: input.ownerUserId,
    })),
  );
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

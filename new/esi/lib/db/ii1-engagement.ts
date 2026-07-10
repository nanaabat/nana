import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missing(message: string): boolean {
  return /esi_profile_saves|esi_profile_likes|does not exist|column/i.test(message);
}

export async function listSavedIds(userId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_profile_saves")
    .select("target_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((r) => String(r.target_id));
}

export async function setSaved(userId: string, targetId: string, saved: boolean): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  if (saved) {
    const { error } = await admin.from("esi_profile_saves").upsert(
      { user_id: userId, target_id: targetId },
      { onConflict: "user_id,target_id" },
    );
    if (error && !missing(error.message)) throw new Error(error.message);
    return;
  }
  const { error } = await admin
    .from("esi_profile_saves")
    .delete()
    .eq("user_id", userId)
    .eq("target_id", targetId);
  if (error && !missing(error.message)) throw new Error(error.message);
}

export async function listLikedIds(userId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_profile_likes")
    .select("target_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    if (missing(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((r) => String(r.target_id));
}

export async function setLiked(userId: string, targetId: string, liked: boolean): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  if (liked) {
    const { error } = await admin.from("esi_profile_likes").upsert(
      { user_id: userId, target_id: targetId },
      { onConflict: "user_id,target_id" },
    );
    if (error && !missing(error.message)) throw new Error(error.message);
    return;
  }
  const { error } = await admin
    .from("esi_profile_likes")
    .delete()
    .eq("user_id", userId)
    .eq("target_id", targetId);
  if (error && !missing(error.message)) throw new Error(error.message);
}

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missing(message: string): boolean {
  return /esi_chain_pins|does not exist|relation/i.test(message);
}

export async function listPinnedChainIds(userId: string): Promise<Set<string>> {
  const pins = new Set<string>();
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !userId) return pins;
  const { data, error } = await admin.from("esi_chain_pins").select("thread_id").eq("user_id", userId);
  if (error) return pins;
  for (const row of data ?? []) {
    const id = String((row as { thread_id?: string }).thread_id || "").trim();
    if (id) pins.add(id);
  }
  return pins;
}

export async function setChainPinned(opts: { userId: string; threadId: string; pinned: boolean }): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  if (opts.pinned) {
    const { error } = await admin.from("esi_chain_pins").upsert({
      user_id: opts.userId,
      thread_id: opts.threadId,
    });
    if (error && !missing(error.message)) throw new Error(error.message);
    return;
  }
  const { error } = await admin
    .from("esi_chain_pins")
    .delete()
    .eq("user_id", opts.userId)
    .eq("thread_id", opts.threadId);
  if (error && !missing(error.message)) throw new Error(error.message);
}

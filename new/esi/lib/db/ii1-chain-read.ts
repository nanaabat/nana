import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missingTable(message: string): boolean {
  return /esi_ii1_chain_read_cursors|does not exist|relation|schema cache/i.test(message);
}

/** Map threadId → ISO last_read_at for a user. Empty when table missing. */
export async function listIi1ChainReadCursors(
  userId: string,
): Promise<Record<string, string>> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !userId) return {};
  const { data, error } = await admin
    .from("esi_ii1_chain_read_cursors")
    .select("thread_id, last_read_at")
    .eq("user_id", userId)
    .limit(500);
  if (error) {
    if (missingTable(error.message)) return {};
    throw new Error(error.message);
  }
  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    const id = String((row as { thread_id?: unknown }).thread_id || "").trim();
    const at = String((row as { last_read_at?: unknown }).last_read_at || "").trim();
    if (id && at) out[id] = at;
  }
  return out;
}

export async function markIi1ChainRead(opts: {
  userId: string;
  threadId: string;
  readAt?: string;
}): Promise<string> {
  const admin = createSupabaseServiceRoleClient();
  const threadId = String(opts.threadId || "").trim();
  const readAt = opts.readAt ?? new Date().toISOString();
  if (!admin || !opts.userId || !threadId) return readAt;

  const { error } = await admin.from("esi_ii1_chain_read_cursors").upsert(
    {
      user_id: opts.userId,
      thread_id: threadId.slice(0, 200),
      last_read_at: readAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,thread_id" },
  );
  if (error && !missingTable(error.message)) {
    throw new Error(error.message);
  }
  return readAt;
}

/** Peer (or any member) last-read stamp for Seen ticks. Empty when missing. */
export async function getChainReadAt(
  userId: string,
  threadId: string,
): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  const id = String(threadId || "").trim();
  if (!admin || !userId || !id) return null;
  const { data, error } = await admin
    .from("esi_ii1_chain_read_cursors")
    .select("last_read_at")
    .eq("user_id", userId)
    .eq("thread_id", id.slice(0, 200))
    .maybeSingle();
  if (error) {
    if (missingTable(error.message)) return null;
    throw new Error(error.message);
  }
  const at = String((data as { last_read_at?: unknown } | null)?.last_read_at || "").trim();
  return at || null;
}

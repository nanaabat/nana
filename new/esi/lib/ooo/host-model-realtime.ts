/**
 * Subscribe to account host-model preference changes via Supabase Realtime
 * on public.user_preferences (preferences.ooo_host_model_id).
 */

import { createSupabaseBrowserClient } from "@/lib/db/client";

const PREF_KEY = "ooo_host_model_id";

export type HostModelPrefChange = {
  modelId: string | null;
  updatedAt?: string | null;
};

function modelIdFromPreferences(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const v = (raw as Record<string, unknown>)[PREF_KEY];
  if (typeof v !== "string") return null;
  const id = v.trim();
  return id || null;
}

/**
 * Listen for user_preferences UPDATEs for the signed-in user.
 * Returns an unsubscribe function. No-ops when Supabase URL/key missing.
 */
export function subscribeAccountHostModelPreference(
  userId: string,
  onChange: (change: HostModelPrefChange) => void,
): () => void {
  if (!userId || typeof window === "undefined") return () => {};

  let supabase;
  try {
    supabase = createSupabaseBrowserClient();
  } catch {
    return () => {};
  }

  const channel = supabase
    .channel(`ooo-host-model:${userId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "user_preferences",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        const row = (payload.new ?? payload.old) as
          | { preferences?: unknown; updated_at?: string }
          | null;
        if (!row) return;
        onChange({
          modelId: modelIdFromPreferences(row.preferences),
          updatedAt: row.updated_at ?? null,
        });
      },
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

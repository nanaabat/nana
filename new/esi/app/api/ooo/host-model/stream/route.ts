import { getCurrentUser, getServerAccessToken } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { jsonError } from "@/lib/api/http-error";
import { env } from "@/config/env";
import { OOO_HOST_MODEL_PREF_KEY } from "@/lib/ooo/host-model-pref";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Allow long-lived SSE reconnect loops (Desk). Soft-capped by platform. */
export const maxDuration = 60;

function prefId(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const v = (raw as Record<string, unknown>)[OOO_HOST_MODEL_PREF_KEY];
  if (typeof v !== "string") return null;
  const id = v.trim();
  return id || null;
}

/**
 * SSE stream of account host-model preference changes (user_preferences Realtime).
 * Desk uses fetch streaming (Authorization Bearer) because EventSource cannot set headers.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = await getServerAccessToken();
  if (!url || !key || !token) {
    return jsonError(request, 503, {
      code: "realtime_unavailable",
      message: "Host-model push stream unavailable.",
    });
  }

  const encoder = new TextEncoder();
  let cleaned = false;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
  let supabase: ReturnType<typeof createClient> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };

      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        if (heartbeat) clearInterval(heartbeat);
        heartbeat = null;
        if (channel && supabase) {
          void supabase.removeChannel(channel);
        }
        channel = null;
        supabase = null;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      supabase = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      });

      send("hello", { user_id: user.id, channel: "user_preferences" });

      channel = supabase
        .channel(`ooo-host-model-sse:${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "user_preferences",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const row = (payload.new ?? null) as
              | { preferences?: unknown; updated_at?: string }
              | null;
            send("host_model", {
              model_id: prefId(row?.preferences),
              updated_at: row?.updated_at ?? null,
            });
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            send("ready", { ok: true });
          }
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            send("error", { status });
            cleanup();
          }
        });

      heartbeat = setInterval(() => {
        send("ping", { t: Date.now() });
      }, 15_000);

      request.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      cleaned = true;
      if (heartbeat) clearInterval(heartbeat);
      if (channel && supabase) void supabase.removeChannel(channel);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

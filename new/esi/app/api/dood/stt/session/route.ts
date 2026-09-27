import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { isFeatureEnabled } from "@/lib/features/flags";
import {
  buildHeyDoudSttSessionInfo,
  heyDoudCloudSttAllowed,
} from "@/lib/ooo/hey-dood-stt";

export const runtime = "nodejs";

/**
 * Cloud STT staging hook. Local Whisper on the host remains the default.
 * Returns 501 when the ring and key allow cloud but the proxy is not wired yet.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const ring =
    user
      ? await isFeatureEnabled("doud_cloud_stt", { userId: user.id, email: user.email })
      : { allowed: false };
  const staff = user?.email ? await isEmailAdmin(user.email) : false;
  const key = env.ESI_DOUD_STT_API_KEY.trim();
  const cloudAllowed = heyDoudCloudSttAllowed({
    ringAllowed: ring.allowed || staff,
    devSwitch: env.ESI_DOUD_STT === "1",
    hasApiKey: key.length > 0,
  });

  const info = buildHeyDoudSttSessionInfo({ cloudAllowed, hasApiKey: key.length > 0 });

  if (info.mode === "cloud_not_implemented") {
    return jsonError(request, 501, {
      code: "doud_stt_not_implemented",
      message: info.message,
      ...info,
    });
  }

  return jsonOk(request, info);
}

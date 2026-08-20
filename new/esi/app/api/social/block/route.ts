import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { blockUser, unblockUser } from "@/lib/db/content-moderation";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      handle?: string;
      on?: boolean;
    };
    const handle = String(body.handle ?? "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
    const on = body.on !== false;
    if (!handle) {
      return jsonError(request, 400, { code: "handle_required", message: "Handle required" });
    }

    const admin = createSupabaseServiceRoleClient();
    if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
    const { data: profile, error } = await admin
      .from("esi_profiles")
      .select("user_id")
      .eq("handle", handle)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!profile?.user_id) {
      return jsonError(request, 404, { code: "not_found", message: "User not found" });
    }

    const blockedUserId = String(profile.user_id);
    if (on) {
      await blockUser({ blockerUserId: user.id, blockedUserId });
    } else {
      await unblockUser({ blockerUserId: user.id, blockedUserId });
    }

    return jsonOk(request, { ok: true, blocked: on });
  } catch (e) {
    return jsonError(request, 503, {
      code: "block_failed",
      message: e instanceof Error ? e.message : "Could not update block",
    });
  }
}

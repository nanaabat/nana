import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserE2ePublicKey, upsertUserE2ePublicKey } from "@/lib/db/e2e-keys";

/** Publish the caller's ECDH public key (private key stays in IndexedDB). */
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }
  try {
    await upsertUserE2ePublicKey(user.id, body.publicJwk);
    return jsonOk(request, { ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not save key";
    if (/invalid/i.test(message)) {
      return jsonError(request, 400, { code: "invalid_key", message });
    }
    return jsonError(request, 503, { code: "e2e_key_failed", message });
  }
}

/** Fetch a peer's public key for ECDH (authenticated only). */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const url = new URL(request.url);
  const userId = (url.searchParams.get("userId") ?? "").trim();
  if (!userId) {
    return jsonError(request, 400, { code: "user_required", message: "userId required" });
  }
  try {
    const publicJwk = await getUserE2ePublicKey(userId);
    return jsonOk(request, { userId, publicJwk });
  } catch (e) {
    return jsonError(request, 503, {
      code: "e2e_key_failed",
      message: e instanceof Error ? e.message : "Could not load key",
    });
  }
}

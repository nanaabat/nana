import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

function missing(message: string): boolean {
  return /esi_user_e2e_keys|does not exist|relation/i.test(message);
}

export type StoredE2ePublicJwk = JsonWebKey;

function isValidEcdhP256Jwk(jwk: unknown): jwk is StoredE2ePublicJwk {
  if (!jwk || typeof jwk !== "object") return false;
  const row = jwk as Record<string, unknown>;
  return (
    row.kty === "EC" &&
    row.crv === "P-256" &&
    typeof row.x === "string" &&
    typeof row.y === "string" &&
    row.d == null
  );
}

export async function upsertUserE2ePublicKey(
  userId: string,
  publicJwk: unknown,
): Promise<void> {
  if (!isValidEcdhP256Jwk(publicJwk)) {
    throw new Error("Invalid ECDH P-256 public key");
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  const { error } = await admin.from("esi_user_e2e_keys").upsert({
    user_id: userId,
    public_jwk: publicJwk,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    if (missing(error.message)) throw new Error("E2E keys table not migrated yet");
    throw new Error(error.message);
  }
}

export async function getUserE2ePublicKey(
  userId: string,
): Promise<StoredE2ePublicJwk | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_user_e2e_keys")
    .select("public_jwk")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (missing(error.message)) return null;
    throw new Error(error.message);
  }
  const jwk = data?.public_jwk;
  return isValidEcdhP256Jwk(jwk) ? jwk : null;
}

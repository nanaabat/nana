import { env } from "@/config/env";
import { gotrueAnonKey, gotruePublicUrl, parseGoTrueTokenSession } from "@/lib/auth/gotrue-session-cookies";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { sendResendEmail, isResendConfigured } from "@/lib/email/resend";

export function vaultEmailCodeConfigured(): boolean {
  return Boolean(gotruePublicUrl() && gotrueAnonKey() && env.SUPABASE_SERVICE_ROLE_KEY && isResendConfigured());
}

/** No account existence or credentials are returned to the unauthenticated browser. */
export async function deliverVaultEmailCode(email: string, signup: boolean): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Email sign-in unavailable");
  if (!signup) {
    // generateLink can create users: first require an exact existing account/profile.
    const url = new URL(gotruePublicUrl() + "/auth/v1/admin/users");
    url.searchParams.set("filter", email);
    url.searchParams.set("per_page", "100");
    const response = await fetch(url, {
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY },
      cache: "no-store", signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("Account lookup unavailable");
    const data = await response.json() as { users?: Array<{ id: string; email?: string }> };
    const user = data.users?.find(user => user.email?.toLowerCase() === email);
    if (!user || !await getProfileByUserId(user.id)) return;
  }
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const code = data?.properties?.email_otp;
  if (error || !code || !/^\d{6,10}$/.test(code)) throw new Error("Code generation unavailable");
  // GoTrue owns code expiry and single-use validation. Send only the numeric code,
  // never the generated action link, token hash, or session tokens.
  const sent = await sendResendEmail({
    to: [email], subject: "Your Vault sign-in code",
    text: "Your Vault code is " + code + ". Return to the Vault app you opened from your Home Screen and enter it there. If you did not request this code, ignore this email.",
    html: "<p>Your Vault sign-in code:</p><p style=\"font-size:32px;letter-spacing:6px\">" + code + "</p><p>Return to the Vault app you opened from your Home Screen and enter it there.</p><p>If you did not request this code, ignore this email.</p>",
  });
  if (!sent.ok) throw new Error("Code delivery unavailable");
}

export async function verifyVaultEmailCode(email: string, token: string) {
  const key = gotrueAnonKey();
  const response = await fetch(gotruePublicUrl() + "/auth/v1/verify", {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, token, type: "email" }),
    cache: "no-store", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return null;
  const session = parseGoTrueTokenSession(await response.json());
  if (!session?.user || session.user.email?.toLowerCase() !== email) return null;
  return session;
}

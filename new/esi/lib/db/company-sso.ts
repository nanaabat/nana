import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { emailDomain } from "@/lib/teams/enterprise";
import { normalizeTeamEmail } from "@/lib/teams/customer-team";

export type CompanySsoConfig = {
  id: string;
  emailDomain: string;
  issuer: string;
  clientId: string;
  clientSecret: string | null;
};

export async function findCompanySsoByEmail(email: string): Promise<CompanySsoConfig | null> {
  const domain = emailDomain(email);
  if (!domain) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data } = await admin
    .from("customer_enterprises")
    .select("id, email_domain, sso_issuer, sso_client_id, sso_client_secret")
    .eq("email_domain", domain)
    .limit(1)
    .maybeSingle();
  const row = data as {
    id: string;
    email_domain: string;
    sso_issuer: string | null;
    sso_client_id: string | null;
    sso_client_secret: string | null;
  } | null;
  if (!row?.sso_issuer || !row.sso_client_id) return null;
  return {
    id: row.id,
    emailDomain: row.email_domain,
    issuer: row.sso_issuer.replace(/\/$/, ""),
    clientId: row.sso_client_id,
    clientSecret: row.sso_client_secret,
  };
}

export async function saveSsoAttempt(input: {
  state: string;
  userId: string;
  enterpriseId: string;
  codeVerifier: string;
  nonce: string;
  redirectUri: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Company sign-in is not configured.");
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error } = await admin.from("customer_sso_attempts").insert({
    state: input.state,
    user_id: input.userId,
    enterprise_id: input.enterpriseId,
    code_verifier: input.codeVerifier,
    nonce: input.nonce,
    redirect_uri: input.redirectUri,
    expires_at: expires,
  });
  if (error) throw new Error(error.message);
}

export async function takeSsoAttempt(state: string): Promise<{
  userId: string;
  enterpriseId: string;
  codeVerifier: string;
  nonce: string;
  redirectUri: string;
} | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data } = await admin.from("customer_sso_attempts").select("*").eq("state", state).maybeSingle();
  const row = data as {
    user_id: string;
    enterprise_id: string;
    code_verifier: string;
    nonce: string;
    redirect_uri: string;
    expires_at: string;
  } | null;
  if (!row) return null;
  await admin.from("customer_sso_attempts").delete().eq("state", state);
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  return {
    userId: row.user_id,
    enterpriseId: row.enterprise_id,
    codeVerifier: row.code_verifier,
    nonce: row.nonce,
    redirectUri: row.redirect_uri,
  };
}

export async function loadCompanySsoSecret(enterpriseId: string): Promise<CompanySsoConfig | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data } = await admin
    .from("customer_enterprises")
    .select("id, email_domain, sso_issuer, sso_client_id, sso_client_secret")
    .eq("id", enterpriseId)
    .maybeSingle();
  const row = data as {
    id: string;
    email_domain: string;
    sso_issuer: string | null;
    sso_client_id: string | null;
    sso_client_secret: string | null;
  } | null;
  if (!row?.sso_issuer || !row.sso_client_id) return null;
  return {
    id: row.id,
    emailDomain: row.email_domain,
    issuer: row.sso_issuer.replace(/\/$/, ""),
    clientId: row.sso_client_id,
    clientSecret: row.sso_client_secret,
  };
}

export async function saveCompanySsoSession(input: {
  userId: string;
  enterpriseId: string;
  email: string;
  issuer: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const expires = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
  await admin.from("customer_sso_sessions").insert({
    user_id: input.userId,
    enterprise_id: input.enterpriseId,
    email: normalizeTeamEmail(input.email),
    issuer: input.issuer.replace(/\/$/, ""),
    expires_at: expires,
  });
}

export async function freshCompanySsoIssuers(userId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("customer_sso_sessions")
    .select("issuer")
    .eq("user_id", userId)
    .gt("expires_at", new Date().toISOString());
  if (error || !data) return [];
  return ((data ?? []) as { issuer: string }[]).map((row) => row.issuer).filter(Boolean);
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { loadCompanySsoSecret, saveCompanySsoSession, takeSsoAttempt } from "@/lib/db/company-sso";
import { assertIdTokenClaims, decodeJwtPayload, verifyRs256Signature } from "@/lib/teams/company-sso";

function fail(origin: string, reason: string) {
  return NextResponse.redirect(`${origin}/account/members?sso=${reason}`);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  if (!code || !state) return fail(origin, "rejected");
  const attempt = await takeSsoAttempt(state);
  if (!attempt) return fail(origin, "expired");
  const company = await loadCompanySsoSecret(attempt.enterpriseId);
  if (!company) return fail(origin, "missing");
  const user = await getCurrentUser();
  if (!user?.email || user.id !== attempt.userId) return fail(origin, "account");

  let tokenEndpoint = "";
  let jwksUri = "";
  try {
    const discovery = (await fetch(`${company.issuer}/.well-known/openid-configuration`).then((res) => res.json())) as {
      token_endpoint?: string;
      jwks_uri?: string;
    };
    tokenEndpoint = String(discovery.token_endpoint || "");
    jwksUri = String(discovery.jwks_uri || "");
  } catch {
    return fail(origin, "unreachable");
  }
  if (!tokenEndpoint || !jwksUri) return fail(origin, "unreachable");

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: attempt.redirectUri,
    client_id: company.clientId,
    code_verifier: attempt.codeVerifier,
  });
  if (company.clientSecret) body.set("client_secret", company.clientSecret);
  const tokenRes = await fetch(tokenEndpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const token = (await tokenRes.json().catch(() => ({}))) as { id_token?: string };
  const idToken = String(token.id_token || "");
  const claims = decodeJwtPayload(idToken);
  if (!claims) return fail(origin, "rejected");
  const jwks = (await fetch(jwksUri).then((res) => res.json()).catch(() => null)) as {
    keys?: (JsonWebKey & { kid?: string })[];
  } | null;
  let kid = "";
  try {
    kid = String((JSON.parse(Buffer.from(idToken.split(".")[0], "base64url").toString("utf8")) as { kid?: string }).kid || "");
  } catch {
    return fail(origin, "rejected");
  }
  const jwk = jwks?.keys?.find((key) => key.kid === kid) ?? jwks?.keys?.[0];
  if (!jwk || !verifyRs256Signature(idToken, jwk)) return fail(origin, "rejected");
  const gate = assertIdTokenClaims({
    claims,
    issuer: company.issuer,
    clientId: company.clientId,
    nonce: attempt.nonce,
    email: user.email,
    domain: company.emailDomain,
  });
  if (!gate.ok) return fail(origin, "rejected");
  await saveCompanySsoSession({
    userId: user.id,
    enterpriseId: company.id,
    email: user.email,
    issuer: company.issuer,
  });
  return NextResponse.redirect(`${origin}/account/members?sso=ok`);
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { findCompanySsoByEmail, saveSsoAttempt } from "@/lib/db/company-sso";
import { companyAuthorizeUrl, pkceChallenge, pkceVerifier } from "@/lib/teams/company-sso";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const user = await getCurrentUser();
  if (!user?.email) {
    return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent("/api/account/enterprise/sso/start")}`);
  }
  const company = await findCompanySsoByEmail(user.email);
  if (!company) {
    return NextResponse.redirect(`${origin}/account/members?sso=missing`);
  }
  let authorizationEndpoint = "";
  try {
    const discovery = (await fetch(`${company.issuer}/.well-known/openid-configuration`).then((res) => res.json())) as {
      authorization_endpoint?: string;
    };
    authorizationEndpoint = String(discovery.authorization_endpoint || "");
  } catch {
    authorizationEndpoint = "";
  }
  if (!authorizationEndpoint) {
    return NextResponse.redirect(`${origin}/account/members?sso=unreachable`);
  }
  const verifier = pkceVerifier();
  const state = pkceVerifier();
  const nonce = pkceVerifier();
  const redirectUri = `${origin}/api/account/enterprise/sso/callback`;
  try {
    await saveSsoAttempt({
      state,
      userId: user.id,
      enterpriseId: company.id,
      codeVerifier: verifier,
      nonce,
      redirectUri,
    });
  } catch {
    return NextResponse.redirect(`${origin}/account/members?sso=unavailable`);
  }
  const url = companyAuthorizeUrl({
    authorizationEndpoint,
    clientId: company.clientId,
    redirectUri,
    state,
    nonce,
    codeChallenge: pkceChallenge(verifier),
  });
  return NextResponse.redirect(url);
}

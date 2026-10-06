import {
  createHash,
  createPublicKey,
  randomBytes,
  verify,
  type JsonWebKey as NodeJsonWebKey,
} from "node:crypto";
import { assertCompanyDomain } from "@/lib/teams/enterprise";
import { normalizeTeamEmail } from "@/lib/teams/customer-team";

export type IdTokenClaims = {
  iss?: string;
  aud?: string | string[];
  exp?: number;
  nonce?: string;
  email?: string;
};

export function pkceVerifier(): string {
  return randomBytes(32).toString("base64url");
}

export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function companyAuthorizeUrl(input: {
  authorizationEndpoint: string;
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  codeChallenge: string;
}): string {
  const url = new URL(input.authorizationEndpoint);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("scope", "openid email");
  url.searchParams.set("state", input.state);
  url.searchParams.set("nonce", input.nonce);
  url.searchParams.set("code_challenge", input.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export function decodeJwtPayload(token: string): IdTokenClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as IdTokenClaims;
  } catch {
    return null;
  }
}

export function verifyRs256Signature(token: string, jwk: JsonWebKey): boolean {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const key = createPublicKey({ key: jwk as NodeJsonWebKey, format: "jwk" });
    return verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], "base64url"));
  } catch {
    return false;
  }
}

export function assertIdTokenClaims(input: {
  claims: IdTokenClaims;
  issuer: string;
  clientId: string;
  nonce: string;
  email: string;
  domain: string;
  now?: number;
}): { ok: true } | { ok: false; message: string } {
  const issuer = input.issuer.trim().replace(/\/$/, "").toLowerCase();
  const iss = String(input.claims.iss || "").trim().replace(/\/$/, "").toLowerCase();
  if (!issuer || iss !== issuer) return { ok: false, message: "Company sign-in issuer did not match." };
  const aud = input.claims.aud;
  const audiences = Array.isArray(aud) ? aud : [aud];
  if (!audiences.includes(input.clientId)) {
    return { ok: false, message: "Company sign-in was not issued for this client." };
  }
  if (String(input.claims.nonce || "") !== input.nonce) {
    return { ok: false, message: "Company sign-in nonce did not match." };
  }
  const now = input.now ?? Math.floor(Date.now() / 1000);
  if (!input.claims.exp || input.claims.exp <= now) return { ok: false, message: "Company sign-in expired." };
  const email = normalizeTeamEmail(String(input.claims.email || ""));
  if (!email || email !== normalizeTeamEmail(input.email)) {
    return { ok: false, message: "Company sign-in email did not match this account." };
  }
  return assertCompanyDomain(email, input.domain);
}

import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { assertIdTokenClaims, companyAuthorizeUrl, pkceChallenge, verifyRs256Signature } from "@/lib/teams/company-sso";
import { scimGroupDraft, scimGroupPatch, scimUserAssignment } from "@/lib/teams/directory-groups";

function signedToken(claims: Record<string, unknown>, kid: string) {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const header = Buffer.from(JSON.stringify({ alg: "RS256", kid })).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), privateKey).toString("base64url");
  const jwk = publicKey.export({ format: "jwk" });
  return { token: `${header}.${payload}.${signature}`, jwk };
}

describe("company sign-in and directory", () => {
  it("builds the company login redirect", () => {
    const url = new URL(
      companyAuthorizeUrl({
        authorizationEndpoint: "https://login.fomrfamr.com/authorize",
        clientId: "esi",
        redirectUri: "https://tryesi.com/api/account/enterprise/sso/callback",
        state: "state",
        nonce: "nonce",
        codeChallenge: pkceChallenge("verifier"),
      }),
    );
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBe("openid email");
  });

  it("accepts a signed company token and rejects a mismatch", () => {
    const claims = {
      iss: "https://login.fomrfamr.com",
      aud: "esi",
      exp: 4_000_000_000,
      nonce: "nonce",
      email: "ada@fomrfamr.com",
    };
    const { token, jwk } = signedToken(claims, "kid");
    expect(verifyRs256Signature(token, jwk)).toBe(true);
    expect(
      assertIdTokenClaims({
        claims,
        issuer: "https://login.fomrfamr.com",
        clientId: "esi",
        nonce: "nonce",
        email: "ada@fomrfamr.com",
        domain: "fomrfamr.com",
        now: 1_700_000_000,
      }).ok,
    ).toBe(true);
    expect(
      assertIdTokenClaims({
        claims: { ...claims, email: "ada@gmail.com" },
        issuer: "https://login.fomrfamr.com",
        clientId: "esi",
        nonce: "nonce",
        email: "ada@gmail.com",
        domain: "fomrfamr.com",
        now: 1_700_000_000,
      }).ok,
    ).toBe(false);
  });

  it("reads managers, licenses, and group membership", () => {
    const user = scimUserAssignment({
      userName: "Ada@FomrFamr.com",
      "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User": {
        manager: { value: "manager-1" },
        license: "teams_core",
      },
    });
    expect(user).toEqual({ email: "ada@fomrfamr.com", managerRef: "manager-1", license: "teams_core" });
    const group = scimGroupDraft({
      displayName: "Studio",
      externalId: "okta-1",
      members: [{ value: "member-1" }],
    });
    expect(group.ok && group.memberIds).toEqual(["member-1"]);
    expect(
      scimGroupPatch([
        { op: "add", path: "members", value: [{ value: "member-2" }] },
        { op: "remove", path: 'members[value eq "member-1"]' },
      ]),
    ).toEqual({ add: ["member-2"], remove: ["member-1"] });
  });
});

/**
 * Mint short-lived HMAC tokens for the hosted OOO Core.
 *
 * v1 (legacy solo): `v1.<exp_unix>.<userId>.<sig>`
 *   sig = base64url(HMAC_SHA256(secret, "v1.<exp>.<userId>"))
 *   Core accepts but does not enforce per-vault ACL.
 *
 * v2 (Mist): `v2.<exp_unix>.<claims>.<sig>`
 *   claims = `<userId>+<vaultId>=<role>&<vaultId>=<role>...`
 *   roles = owner | maintainer | contributor | reviewer | viewer
 *   sig = base64url(HMAC_SHA256(secret, "v2.<exp>.<claims>"))
 *
 * Only minted after the subscription gate, so cancelling stops Core access
 * when the last token expires.
 */

import { createHmac } from "node:crypto";
import { env } from "@/config/env";
import type { ProjectRole } from "@/lib/db/project-access";

export const CORE_TOKEN_TTL_SECONDS = 6 * 60 * 60;

export type MistVaultRole = Exclude<ProjectRole, "none">;

export type VaultGrant = {
  vault_id: string;
  role: MistVaultRole;
};

const MIST_ROLES = new Set<string>([
  "owner",
  "maintainer",
  "contributor",
  "reviewer",
  "viewer",
]);

/** Encode vault grants into the v2 claims subject (no `.` — reserved as token delimiter). */
export function encodeVaultClaims(userId: string, grants: VaultGrant[]): string {
  const uid = userId.trim();
  if (!uid || uid.includes("+") || uid.includes(".") || uid.includes("&") || uid.includes("=")) {
    throw new Error("invalid core token subject");
  }
  const parts = grants
    .filter((g) => g.vault_id.trim() && MIST_ROLES.has(g.role))
    .map((g) => `${g.vault_id.trim()}=${g.role}`);
  return parts.length > 0 ? `${uid}+${parts.join("&")}` : uid;
}

export function parseVaultClaims(claims: string): {
  userId: string;
  vaults: Record<string, MistVaultRole>;
} {
  const plus = claims.indexOf("+");
  if (plus < 0) {
    return { userId: claims, vaults: {} };
  }
  const userId = claims.slice(0, plus);
  const vaults: Record<string, MistVaultRole> = {};
  const rest = claims.slice(plus + 1);
  if (!rest) return { userId, vaults };
  for (const part of rest.split("&")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const vaultId = part.slice(0, eq).trim();
    const role = part.slice(eq + 1).trim();
    if (vaultId && MIST_ROLES.has(role)) {
      vaults[vaultId] = role as MistVaultRole;
    }
  }
  return { userId, vaults };
}

function sign(secret: string, msg: string): string {
  return createHmac("sha256", secret).update(msg).digest("base64url");
}

/** Legacy subscriber token (no vault ACL). Prefer `mintOooCoreTokenV2` for Mist. */
export function mintOooCoreToken(subject: string): string | null {
  const secret = env.OOO_CORE_AUTH_SECRET?.trim();
  if (!secret) return null;

  const exp = Math.floor(Date.now() / 1000) + CORE_TOKEN_TTL_SECONDS;
  const msg = `v1.${exp}.${subject}`;
  return `${msg}.${sign(secret, msg)}`;
}

/** Mist token: user + vault→role map. Falls back to v1-shaped subject when grants empty. */
export function mintOooCoreTokenV2(userId: string, grants: VaultGrant[]): string | null {
  const secret = env.OOO_CORE_AUTH_SECRET?.trim();
  if (!secret) return null;

  const exp = Math.floor(Date.now() / 1000) + CORE_TOKEN_TTL_SECONDS;
  const claims = encodeVaultClaims(userId, grants);
  if (!grants.length) {
    const msg = `v1.${exp}.${userId}`;
    return `${msg}.${sign(secret, msg)}`;
  }
  const msg = `v2.${exp}.${claims}`;
  return `${msg}.${sign(secret, msg)}`;
}

export function canWriteTimeline(role: MistVaultRole | undefined, timelineId: string): boolean {
  if (!role) return false;
  if (role === "viewer" || role === "reviewer") return false;
  if (role === "owner" || role === "maintainer") return true;
  // contributor: branch-first — never silent-write main
  return timelineId !== "tl_main";
}

export function canSetMain(role: MistVaultRole | undefined): boolean {
  return role === "owner" || role === "maintainer";
}

export function canReadVault(role: MistVaultRole | undefined): boolean {
  return Boolean(role);
}

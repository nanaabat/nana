import { env } from "@/config/env";
import { mintOooCoreTokenV2 } from "@/lib/ooo/core-token";
import { oooCoreRequestHeaders, readOooCoreError } from "@/lib/ooo/core-fetch";
import { listMistVaultGrantsForUser } from "@/lib/ooo/mist-grants";

/**
 * Best-effort: ask Core to drop live seats for a revoked collaborator (Mist V7).
 * Never throws; failures are logged for ops.
 */
export async function ejectMistLiveSeats(opts: {
  ownerUserId: string;
  vaultId: string;
  revokedUserId: string;
}): Promise<{ ok: boolean; ejected_sessions?: number; error?: string }> {
  const coreUrl = (env.ESI_OOO_CORE_URL?.trim() || env.NEXT_PUBLIC_ESI_OOO_CORE_URL?.trim() || "")
    .replace(/\/+$/, "");
  if (!coreUrl) return { ok: false, error: "core_url_missing" };

  try {
    const grants = await listMistVaultGrantsForUser(opts.ownerUserId);
    const token = mintOooCoreTokenV2(opts.ownerUserId, grants);
    if (!token) return { ok: false, error: "core_token_missing" };

    const resp = await fetch(
      `${coreUrl}/v1/projects/${encodeURIComponent(opts.vaultId)}/live/eject`,
      {
        method: "POST",
        headers: oooCoreRequestHeaders({ bearerToken: token }),
        body: JSON.stringify({ user_id: opts.revokedUserId }),
        cache: "no-store",
      }
    );
    if (!resp.ok) {
      const err = await readOooCoreError(resp);
      return {
        ok: false,
        error: err.code || err.error || `http_${resp.status}`,
      };
    }
    const body = (await resp.json().catch(() => ({}))) as {
      ejected_sessions?: number;
    };
    return { ok: true, ejected_sessions: body.ejected_sessions ?? 0 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "eject_failed" };
  }
}

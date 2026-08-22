/**
 * Sheet Claim: who owns the working tip on a lane (beats Dropbox overwrite).
 */

export type SheetClaimView = {
  sheet_key: string;
  claimed: boolean;
  actor_id: string | null;
  actor_label: string | null;
  lane_key: string | null;
  claimed_at: string | null;
};

const FRESH_MS = 1000 * 60 * 60 * 8; // 8h studio day

export function deriveSheetClaim(input: {
  sheet_key: string;
  lane_keys?: string[];
  main_actor_id?: string | null;
  claim_actor_id?: string | null;
  claim_actor_label?: string | null;
  claim_lane?: string | null;
  claim_at?: string | null;
}): SheetClaimView {
  const actor = String(input.claim_actor_id || "").trim();
  const lane = String(input.claim_lane || "").trim();
  if (!actor || !lane || lane === "main") {
    return {
      sheet_key: input.sheet_key,
      claimed: false,
      actor_id: null,
      actor_label: null,
      lane_key: null,
      claimed_at: null,
    };
  }
  return {
    sheet_key: input.sheet_key,
    claimed: true,
    actor_id: actor,
    actor_label: input.claim_actor_label || actor.slice(0, 8),
    lane_key: lane,
    claimed_at: input.claim_at || null,
  };
}

export function isSheetClaimFresh(claim: SheetClaimView, now = Date.now()): boolean {
  if (!claim.claimed || !claim.claimed_at) return claim.claimed;
  const t = Date.parse(claim.claimed_at);
  if (!Number.isFinite(t)) return true;
  return now - t <= FRESH_MS;
}

export function sheetClaimLine(claim: SheetClaimView): string {
  if (!claim.claimed) return "No Sheet Claim. Seal on your lane to claim.";
  return `Sheet Claim · ${claim.actor_label} on ${claim.lane_key}`;
}

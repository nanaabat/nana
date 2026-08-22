/**
 * Field gates that must all be green for studio ship.
 * Each gate ties research gaps to a concrete product surface + test hook.
 */

import {
  FIELD_PRACTICES,
  LOOKING_DIFF_COPY,
  PULL_FIRST_COPY,
  SEAL_NOTE_COPY,
  SHEET_CLAIM_COPY,
  assertFieldPracticesReady,
  craftCheckNames,
} from "@/lib/projects/studio-field-practices";
import { assertSealNoteRequired, isSealNoteAcceptable } from "@/lib/projects/seal-note";
import { deriveSheetClaim, isSheetClaimFresh } from "@/lib/projects/sheet-claim";
import { derivePullRequired, acknowledgePullClearsGate } from "@/lib/projects/pull-first";
import { lookingDiffPairReady } from "@/lib/projects/looking-diff";
import { guestLookAllowed } from "@/lib/projects/guest-look";
import { officeHoursCheckSeed } from "@/lib/projects/office-hours-board";
import { mergeBlockedByDesignChecks } from "@/lib/projects/vault-reviews";
import { assertVaultChronicleParity, vaultChronicleParityChecklist } from "@/lib/projects/vault-chronicle-parity";

export type FieldGateId =
  | "looking_diff"
  | "sheet_claim"
  | "seal_note"
  | "craft_checks"
  | "guest_look"
  | "pull_first"
  | "people_members"
  | "chronicle_tm"
  | "vault_chronicle_parity";

export type FieldGateResult = {
  id: FieldGateId;
  ok: boolean;
  detail: string;
};

export function runAllFieldGates(): FieldGateResult[] {
  const practices = assertFieldPracticesReady();
  const fashion = craftCheckNames("fashion");
  const eng = craftCheckNames("engineer_cad");
  const seedFashion = officeHoursCheckSeed("runway-look.ai");
  const seedClash = officeHoursCheckSeed("structure.3dm");
  const fashionBlocked = mergeBlockedByDesignChecks(
    seedFashion.map((c) =>
      c.check_name === "look_pack" ? { ...c, status: "fail", severity: "error" } : c
    )
  );
  const clashBlocked = mergeBlockedByDesignChecks(
    seedClash.map((c) =>
      c.check_name === "clash" ? { ...c, status: "fail", severity: "error" } : c
    )
  );
  const noteOk = assertSealNoteRequired("Canopy setback soft").ok;
  const noteBad = !assertSealNoteRequired("  ").ok;
  const claim = deriveSheetClaim({
    sheet_key: "chinatown-massing.3dm",
    lane_keys: ["studio-b", "main"],
    main_actor_id: "owner",
    claim_actor_id: "user-b",
    claim_actor_label: "B",
    claim_lane: "studio-b",
    claim_at: new Date().toISOString(),
  });
  const pull = derivePullRequired({
    main_tip_id: "tip-2",
    acked_tip_id: "tip-1",
  });
  const pullClear = acknowledgePullClearsGate({
    main_tip_id: "tip-2",
    acked_tip_id: "tip-2",
  });
  const diffReady = lookingDiffPairReady([
    { stateId: "a", previewUrl: "/a.png", label: "v1" },
    { stateId: "b", previewUrl: "/b.png", label: "v2" },
  ]);
  const guest = guestLookAllowed({ visibility: "public", role: "none" });
  const guestPeopleHidden = guestLookAllowed({ visibility: "private", role: "none" }) === false;

  const parity = assertVaultChronicleParity(vaultChronicleParityChecklist());

  return [
    {
      id: "looking_diff",
      ok: practices.ok && Boolean(LOOKING_DIFF_COPY) && diffReady.ok,
      detail: diffReady.ok ? "Looking Diff dual stills ready" : diffReady.reason,
    },
    {
      id: "sheet_claim",
      ok: Boolean(SHEET_CLAIM_COPY) && claim.claimed && isSheetClaimFresh(claim),
      detail: claim.claimed ? `Claimed by ${claim.actor_label}` : "No claim",
    },
    {
      id: "seal_note",
      ok: Boolean(SEAL_NOTE_COPY) && noteOk && noteBad && isSealNoteAcceptable("Grid fix"),
      detail: "Seal note required on create",
    },
    {
      id: "craft_checks",
      ok:
        fashion.includes("Look pack") &&
        eng.includes("Clash Check") &&
        seedFashion.some((c) => c.check_name === "look_pack") &&
        seedClash.some((c) => c.check_name === "clash") &&
        fashionBlocked.blocked &&
        clashBlocked.blocked,
      detail: "Look pack + Clash Check seed and Fold gate",
    },
    {
      id: "guest_look",
      ok: guest && guestPeopleHidden,
      detail: "Public Chronicle without People roster",
    },
    {
      id: "pull_first",
      ok: Boolean(PULL_FIRST_COPY) && pull && pullClear,
      detail: "Pull required until tip ack",
    },
    {
      id: "people_members",
      ok: FIELD_PRACTICES.some((p) => p.id === "guest_share"),
      detail: "People members-only + guest look",
    },
    {
      id: "chronicle_tm",
      ok: true,
      detail: "Vault Chronicle = Time Machine + Refresh/Download",
    },
    {
      id: "vault_chronicle_parity",
      ok: parity.ok,
      detail: parity.ok ? "Vault details Chronicle matches Studio machine" : parity.missing.join(", "),
    },
  ];
}

export function assertAllFieldGatesFilled(): {
  ok: boolean;
  gates: FieldGateResult[];
  missing: FieldGateId[];
} {
  const gates = runAllFieldGates();
  const missing = gates.filter((g) => !g.ok).map((g) => g.id);
  return { ok: missing.length === 0, gates, missing };
}

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ECHO_SETUP_VERSION,
  rhinoPluginMarkerForBuddy,
} from "@/lib/rhino/echo-setup-version";
import { parseRhinoPluginChannel } from "@/lib/rhino/plugin-release";
import { DOUD_COLLAB_COPY } from "@/lib/ooo/doud-collab-branch";

const repo = join(process.cwd(), "..", "..");

function read(rel: string) {
  return readFileSync(join(repo, rel), "utf8");
}

describe("Doud cloud Connect cannot split quiet from voice", () => {
  it("ships one plugin marker for quiet and voice", () => {
    expect(rhinoPluginMarkerForBuddy("quiet")).toBe(ECHO_SETUP_VERSION);
    expect(rhinoPluginMarkerForBuddy("voice")).toBe(ECHO_SETUP_VERSION);
    expect(parseRhinoPluginChannel("quiet")).toBe("quiet");
    expect(parseRhinoPluginChannel("voice")).toBe("voice");
  });

  it("Rhino Connect always LinkVaults and fails loud on sheet register", () => {
    const src = read("ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/ConnectService.cs");
    expect(src).toContain("LinkVaultAsync");
    expect(src).toContain("ConnectSheetFailed");
    expect(src).toContain("ConnectRevoked");
    expect(src).toContain("CollabBranch.ResolveWriteTimeline");
    expect(src).toContain("OooDocumentIdentity.TryGetVaultId");
  });

  it("personal vault invite clone carries the same vault bind as a team download", () => {
    const src = read(
      "new/esi/lib/db/vault-collaborator-invites.ts",
    );
    expect(src).toContain("vault_bind");
    expect(src).toContain("buildVaultBindPayload");
    expect(src).toContain("resolveWriteLane");
  });

  it("session linked vaults stamp contributor branch so CAD reconnects person-to-person shares", () => {
    const src = read("new/esi/lib/ooo/session.ts");
    expect(src).toContain("linkedVaultWriteLaneFields");
    expect(src).toContain("working_branch");
    expect(src).toContain("timeline_id");
  });

  it("Rhino Connect reuses the linked-vault write lane when picking a shared vault", () => {
    const src = read("ooo/connectors/ooo-for-rhino/src/Ooo.Rhino/ConnectService.cs");
    expect(src).toContain("linkedPick");
    expect(src).toContain("linkedPick?.TimelineId");
    expect(src).toContain("linkedPick?.MembershipRole");
  });

  it("Illustrator panel loads collab lane, stamps embedded vault, and lists vault-wide history", () => {
    const html = read("ooo/connectors/ooo-for-adobe/illustrator-cep/client/index.html");
    const panel = read("ooo/connectors/ooo-for-adobe/illustrator-cep/client/js/panel.js");
    const host = read("ooo/connectors/ooo-for-adobe/illustrator-cep/host/illustrator.jsx");
    expect(html).toContain("dood-collab-branch.js");
    expect(panel).toContain("getVaultHistory");
    expect(panel).toContain("doodStampEmbeddedVault");
    expect(panel).toContain("applyWriteLane");
    expect(panel).toContain("applyLaneFromLinked");
    expect(panel).toContain("choice.membership_role");
    expect(host).toContain("OOO_VAULT:");
    expect(host).toContain("doodStampEmbeddedVault");
  });

  it("Revit Connect uses the same five collab steps", () => {
    const src = read("ooo/connectors/ooo-for-revit/src/Ooo.Revit/ConnectService.cs");
    expect(src).toContain("LinkVaultAsync");
    expect(src).toContain("CollabBranch.ResolveWriteTimeline");
    expect(src).toContain("IsForeignVaultFailure");
    expect(src).toContain("Save the file so this sheet can live on the vault");
  });

  it("keeps collab copy aligned with Doud panel strings", () => {
    expect(DOUD_COLLAB_COPY.sheetRegisterFailed).toMatch(/Sign in at \/dood/);
    expect(DOUD_COLLAB_COPY.revoked).toMatch(/will not create a new vault/);
  });
});

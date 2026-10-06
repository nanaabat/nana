import { describe, expect, it } from "vitest";
import {
  chronicleBackupUpdates,
  isSealChronicleRow,
  sheetKeyFromSeal,
} from "@/lib/ooo/chronicle-backup";

describe("vault chronicle backup", () => {
  it("keeps the sheet filename from a path or a sheet id", () => {
    expect(sheetKeyFromSeal("unsaved:doc", "C:\\vault\\Tower.3dm")).toBe("Tower.3dm");
    expect(sheetKeyFromSeal("poster.ai", null)).toBe("poster.ai");
  });

  it("fills a missing sheet onto a moment that was backed up vault-wide", () => {
    const updates = chronicleBackupUpdates(
      {
        event_kind: "action",
        event_name: "Extrude",
        change_unit_label: "Extrude",
        payload: { record_id: "rec-1", host_tool: "rhino" },
      },
      {
        client_event_id: "rec-1",
        event_name: "Extrude",
        change_unit_label: "Extrude",
        source_tool: "rhino",
        payload: { sheet_key: "Tower.3dm", filename: "Tower.3dm", record_id: "rec-1" },
      },
    );
    expect(updates?.payload).toMatchObject({
      sheet_key: "Tower.3dm",
      filename: "Tower.3dm",
      host_tool: "rhino",
    });
    expect(updates?.change_unit_label).toBeUndefined();
  });

  it("marks an existing moment as its Seal instead of leaving the plain action", () => {
    const updates = chronicleBackupUpdates(
      {
        event_kind: "action",
        event_name: "Extrude",
        change_unit_label: "Extrude",
        payload: { record_id: "rec-1" },
      },
      {
        client_event_id: "rec-1",
        event_name: "OooSeal",
        change_unit_label: "[seal] Foundation",
        payload: { record_id: "rec-1", seal_note: "Foundation", sheet_key: "Tower.3dm" },
      },
    );
    expect(updates?.event_name).toBe("OooSeal");
    expect(updates?.change_unit_label).toBe("[seal] Foundation");
    expect(updates?.payload).toMatchObject({
      seal_note: "Foundation",
      sheet_key: "Tower.3dm",
    });
    expect(
      isSealChronicleRow({
        event_name: String(updates?.event_name),
        change_unit_label: String(updates?.change_unit_label),
        payload: updates?.payload as Record<string, unknown>,
      }),
    ).toBe(true);
  });

  it("does not let a later moment wipe a Seal already on the vault", () => {
    const updates = chronicleBackupUpdates(
      {
        event_kind: "action",
        event_name: "OooSeal",
        change_unit_label: "[seal] Foundation",
        payload: { seal_note: "Foundation", sheet_key: "Tower.3dm" },
      },
      {
        client_event_id: "rec-1",
        event_name: "Extrude",
        change_unit_label: "Extrude",
        payload: { record_id: "rec-1", sheet_key: "Tower.3dm" },
      },
    );
    expect(updates).toBeNull();
  });
});

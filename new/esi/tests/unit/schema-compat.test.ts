import { describe, expect, it } from "vitest";
import { missingSchemaColumn, STATES_OPTIONAL_COLUMNS } from "@/lib/db/schema-compat";
import { isSoftChronicleSchemaLagError } from "@/lib/utils/db-setup";

describe("missingSchemaColumn", () => {
  it("detects PostgREST missing column errors for ooo_version", () => {
    expect(
      missingSchemaColumn("column states.ooo_version does not exist", "ooo_version"),
    ).toBe(true);
  });

  it("detects schema cache phrasing", () => {
    expect(
      missingSchemaColumn(
        "Could not find the 'ooo_version' column of 'states' in the schema cache",
        "ooo_version",
      ),
    ).toBe(true);
  });

  it("ignores unrelated errors", () => {
    expect(missingSchemaColumn("permission denied for table states", "ooo_version")).toBe(false);
    expect(missingSchemaColumn("column states.branch_name does not exist", "ooo_version")).toBe(
      false,
    );
  });

  it("lists Chronicle-critical optional columns", () => {
    expect(STATES_OPTIONAL_COLUMNS).toContain("ooo_version");
    expect(STATES_OPTIONAL_COLUMNS).toContain("branch_name");
  });
});

describe("isSoftChronicleSchemaLagError", () => {
  it("treats missing ooo_version as soft empty Chronicle", () => {
    expect(
      isSoftChronicleSchemaLagError("Failed to list states: column states.ooo_version does not exist"),
    ).toBe(true);
  });

  it("treats missing provenance_events as soft empty Chronicle", () => {
    expect(
      isSoftChronicleSchemaLagError('Could not find the table \'public.provenance_events\' in the schema cache'),
    ).toBe(true);
  });

  it("ignores unrelated failures", () => {
    expect(isSoftChronicleSchemaLagError("permission denied for table states")).toBe(false);
  });
});

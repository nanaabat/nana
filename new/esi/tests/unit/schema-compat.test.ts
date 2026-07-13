import { describe, expect, it } from "vitest";
import { missingSchemaColumn, STATES_OPTIONAL_COLUMNS } from "@/lib/db/schema-compat";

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

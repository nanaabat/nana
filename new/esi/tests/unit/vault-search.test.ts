import { describe, expect, it } from "vitest";
import { filterByVaultSearch, matchesVaultSearch } from "@/lib/projects/vault-search";

describe("vault-search", () => {
  it("matches titles case-insensitively", () => {
    expect(matchesVaultSearch("Kitchen Pinup v2", "kitchen")).toBe(true);
    expect(matchesVaultSearch("Kitchen Pinup v2", "PINUP")).toBe(true);
    expect(matchesVaultSearch("Kitchen Pinup v2", "bath")).toBe(false);
  });

  it("returns all rows when query is empty", () => {
    const rows = [{ title: "A" }, { title: "B" }];
    expect(filterByVaultSearch(rows, "")).toEqual(rows);
    expect(filterByVaultSearch(rows, "   ")).toEqual(rows);
  });

  it("filters rows by title", () => {
    const rows = [{ title: "Facade study" }, { title: "MEP check" }];
    expect(filterByVaultSearch(rows, "facade")).toEqual([{ title: "Facade study" }]);
  });
});

import { describe, expect, it } from "vitest";
import {
  intersectProductSkus,
  parseLocalProductsHeader,
} from "@/lib/ooo/local-products";

describe("local-products", () => {
  it("parses header list", () => {
    expect(parseLocalProductsHeader("echo, mist")).toEqual(["echo", "mist"]);
    expect(parseLocalProductsHeader("")).toBeNull();
    expect(parseLocalProductsHeader(null)).toBeNull();
  });

  it("intersects entitled with local", () => {
    expect(intersectProductSkus(["echo", "mist", "orwd"], ["mist"])).toEqual(["mist"]);
    expect(intersectProductSkus(["echo", "mist"], null)).toEqual(["echo", "mist"]);
  });
});

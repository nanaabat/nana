import { describe, expect, it } from "vitest";
import {
  doodSkuAllowlistForAppUrl,
  extraDoodModelsOnHost,
  filterDoodSkusForHost,
} from "@/lib/ooo/dood-host-skus";

describe("dood host SKU ring", () => {
  it("locks tryesi and p4x2q8 to Echo", () => {
    expect(doodSkuAllowlistForAppUrl("https://tryesi.com")).toEqual(["echo"]);
    expect(doodSkuAllowlistForAppUrl("https://www.tryesi.com")).toEqual(["echo"]);
    expect(doodSkuAllowlistForAppUrl("https://p4x2q8.tryesi.com")).toEqual(["echo"]);
    expect(
      filterDoodSkusForHost(["echo", "orwd", "mist", "inum", "trace"], "https://tryesi.com"),
    ).toEqual(["echo"]);
    expect(extraDoodModelsOnHost("tryesi.com")).toBe(false);
  });

  it("keeps all entitled models on esi-test and localhost", () => {
    expect(doodSkuAllowlistForAppUrl("https://m7k9n2.tryesi.com")).toBe("all");
    expect(doodSkuAllowlistForAppUrl("http://localhost:3000")).toBe("all");
    expect(
      filterDoodSkusForHost(["echo", "mist"], "https://esi-test.vercel.app"),
    ).toEqual(["echo", "mist"]);
    expect(extraDoodModelsOnHost("localhost")).toBe(true);
  });
});

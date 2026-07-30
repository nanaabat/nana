import { describe, expect, it } from "vitest";
import { countryToContinent, getRequestCountry } from "@/lib/geo/request-country";

describe("request-country geo helpers", () => {
  it("maps known countries to continents", () => {
    expect(countryToContinent("GH")).toBe("AF");
    expect(countryToContinent("us")).toBe("NA");
    expect(countryToContinent("GB")).toBe("EU");
    expect(countryToContinent("ZZ")).toBeNull();
  });

  it("reads Vercel country header", () => {
    const h = new Headers({ "x-vercel-ip-country": "gh" });
    expect(getRequestCountry(h)).toBe("GH");
  });

  it("ignores XX / T1 placeholders", () => {
    expect(getRequestCountry(new Headers({ "x-vercel-ip-country": "XX" }))).toBeNull();
  });
});

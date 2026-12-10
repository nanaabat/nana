import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  esiOsPreviewOverride,
  isEsiOsHost,
  isEsiOsPreviewHost,
} from "@/lib/esi-os/surface";

describe("esi os surface host gate", () => {
  it("serves the new page only on esixvv.com and www.esixvv.com", () => {
    expect(isEsiOsHost("esixvv.com")).toBe(true);
    expect(isEsiOsHost("www.esixvv.com")).toBe(true);
    expect(isEsiOsHost("ESIXVV.com:443")).toBe(true);
    expect(isEsiOsHost("wedoudin.com")).toBe(false);
    expect(isEsiOsHost("www.wedoudin.com")).toBe(false);
    expect(isEsiOsHost("tryesi.com")).toBe(false);
    expect(isEsiOsHost("www.tryesi.com")).toBe(false);
    expect(isEsiOsHost("nanaabaturkson.com")).toBe(false);
    expect(isEsiOsHost("esi-test.vercel.app")).toBe(false);
    expect(isEsiOsHost("ii.tryesi.com")).toBe(false);
    expect(isEsiOsHost("vault.tryesi.com")).toBe(false);
    expect(isEsiOsHost("legacy.tryesi.com")).toBe(false);
    expect(isEsiOsHost("p4x2q8.tryesi.com")).toBe(false);
    expect(isEsiOsHost("localhost")).toBe(false);
  });

  it("allows the host override only on localhost and vercel preview hosts", () => {
    expect(isEsiOsPreviewHost("localhost")).toBe(true);
    expect(isEsiOsPreviewHost("127.0.0.1:3000")).toBe(true);
    expect(isEsiOsPreviewHost("esi-test.vercel.app")).toBe(true);
    expect(isEsiOsPreviewHost("esi-test-git-cursor-esi-os-redesign-41c5-team.vercel.app")).toBe(
      true,
    );
    expect(isEsiOsPreviewHost("esixvv.com")).toBe(false);
    expect(isEsiOsPreviewHost("wedoudin.com")).toBe(false);
    expect(isEsiOsPreviewHost("tryesi.com")).toBe(false);
    expect(isEsiOsPreviewHost("nanaabaturkson.com")).toBe(false);

    expect(esiOsPreviewOverride("esi-test.vercel.app", "esixvv.com")).toBe(true);
    expect(esiOsPreviewOverride("localhost:3000", "ESIXVV.com")).toBe(true);
    expect(esiOsPreviewOverride("esi-test.vercel.app", "wedoudin.com")).toBe(false);
    expect(esiOsPreviewOverride("esi-test.vercel.app", null)).toBe(false);
    expect(esiOsPreviewOverride("wedoudin.com", "esixvv.com")).toBe(false);
    expect(esiOsPreviewOverride("tryesi.com", "esixvv.com")).toBe(false);
    expect(esiOsPreviewOverride("nanaabaturkson.com", "esixvv.com")).toBe(false);
    expect(esiOsPreviewOverride("esixvv.com", "esixvv.com")).toBe(false);
  });

  it("keeps the homepage branch order so other hosts still render their current pages", () => {
    const page = readFileSync(join(process.cwd(), "app", "page.tsx"), "utf8");
    const nana = page.indexOf("if (isNanaAbaTurksonHost(host))");
    const os = page.indexOf("isEsiOsHost(host) || esiOsPreviewOverride");
    const follow = page.indexOf("if (hostFollowsOs(host))");
    expect(nana).toBeGreaterThan(-1);
    expect(os).toBeGreaterThan(nana);
    expect(follow).toBeGreaterThan(os);
    expect(page).toContain("<AbaLanding");
    expect(page).toContain("<NanaAbaTurksonPage");
    expect(page).toContain("<EsiOsPage");
  });

  it("keeps the preview route off every production host", () => {
    const preview = readFileSync(
      join(process.cwd(), "app", "preview", "esi-os", "page.tsx"),
      "utf8",
    );
    expect(preview).toContain("isEsiOsPreviewHost");
    expect(preview).toContain("notFound()");
  });
});

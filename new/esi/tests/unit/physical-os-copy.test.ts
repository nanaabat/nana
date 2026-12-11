import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ESI_OS_NAV, isEsixvvHost, landingVoiceForHost, PHYSICAL_OS } from "@/lib/copy/physical-os";

describe("physical operating system copy", () => {
  it("uses the Esi headline only on esixvv.com", () => {
    expect(PHYSICAL_OS.headline).toBe("Esi");
    expect(PHYSICAL_OS.line).toBe("The operating system for physical systems.");
    expect(PHYSICAL_OS.subline).toBe("Making the physical world programmable, intelligent and coordinated.");
    expect(isEsixvvHost("esixvv.com")).toBe(true);
    expect(isEsixvvHost("www.esixvv.com")).toBe(true);
    expect(landingVoiceForHost("esixvv.com")).toBe("esi-os");
    expect(landingVoiceForHost("www.esixvv.com")).toBe("esi-os");
  });

  it("builds Esi worlds and keeps Doud and OOO off the esixvv page", () => {
    const worlds = readFileSync(join(process.cwd(), "components/esi-os/EsiWorlds.tsx"), "utf8");
    const landing = readFileSync(join(process.cwd(), "components/landing-aba/AbaLanding.tsx"), "utf8");
    expect(worlds).toContain("One operating system");
    expect(worlds).toContain("Sensors, actuators, controllers");
    expect(worlds).not.toContain('id="esi-car"');
    expect(worlds).not.toContain("Live demo");
    expect(worlds).not.toMatch(/Doud|OOO/);
    expect(ESI_OS_NAV.map((link) => link.label).join(" ")).not.toMatch(/Cars|Engines|Planes|Robots/);
    expect(landing).toContain('voice === "esi-os"');
    expect(landing).toContain("<EsiWorlds />");
    expect(ESI_OS_NAV.map((link) => link.label).join(" ")).not.toMatch(/Doud|OOO/);
  });

  it("leaves every other host on the Doud voice", () => {
    for (const host of ["wedoudin.com", "www.wedoudin.com", "tryesi.com", "esi-test.vercel.app", "nanaabaturkson.com", "localhost"]) {
      expect(isEsixvvHost(host)).toBe(false);
      expect(landingVoiceForHost(host)).toBe("doud");
    }
  });
});

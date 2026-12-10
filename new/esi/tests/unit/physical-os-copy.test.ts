import { describe, expect, it } from "vitest";
import { isEsixvvHost, landingVoiceForHost, PHYSICAL_OS } from "@/lib/copy/physical-os";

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

  it("leaves every other host on the Doud voice", () => {
    for (const host of ["wedoudin.com", "www.wedoudin.com", "tryesi.com", "esi-test.vercel.app", "nanaabaturkson.com", "localhost"]) {
      expect(isEsixvvHost(host)).toBe(false);
      expect(landingVoiceForHost(host)).toBe("doud");
    }
  });
});

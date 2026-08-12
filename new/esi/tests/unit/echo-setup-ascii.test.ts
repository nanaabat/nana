import { describe, expect, it } from "vitest";
import { buildEchoSetupCmd, buildFullInstallScript } from "@/lib/rhino/install-script";
import { buildEchoSetupCommand } from "@/lib/rhino/install-script-mac";
import {
  ECHO_SETUP_VERSION,
  echoSetupFilename,
  echoSetupFilenameMac,
  echoSetupVersionPayload,
} from "@/lib/rhino/echo-setup-version";
import {
  parseRhinoPlatformParam,
  rhinoPluginBinaryContainsVersion,
  rhinoPluginZipContainsVersion,
  rhinoPluginZipName,
} from "@/lib/rhino/plugin-release";

const ASCII_ONLY = /^[\x09\x0A\x0D\x20-\x7E]*$/;

function storedZip(name: string, contents: Buffer): Buffer {
  const encodedName = Buffer.from(name, "utf8");
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(0, 8);
  header.writeUInt32LE(contents.length, 18);
  header.writeUInt32LE(contents.length, 22);
  header.writeUInt16LE(encodedName.length, 26);
  return Buffer.concat([header, encodedName, contents]);
}

describe("EchoSetup payload ASCII safety", () => {
  it("buildFullInstallScript is ASCII-only (Windows PS 5.1)", () => {
    const ps1 = buildFullInstallScript("https://tryesi.com", "access-token", "8", "refresh-token");
    expect(ps1).toMatch(ASCII_ONLY);
    expect(ps1).toContain("Disable-StaleYakEchoPackage");
    expect(ps1).toContain("echo.retired-");
    expect(ps1).toContain("Cleared $scope OOO_API localhost override");
    expect(ps1).toContain("Save-EchoHostProfile");
    expect(ps1).toContain("activeProfile");
    expect(ps1).toMatch(/LoadMode \/t REG_DWORD \/d 1/);
    expect(ps1).not.toMatch(/LoadMode \/t REG_DWORD \/d 2/);
    expect(ps1).not.toMatch(/LoadMode \/t REG_DWORD \/d 0/);
    expect(ps1).toMatch(/DirectoryInstall \/t REG_DWORD \/d 0/);
    expect(ps1).toContain("cmd.exe /c ('reg delete \"' + $base + '\\CommandList\" /f >nul 2>&1')");
    expect(ps1).not.toContain('CommandList" /v OooConnect');
    expect(ps1).toContain("Assert-EchoRhpVersion");
    expect(ps1).toContain("Wait-EchoFileWritable");
    expect(ps1).toContain("echo-stage-");
    expect(ps1).toContain("On-disk Ooo.Rhino.rhp contains v");
    expect(ps1).toContain("Test-EchoRhpContainsVersion");
    expect(ps1).toContain("is still publishing. Retrying in 15 seconds");
    expect(ps1).toContain("$maxBundleAttempts = 8");
  });

  it("buildEchoSetupCmd succeeds and embeds base64 payload", () => {
    const cmd = buildEchoSetupCmd("https://tryesi.com", "access-token", "8", "refresh-token");
    expect(cmd).toContain("@echo off");
    expect(cmd).toMatch(/[A-Za-z0-9+/=]{80,}\s*$/);
    expect(cmd).toMatch(ASCII_ONLY);
    expect(cmd).toContain("Ooo Echo ^(4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b^)");
  });

  it("buildEchoSetupCommand is ASCII-only bash for macOS Rhino 8", () => {
    const sh = buildEchoSetupCommand("https://tryesi.com", "access-token", "refresh-token");
    expect(sh.startsWith("#!/bin/bash")).toBe(true);
    expect(sh).toMatch(ASCII_ONLY);
    expect(sh).toContain("platform=mac");
    expect(sh).toContain("4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b");
    expect(sh).toContain("Application Support/McNeel/Rhinoceros/8.0/Plug-ins");
    expect(sh).toContain("/api/ooo/session");
    expect(sh).toContain("/api/desktop/auth/refresh");
    expect(sh).toContain("save_echo_host_profile");
    expect(sh).toContain("Gatekeeper");
    expect(sh).toContain("xattr");
    expect(sh).not.toContain("—");
  });
});

describe("EchoSetup Mac version payload", () => {
  it("exposes Mac filename and download URL", () => {
    expect(ECHO_SETUP_VERSION).toBe("1.7.10");
    expect(echoSetupFilename("8")).toBe(`EchoSetup-v${ECHO_SETUP_VERSION}-rh8.cmd`);
    expect(echoSetupFilenameMac()).toBe(`EchoSetup-v${ECHO_SETUP_VERSION}-rh8.command`);
    const payload = echoSetupVersionPayload();
    expect(payload.filenames.rhino8Mac).toBe(echoSetupFilenameMac());
    expect(payload.download_urls.rhino8Mac).toContain("platform=mac");
  });

  it("Mac EchoSetup verifies on-disk rhp version", () => {
    const sh = buildEchoSetupCommand("https://tryesi.com", "access-token", "refresh-token");
    expect(sh).toContain("Installed plugin version mismatch");
    expect(sh).toContain("On-disk Ooo.Rhino.rhp contains v");
  });

  it("resolves rhino8-mac.zip for Mac platform", () => {
    expect(parseRhinoPlatformParam("mac")).toBe("mac");
    expect(parseRhinoPlatformParam("windows")).toBe("windows");
    expect(parseRhinoPlatformParam(null)).toBe("windows");
    expect(rhinoPluginZipName("8", "mac")).toBe("rhino8-mac.zip");
    expect(rhinoPluginZipName("8", "windows")).toBe("rhino8.zip");
    expect(rhinoPluginZipName("7")).toBe("rhino7.zip");
  });

  it("rejects a release ZIP carrying an older plugin version", () => {
    const currentRhp = Buffer.concat([Buffer.from("plugin"), Buffer.from("1.7.10", "utf16le")]);
    const staleRhp = Buffer.concat([Buffer.from("plugin"), Buffer.from("1.7.9", "utf16le")]);

    expect(rhinoPluginBinaryContainsVersion(currentRhp, "1.7.10")).toBe(true);
    expect(rhinoPluginBinaryContainsVersion(staleRhp, "1.7.10")).toBe(false);
    expect(rhinoPluginZipContainsVersion(storedZip("Ooo.Rhino.rhp", currentRhp), "1.7.10"))
      .toBe(true);
    expect(rhinoPluginZipContainsVersion(storedZip("Ooo.Rhino.rhp", staleRhp), "1.7.10"))
      .toBe(false);
  });
});

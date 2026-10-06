import { readFileSync } from "node:fs";
import { join } from "node:path";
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
  extractRhpFromZip,
  parseRhinoPlatformParam,
  rhinoPluginZipName,
} from "@/lib/rhino/plugin-release";
import { readMaxSemverFromRhpBytes } from "@/lib/rhino/rhp-version-scan";

const ASCII_ONLY = /^[\x09\x0A\x0D\x20-\x7E]*$/;

describe("EchoSetup payload ASCII safety", () => {
  it("buildFullInstallScript is ASCII-only (Windows PS 5.1)", () => {
    const ps1 = buildFullInstallScript("https://tryesi.com", "access-token", "8", "refresh-token");
    expect(ps1).toMatch(ASCII_ONLY);
    expect(ps1).toContain("Disable-StaleYakEchoPackage");
    expect(ps1).toContain("echo.retired-");
    expect(ps1).toContain("OOO_API");
    expect(ps1).toContain("Save-EchoHostProfile");
    expect(ps1).toContain("activeProfile");
    expect(ps1).toMatch(/LoadMode \/t REG_DWORD \/d 1/);
    expect(ps1).not.toMatch(/LoadMode \/t REG_DWORD \/d 2/);
    expect(ps1).not.toMatch(/LoadMode \/t REG_DWORD \/d 0/);
    expect(ps1).toMatch(/DirectoryInstall \/t REG_DWORD \/d 0/);
    expect(ps1).toContain("cmd.exe /c ('reg delete \"' + $base + '\\CommandList\" /f >nul 2>&1')");
    expect(ps1).not.toContain('CommandList" /v OooConnect');
    expect(ps1).toContain("Assert-EchoRhpVersion");
    expect(ps1).toContain("Get-EchoRhpMaxVersion");
    expect(ps1).toContain("Find-EchoUtf16Ascii");
    expect(ps1).toContain("[[[OOO_RHP:");
    expect(ps1).toContain("Wait-EchoFileWritable");
    expect(ps1).toContain("dood-stage-");
    expect(ps1).toContain("Install-OooRhinoIfDetected");
    expect(ps1).toContain("RhinoPluginMarkerVersion");
    expect(ECHO_SETUP_VERSION).toBe("1.8.68");
    expect(ps1).toContain("$EchoSetupVersion = '1.8.68'");
    expect(ps1).toContain("$RhinoPluginMarkerVersion = '1.8.68'");
    expect(ps1).toContain("$RhinoPluginChannel = 'quiet'");
    expect(ps1).toContain("channel=$RhinoPluginChannel");
    expect(ps1).toContain("$RhinoPluginMarkerCeiling = ''");
    expect(ps1).toContain("Collect experience data?");
    expect(ps1).toContain("campus_terms");
    expect(ps1).toContain("/api/doud/ux-consent");
    expect(ps1).toContain("if (-not (Ensure-EchoHostSession)) { return $false }");
    expect(ps1).not.toContain("Ensure-EchoAccessToken");
    expect(ps1).not.toContain("OOO_MVP1B=1");
    expect(ps1).not.toMatch(/ProgramData\\\\McNeel.*Write-Host/);
    expect(ps1).toContain('Dood ($EchoPluginGuid)');
    expect(ps1).toContain('reg add $base /v Name /t REG_SZ /d "Doud"');
  });

  it("buildEchoSetupCmd succeeds and embeds base64 payload", () => {
    const cmd = buildEchoSetupCmd("https://tryesi.com", "access-token", "8", "refresh-token");
    expect(cmd).toContain("@echo off");
    expect(cmd).toMatch(/[A-Za-z0-9+/=]{80,}\s*$/);
    expect(cmd).toMatch(ASCII_ONLY);
    expect(cmd).not.toMatch(/Ooo Echo \(/);
    expect(cmd).toContain("Connect (dc)");
    expect(cmd).toContain("powered by ooo");
    expect(cmd).not.toContain("OooConnect");
    const failBlock = cmd.slice(cmd.indexOf("if errorlevel 1"), cmd.indexOf("Success!"));
    expect(failBlock).not.toMatch(/drag was unexpected/);
    expect(failBlock.split("\n").some((line) => /^\s+echo\s+.*\(/.test(line))).toBe(false);
  });

  it("buildEchoSetupCommand is ASCII-only bash for macOS Rhino 8", () => {
    const sh = buildEchoSetupCommand("https://tryesi.com", "access-token", "refresh-token");
    expect(sh.startsWith("#!/bin/bash")).toBe(true);
    expect(sh).toMatch(ASCII_ONLY);
    expect(sh).toContain("platform=mac");
    expect(sh).toContain("4e8f1a2b-3c5d-4e6f-9a0b-1c2d3e4f5a6b");
    expect(sh).toContain("Application Support/McNeel/Rhinoceros/8.0/Plug-ins");
    expect(sh).toContain("Dood (");
    expect(sh).toContain("LegacyInstallDir");
    expect(sh).toContain("/api/ooo/session");
    expect(sh).toContain("/api/desktop/auth/refresh");
    expect(sh).toContain("save_echo_host_profile");
    expect(sh).toContain("x-echo-device-lease");
    expect(sh).toContain("ensure_echo_device_lease");
    expect(sh).toContain("[OK] Signed in");
    expect(sh).not.toContain("Parking permit");
    expect(sh).toContain("dood-setup.json");
    expect(sh).toContain("Gatekeeper");
    expect(sh).toContain("xattr");
    expect(sh).toContain("Collect experience data?");
    expect(sh).toContain("campus_terms");
    expect(sh).toContain("/api/doud/ux-consent");
    expect(sh).toContain("Connect (dc)");
    expect(sh).toContain("powered by ooo");
    expect(sh).not.toContain("OooConnect");
    expect(sh).not.toContain("—");
  });
});

describe("EchoSetup Mac version payload", () => {
  it("exposes Mac filename and download URL", () => {
    expect(ECHO_SETUP_VERSION).toBe("1.8.68");
    expect(echoSetupFilename("8")).toBe(`DoodSetup-v${ECHO_SETUP_VERSION}-rh8.cmd`);
    expect(echoSetupFilenameMac()).toBe(`DoodSetup-v${ECHO_SETUP_VERSION}-rh8.command`);
    const payload = echoSetupVersionPayload();
    expect(payload.plugin_marker_version).toBe("1.8.68");
    expect(payload.voice_plugin_marker_version).toBe("1.8.68");
    expect(payload.filenames.rhino8Mac).toBe(echoSetupFilenameMac());
    expect(payload.download_urls.rhino8Mac).toContain("platform=mac");
  });

  it("Mac EchoSetup verifies on-disk rhp version", () => {
    const sh = buildEchoSetupCommand("https://tryesi.com", "access-token", "refresh-token");
    expect(sh).toContain("Installed plugin version mismatch");
    expect(sh).toContain("utf-16le");
    expect(sh).not.toContain("On-disk Ooo.Rhino.rhp contains v");
    expect(sh).not.toContain("Wrote ~/.esi/");
  });

  it("Doud voice download stamps buddy voice; quiet download ships the same plugin", () => {
    const quiet = buildFullInstallScript("https://tryesi.com", "t", "8", "r");
    const voice = buildFullInstallScript("https://tryesi.com", "t", "8", "r", "voice");
    expect(quiet).toMatch(ASCII_ONLY);
    expect(voice).toMatch(ASCII_ONLY);
    expect(quiet).toContain('{"buddy":"quiet","unlock":false}');
    expect(quiet).toContain('"unlock"\\s*:\\s*true');
    expect(voice).toContain('{"buddy":"voice","unlock":true}');
    expect(voice).toContain("Doud is in this build");
    expect(voice).toContain("Privacy and security");
    expect(quiet).not.toContain("Doud is in this build");
    expect(voice).toContain("$EchoSetupVersion = '1.8.68'");
    expect(voice).toContain("$RhinoPluginMarkerVersion = '1.8.68'");
    expect(quiet).toContain("$EchoSetupVersion = '1.8.68'");
    expect(quiet).toContain("$RhinoPluginMarkerVersion = '1.8.68'");
    expect(quiet).not.toContain("rhino-beta-quiet");
    expect(voice).not.toContain("rhino-beta-quiet");
    expect(voice).toContain("$RhinoPluginChannel = 'voice'");
    expect(quiet).toContain("$RhinoPluginChannel = 'quiet'");
    expect(echoSetupFilename("8", "voice")).toBe("DoodSetup-v1.8.68-rh8-doud.cmd");
    expect(echoSetupFilenameMac("voice")).toBe("DoodSetup-v1.8.68-rh8-doud.command");
    const sh = buildEchoSetupCommand("https://tryesi.com", "t", "r", "voice");
    expect(sh).toMatch(ASCII_ONLY);
    expect(sh).toContain('{"buddy":"voice","unlock":true}');
    const cmd = buildEchoSetupCmd("https://tryesi.com", "t", "8", "r", "voice");
    expect(cmd).toContain("+ voice buddy");
    const payload = echoSetupVersionPayload();
    expect(payload.download_urls.rhino8Doud).toContain("buddy=voice");
  });

  it("resolves rhino8-mac.zip for Mac platform", () => {
    expect(parseRhinoPlatformParam("mac")).toBe("mac");
    expect(parseRhinoPlatformParam("windows")).toBe("windows");
    expect(parseRhinoPlatformParam(null)).toBe("windows");
    expect(rhinoPluginZipName("8", "mac")).toBe("rhino8-mac.zip");
    expect(rhinoPluginZipName("8", "windows")).toBe("rhino8.zip");
    expect(rhinoPluginZipName("7")).toBe("rhino7.zip");
  });

  it("quiet and voice Rhino zips are the same current plugin", () => {
    for (const name of ["rhino8.zip", "rhino7.zip", "rhino8-mac.zip"]) {
      const zip = readFileSync(join(process.cwd(), "data", "rhino-beta", name));
      const rhp = extractRhpFromZip(zip);
      expect(rhp).toBeTruthy();
      expect(readMaxSemverFromRhpBytes(rhp!)).toBe("1.8.68");
    }
  });
});

import { describe, expect, it } from "vitest";
import { buildEchoSetupCmd, buildFullInstallScript } from "@/lib/rhino/install-script";

const ASCII_ONLY = /^[\x09\x0A\x0D\x20-\x7E]*$/;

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
  });

  it("buildEchoSetupCmd succeeds and embeds base64 payload", () => {
    const cmd = buildEchoSetupCmd("https://tryesi.com", "access-token", "8", "refresh-token");
    expect(cmd).toContain("@echo off");
    expect(cmd).toMatch(/[A-Za-z0-9+/=]{80,}\s*$/);
    expect(cmd).toMatch(ASCII_ONLY);
  });
});

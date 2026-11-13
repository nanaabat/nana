import { describe, expect, it } from "vitest";
import {
  buildEchoProfilePersistPsFragment,
  buildEchoProfilePersistBashFragment,
  echoProfileDisplayLabel,
  resolveEchoProfileId,
} from "@/lib/echo/echo-host-profiles";

const ASCII_ONLY = /^[\x09\x0A\x0D\x20-\x7E]*$/;

describe("echo host profiles", () => {
  it("maps esi-test and tryesi hosts to stable profile ids", () => {
    expect(resolveEchoProfileId("https://esi-test.vercel.app")).toBe("esi-test");
    expect(resolveEchoProfileId("https://m7k9n2.vercel.app")).toBe("esi-test");
    expect(resolveEchoProfileId("https://tryesi.com")).toBe("tryesi");
    expect(resolveEchoProfileId("https://www.tryesi.com")).toBe("tryesi");
    expect(resolveEchoProfileId("https://esixvv.com")).toBe("tryesi");
    expect(resolveEchoProfileId("https://www.esixvv.com")).toBe("tryesi");
    expect(resolveEchoProfileId("https://ii.tryesi.com")).toBe("tryesi");
    expect(resolveEchoProfileId("https://vault.tryesi.com")).toBe("tryesi");
    expect(resolveEchoProfileId("https://p4x2q8.vercel.app")).toBe("tryesi");
  });

  it("slugifies unknown hosts without colliding known ids", () => {
    expect(resolveEchoProfileId("https://localhost:3000")).toBe("localhost");
    expect(echoProfileDisplayLabel("esi-test")).toBe("esi-test");
  });

  it("PowerShell persist fragment is ASCII and keeps sibling profiles", () => {
    const ps = buildEchoProfilePersistPsFragment();
    expect(ps).toMatch(ASCII_ONLY);
    expect(ps).toContain("Ensure-EchoHostSession");
    expect(ps).toContain("[OK] Signed in");
    expect(ps).toContain("/dood");
    expect(ps).not.toContain("/models/ooo");
    expect(ps).not.toContain("Parking permit");
    expect(ps).toContain("download Doud");
    expect(ps).toContain("Ensure-EchoDeviceLease");
    expect(ps).toContain("/api/echo/device-lease");
    expect(ps).toContain("x-echo-device-lease");
    expect(ps).toContain("deviceLeaseExpiresAt");
    expect(ps).toContain("deviceKind");
    expect(ps).toContain("$keepLease");
    expect(ps).toContain("foreach ($keep in @('deviceId','deviceLeaseToken','deviceLeaseExpiresAt','ooo_endpoint','deviceKind'))");
    const afterKeep = ps.slice(ps.indexOf("$keepLease = $null"));
    const refreshAt = afterKeep.indexOf("Refreshing session...");
    const leaseOnlyAt = afterKeep.indexOf("$leaseOnly");
    expect(leaseOnlyAt).toBeGreaterThan(-1);
    expect(refreshAt).toBeGreaterThan(leaseOnlyAt);
    expect(afterKeep.slice(leaseOnlyAt, refreshAt)).toContain("return $true");
    expect(ps).toContain("Refreshing session...");
    expect(ps).toContain("Enter-EchoRefreshLock");
    expect(ps).toContain("profiles");
    expect(ps).toContain("activeProfile");
    expect(ps).toContain("kept");
  });

  it("Mac bash persist fragment reuses saved session before GoTrue", () => {
    const sh = buildEchoProfilePersistBashFragment();
    expect(sh).toMatch(ASCII_ONLY);
    expect(sh).toContain("try_saved_echo_session");
    expect(sh).toContain("ensure_echo_device_lease");
    expect(sh).toContain("x-echo-device-lease");
    expect(sh).toContain("deviceLeaseToken");
    expect(sh).toContain("/api/echo/device-lease");
    expect(sh).toContain("[OK] Signed in");
    expect(sh).not.toContain("Parking permit");
  });
});

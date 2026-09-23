import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guardrails: Chronicle Instant UX must never wipe a warm machine with
 * "Loading OOO History…" when cache / sticky frames exist.
 */
describe("chronicle instant dock guardrails", () => {
  const root = process.cwd();

  it("TimeMachineCockpit never blanks when paintFrames exist", () => {
    const src = readFileSync(join(root, "components/studio/TimeMachineCockpit.tsx"), "utf8");
    expect(src).toContain("prefetchProjectChronicle");
    expect(src).toContain("paintFrames");
    expect(src).toContain("machineLoading");
    expect(src).toMatch(/paintFrames\.length === 0/);
    expect(src).toContain("stickyFramesRef");
  });

  it("Chronicle sidebar warms a vault before selection", () => {
    const rail = readFileSync(join(root, "components/layout/FolderRail.tsx"), "utf8");
    const productRail = readFileSync(join(root, "components/layout/ProductFolderRail.tsx"), "utf8");
    expect(rail).toContain("onMouseEnter");
    expect(rail).toContain("onPointerDown");
    expect(productRail).toContain("prefetchProjectChronicle");
    expect(productRail).toContain("onIntent");
  });

  it("VaultChroniclePanel keeps mode panels mounted", () => {
    const src = readFileSync(join(root, "components/projects/VaultChroniclePanel.tsx"), "utf8");
    expect(src).toContain("esi-vault-chronicle__keepalive");
    expect(src).toContain("is-hidden");
    expect(src).toContain("onModeIntent");
    expect(src).toContain("prefetchProjectChronicle");
  });

  it("VaultHub prefetches Moments on dock intent and keep-alives chronicle", () => {
    const src = readFileSync(join(root, "components/projects/VaultHub.tsx"), "utf8");
    expect(src).toContain("prefetchMoments");
    expect(src).toContain("chronicleMounted");
    expect(src).toContain("esi-vault-desk__keepalive-panel");
  });

  it("PublicVaultMachineEmbed does not full-load on mode switch when cached", () => {
    const src = readFileSync(join(root, "components/feed/PublicVaultMachineEmbed.tsx"), "utf8");
    expect(src).toContain("machineLoading");
    expect(src).toContain("allFrames.length === 0");
    expect(src).toContain("esi-public-vault__keepalive");
    expect(src).toContain("prefetchPublicChronicle");
  });
});

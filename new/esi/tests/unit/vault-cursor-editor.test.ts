import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("vault Cursor IDE editor", () => {
  const root = process.cwd();

  it("VaultHub keeps Moments/Seals in the center and opens panels in the side column", () => {
    const src = readFileSync(join(root, "components/projects/VaultHub.tsx"), "utf8");
    expect(src).toContain("esi-vault-editor-tabs");
    expect(src).toContain('aria-label="Open tabs"');
    expect(src).toContain("activateProcess");
    expect(src).toContain("openScreen");
    expect(src).toContain("MOMENTS_TAB");
    expect(src).toContain("SEALS_TAB");
    expect(src).toContain("esi-vault-details__screen");
    expect(src).toContain("is-screen-open");
    expect(src).toContain("visitedScreens");
    expect(src).toContain("VaultReviewsPanel");
    expect(src).toContain("VaultChecksPanel");
    expect(src).toContain("VaultPinupProgressPanel");
    expect(src).not.toContain("esi-vault-details__body--split");
    expect(src).not.toContain("setExperienceOpen");
  });

  it("VaultHub flips Moments and Seals on the center screen with visibility and Share", () => {
    const src = readFileSync(join(root, "components/projects/VaultHub.tsx"), "utf8");
    expect(src).toContain("esi-vault-editor__chrome");
    expect(src).toContain("esi-vault-editor__flip");
    expect(src).toContain('aria-label="Flip Moments or Seals"');
    expect(src).toContain("goChronicleView(\"moments\")");
    expect(src).toContain("goChronicleView(\"seals\")");
    expect(src).toContain("VaultVisibilityControl");
    expect(src).toContain("copyPublicLink");
    expect(src).toMatch(/>\s*\{linkCopied \? "Copied" : "Share"\}\s*</);
  });

  it("VaultDetailsSidePanel lists Open Tabs and opens Hours/Checks/PinUps on the side", () => {
    const src = readFileSync(
      join(root, "components/projects/VaultDetailsSidePanel.tsx"),
      "utf8",
    );
    expect(src).toContain("Open Tabs");
    expect(src).toContain("onOpenScreen");
    expect(src).toContain("office_hours");
    expect(src).toContain("checks");
    expect(src).toContain("pinups");
    expect(src).toContain("Browser");
    expect(src).toContain("Terminal");
    expect(src).toContain("Files");
    expect(src).toContain("esi-vault-side__row--work");
  });

  it("VaultChroniclePanel uses a time-machine screen for Moments and Seals, not a stills gallery", () => {
    const src = readFileSync(join(root, "components/projects/VaultChroniclePanel.tsx"), "utf8");
    expect(src).toContain("esi-vault-editor__bubble");
    expect(src).toContain("ChronicleMachineDisplay");
    expect(src).toContain("VaultExperiencePortal");
    expect(src).toContain("onHistoryModeChange");
    expect(src).toMatch(/viewMode === "moments"/);
    expect(src).toMatch(/viewMode === "seals"/);
    expect(src).not.toContain("esi-vault-editor-split");
    // Gallery is not the Moments/Seals primary UI
    const momentsBlock = src.slice(
      src.indexOf('data-view="moments"'),
      src.indexOf('data-view="seal3d"') > 0
        ? src.indexOf('data-view="seal3d"')
        : src.length,
    );
    expect(momentsBlock).toContain("esi-vault-editor__bubble");
    expect(momentsBlock).toContain("ChronicleMachineDisplay");
    expect(momentsBlock).not.toContain("VaultChronicleStillsGrid");
  });

  it("VaultHub keeps Moments/Seals search off the main page", () => {
    const src = readFileSync(join(root, "components/projects/VaultHub.tsx"), "utf8");
    expect(src).toContain("esi-vault-details__search-wrap--side");
    expect(src).toContain("showVaultSearch");
    // Search lives inside the side screen page, not above the Moments screen
    const mainBeforeScreen = src.slice(0, src.indexOf("pageOpen && screenId"));
    expect(mainBeforeScreen).not.toContain("Search OH #, Checks, Crit, Pinup");
  });

  it("Vault folder rail opens Moments and Seals as explorer files", () => {
    const src = readFileSync(join(root, "components/layout/VaultFolderRail.tsx"), "utf8");
    expect(src).toContain('label: "Moments"');
    expect(src).toContain('label: "Seals"');
    expect(src).toContain("view=moments");
    expect(src).toContain("view=seals");
  });

  it("vault-hub CSS matches the vault-home feed column width (52rem)", () => {
    const css = readFileSync(join(root, "app/vault-hub.css"), "utf8");
    expect(css).toContain("max-width: 52rem");
    expect(css).toContain("Match .esi-vaurs vault-home feed column");
    expect(css).toContain("margin-inline: auto");
    expect(css).toContain("esi-vault-editor__bubble");
    expect(css).toContain("esi-vault-editor__chrome");
    expect(css).toContain("esi-vault-editor__flip");
    expect(css).toContain("font-size: 1.25rem");
    expect(css).toContain("font-size: 0.8125rem");
    expect(css).not.toContain("#7c6cf0");
    // Center screen must not stay on the old skinny bubble cap
    const bubbleBlock = css.slice(
      css.indexOf(".esi-vault-editor__stills,"),
      css.indexOf("/* Compact chrome on the same column"),
    );
    expect(bubbleBlock).toContain("max-width: 52rem");
    expect(bubbleBlock).not.toContain("max-width: 40rem");
  });
});

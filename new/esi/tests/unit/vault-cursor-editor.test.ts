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

  it("VaultChroniclePanel lists Moments and Seals as the editor file; CAD portals to the right screen", () => {
    const src = readFileSync(join(root, "components/projects/VaultChroniclePanel.tsx"), "utf8");
    expect(src).toContain("esi-vault-editor__stills");
    expect(src).toContain("VaultExperiencePortal");
    expect(src).toContain("VaultChronicleStillsGrid");
    expect(src).not.toContain("esi-vault-editor-split");
    expect(src).toMatch(/viewMode === "moments"/);
    expect(src).toMatch(/viewMode === "seals"/);
  });

  it("Vault folder rail opens Moments and Seals as explorer files", () => {
    const src = readFileSync(join(root, "components/layout/VaultFolderRail.tsx"), "utf8");
    expect(src).toContain('label: "Moments"');
    expect(src).toContain('label: "Seals"');
    expect(src).toContain("view=moments");
    expect(src).toContain("view=seals");
  });

  it("vault-hub CSS centers the Moments column and drops side dividers", () => {
    const css = readFileSync(join(root, "app/vault-hub.css"), "utf8");
    expect(css).toContain("max-width: 40rem");
    expect(css).toContain("margin-inline: auto");
    expect(css).toContain("font-size: 1.25rem");
    expect(css).toContain("font-size: 0.8125rem");
    expect(css).not.toContain("#7c6cf0");
  });
});

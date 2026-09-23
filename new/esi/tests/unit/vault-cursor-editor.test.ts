import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("vault Cursor IDE editor", () => {
  const root = process.cwd();

  it("VaultHub always paints editor tabs and Open tabs switch the editor", () => {
    const src = readFileSync(join(root, "components/projects/VaultHub.tsx"), "utf8");
    expect(src).toContain("esi-vault-editor-tabs");
    expect(src).toContain('aria-label="Open tabs"');
    expect(src).toContain("activateProcess");
    expect(src).toContain("chronicleActive");
    expect(src).toContain("MOMENTS_TAB");
    expect(src).toContain("SEALS_TAB");
    expect(src).toContain("setExperienceOpen");
    expect(src).toContain("Experience");
    expect(src).not.toContain("esi-vault-details__body--split");
  });

  it("VaultChroniclePanel lists Moments and Seals as the editor file; CAD is a closable third screen", () => {
    const src = readFileSync(join(root, "components/projects/VaultChroniclePanel.tsx"), "utf8");
    expect(src).toContain("esi-vault-editor-split");
    expect(src).toContain("esi-vault-editor__preview");
    expect(src).toContain("esi-vault-editor__stills");
    expect(src).toContain('preview", "experience"');
    expect(src).toContain("Open experience");
    expect(src).toContain("Close experience");
    expect(src).toContain("VaultChronicleStillsGrid");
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
});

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

  it("VaultHub opens side pages as tabs in a wide right column (Cursor image 3)", () => {
    const src = readFileSync(join(root, "components/projects/VaultHub.tsx"), "utf8");
    expect(src).toContain("esi-vault-details__screen-tabs");
    expect(src).toContain("esi-vault-details__screen-tab-x");
    expect(src).toContain("esi-vault-details__screen-add");
    expect(src).toContain("esi-vault-details__screen-collapse");
    expect(src).toContain("is-screen-open is-wide-open");
    expect(src).toContain("sideTabs");
    expect(src).toContain("closeSideTab");
    expect(src).toContain("collapseSidePanel");
    expect(src).toContain("sidePickerOpen");
    expect(src).toContain("readStoredSideTabs");
    expect(src).toContain("esi-vault-details__screen-search");
    expect(src).toContain('url.searchParams.set("screen", id)');
    // Closing the last tab collapses back to the Open Tabs column.
    expect(src).toMatch(/if \(next\.length === 0\) \{\s*openScreen\(null\);/);
    // No layout toggle chip in the editor header; vault name is plain text.
    expect(src).not.toContain("esi-vault-layout-toggle");
    expect(src).not.toContain("esi-vault-details__screen-heading");
    expect(src).not.toContain("esi-vault-details__screen-lead");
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

  it("VaultChroniclePanel uses a quiet time-machine screen for Moments and Seals", () => {
    const src = readFileSync(join(root, "components/projects/VaultChroniclePanel.tsx"), "utf8");
    expect(src).toContain("esi-vault-editor__bubble");
    expect(src).toContain("ChronicleMachineDisplay");
    expect(src).toContain("quietChrome");
    expect(src).toContain("VaultExperiencePortal");
    expect(src).toContain("onHistoryModeChange");
    expect(src).toMatch(/viewMode === "moments"/);
    expect(src).toMatch(/viewMode === "seals"/);
    expect(src).not.toContain("esi-vault-editor-split");
    const momentsBlock = src.slice(
      src.indexOf('data-view="moments"'),
      src.indexOf('data-view="seal3d"') > 0
        ? src.indexOf('data-view="seal3d"')
        : src.length,
    );
    expect(momentsBlock).toContain("esi-vault-editor__bubble");
    expect(momentsBlock).toContain("ChronicleMachineDisplay");
    expect(momentsBlock).toContain("quietChrome");
    expect(momentsBlock).toContain('syncSharedIndex={viewMode === "moments"}');
    expect(momentsBlock).not.toContain("VaultChronicleStillsGrid");
    expect(src).toContain('syncSharedIndex={viewMode === "seals"}');
    expect(src).toContain("syncSharedIndex={false}");
  });

  it("ChronicleMachineDisplay quietChrome hides the icon dock and keeps Download", () => {
    const src = readFileSync(
      join(root, "components/chronicle/ChronicleMachineDisplay.tsx"),
      "utf8",
    );
    expect(src).toContain("quietChrome");
    expect(src).toContain("esi-tm-machine--quiet");
    expect(src).toContain("esi-tm-machine__quiet-dl");
    expect(src).toContain("esi-tm-machine__readout--quiet");
    expect(src).toMatch(/quietChrome \? \(/);
    expect(src).toContain("frame.sealNote && frame.isSealTip && !quietChrome");
    expect(src).toContain("if (!syncSharedIndex) return;");
    expect(src).toContain("esi-tm-machine__stage-switch");
    expect(src).toMatch(/>\s*Still\s*</);
    expect(src).toMatch(/>\s*3D\s*</);
    expect(src).toContain("function HeldStill");
    expect(src).toContain("ChronicleOrbitPreview");
    expect(src).toContain('surface === "model" && previewSrc');
    expect(src).toContain('<div className="esi-tm-machine__screen">');
  });

  it("ChronicleMachineDisplay quiet screen: black field fallback is one dim line, no branch chips", () => {
    const src = readFileSync(
      join(root, "components/chronicle/ChronicleMachineDisplay.tsx"),
      "utf8",
    );
    expect(src).toContain("esi-tm-machine__project-file--quiet");
    expect(src).toContain("esi-tm-machine__quiet-title");
    expect(src).toContain("quiet={quietChrome}");
    expect(src).toContain("branches.length > 1 && onBranchChange && !quietChrome");
  });

  it("VaultHub keeps Moments/Seals search off the main page", () => {
    const src = readFileSync(join(root, "components/projects/VaultHub.tsx"), "utf8");
    expect(src).not.toContain("Search OH #, Checks, Crit, Pinup");
    expect(src).not.toContain("esi-vault-details__search-wrap--side");
    const mainBeforeScreen = src.slice(0, src.indexOf("pageOpen && screenId"));
    expect(mainBeforeScreen).not.toContain('type="search"');
  });

  it("Vault folder rail opens Moments and Seals as explorer files", () => {
    const src = readFileSync(join(root, "components/layout/VaultFolderRail.tsx"), "utf8");
    expect(src).toContain('label: "Moments"');
    expect(src).toContain('label: "Seals"');
    expect(src).toContain("view=moments");
    expect(src).toContain("view=seals");
    expect(src).toContain("sheetRailLabel");
    expect(src).toContain("/sheets");
    expect(src).toContain("pickSheetRailKey");
  });

  it("vault-hub CSS matches the vault-home feed column width and quiet center", () => {
    const css = readFileSync(join(root, "app/vault-hub.css"), "utf8");
    expect(css).toContain("max-width: 52rem");
    expect(css).toContain("Match .esi-vaurs vault-home feed column");
    expect(css).toContain("margin-inline: auto");
    expect(css).toContain("esi-vault-editor__bubble");
    expect(css).toContain("esi-vault-editor__chrome");
    expect(css).toContain("esi-vault-editor__flip");
    expect(css).toContain("font-size: 1.25rem");
    expect(css).toContain("font-size: 0.8125rem");
    expect(css).toContain("esi-tm-machine--quiet");
    expect(css).toContain("esi-tm-machine__quiet-dl");
    expect(css).toContain("border-radius: 0.875rem");
    expect(css).not.toContain("#7c6cf0");
    const bubbleBlock = css.slice(
      css.indexOf(".esi-vault-editor__stills,"),
      css.indexOf("/* Compact chrome on the same column"),
    );
    expect(bubbleBlock).toContain("max-width: 52rem");
    expect(bubbleBlock).not.toContain("max-width: 40rem");
    expect(css).toContain(
      ".esi-vault-details--cursor .esi-vault-editor__bubble .esi-tm-machine__action-dock",
    );
    expect(css).toMatch(
      /\.esi-vault-details--cursor \.esi-vault-editor__bubble \.esi-tm-machine__action-dock \{[\s\S]*?display: none !important/,
    );
    const finalVaultCenter = css.slice(css.indexOf("Final vault-details center"));
    expect(finalVaultCenter).toContain(
      ".esi-vault-details.esi-vault-details--cursor",
    );
    expect(finalVaultCenter).toContain("> .esi-tm-machine.esi-tm-machine--quiet");
    expect(finalVaultCenter).toContain("max-width: 52rem");
    expect(finalVaultCenter).toContain("border-radius: 0.875rem");
    expect(finalVaultCenter).toContain("flex-wrap: nowrap");
    expect(finalVaultCenter).toContain(".esi-tm-machine__action-dock");
    // Black viewport field (screen, not themed ink), 72x44 thumbs, accent ring.
    expect(finalVaultCenter).toContain("background: #000");
    expect(finalVaultCenter).toContain(".esi-tm-machine__branch-tabs");
    expect(finalVaultCenter).toContain(".esi-tm-machine__progress");
    expect(finalVaultCenter).toContain("esi-tm-machine__project-file--quiet");
    expect(finalVaultCenter).toContain("esi-tm-machine__quiet-title");
    expect(finalVaultCenter).toContain("width: 4.5rem");
    expect(finalVaultCenter).toContain("height: 2.75rem");
    expect(finalVaultCenter).toContain("box-shadow: 0 0 0 1.5px var(--esi-accent)");
    expect(finalVaultCenter).not.toContain("\u2014");
  });

  it("vault-hub CSS widens the right column to half and styles the side tab bar", () => {
    const css = readFileSync(join(root, "app/vault-hub.css"), "utf8");
    expect(css).toContain(".esi-vault-details--cursor.is-screen-open.is-wide-open");
    expect(css).toMatch(
      /\.esi-vault-details--cursor\.is-screen-open\.is-wide-open \{\s*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);/,
    );
    expect(css).toContain(".esi-vault-details__screen-tabs {");
    expect(css).toContain(".esi-vault-details__screen-tab.is-active::after");
    expect(css).toContain(".esi-vault-details__screen-tab-x");
    expect(css).toContain(".esi-vault-details__screen-add");
    expect(css).toContain(".esi-vault-details__screen-collapse");
    expect(css).toContain(".esi-vault-details__screen-search input");
    // Narrow Open Tabs column is ~15rem with 24px rows.
    expect(css).toMatch(/\.esi-vault-details--cursor \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) 15rem;/);
    expect(css).toMatch(/\.esi-vault-side__row \{[\s\S]*?height: 1\.5rem;/);
    // Left rail rules are scoped to the vault-detail shell only.
    expect(css).toContain(".esi-workspace--vault-detail .esi-workspace__rail--folder .esi-workspace__rail-link {");
    expect(css).not.toContain("esi-vault-layout-toggle {");
  });

  it("final Time Machine CSS owns the quiet vault center after shared cockpit styles", () => {
    const layout = readFileSync(join(root, "app/(app)/layout.tsx"), "utf8");
    const vaultImport = layout.indexOf('import "../vault-hub.css"');
    const chronoImport = layout.indexOf('import "../time-machine-chrono.css"');
    expect(vaultImport).toBeGreaterThanOrEqual(0);
    expect(chronoImport).toBeGreaterThan(vaultImport);

    const css = readFileSync(join(root, "app/time-machine-chrono.css"), "utf8");
    const quietBlock = css.slice(css.indexOf("Vault details quiet center"));
    expect(quietBlock).toContain("> .esi-tm-machine--quiet");
    expect(quietBlock).toContain("max-width: 52rem");
    expect(quietBlock).toContain("border-radius: 0.875rem");
    expect(quietBlock).toContain("background: #000");
    expect(quietBlock).toContain(".esi-tm-machine__branch-tabs");
    expect(quietBlock).toContain(".esi-tm-machine__progress");
    expect(quietBlock).toContain("flex-wrap: nowrap");
    expect(quietBlock).toContain(".esi-tm-machine__action-dock");
    expect(quietBlock).toContain("display: none !important");
    expect(quietBlock).toContain("animation: none");
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import {
  FORK_ICON_INNER,
  ZIP_ICON_INNER,
  FORK_ZIP_VIEWBOX,
} from "@/lib/icons/fork-zip";

const DESKTOP_ICONS = path.resolve(
  __dirname,
  "../../new/desktop/src/renderer/icons-fork-zip.js",
);

describe("Fork / Zip icons (web + Desk parity)", () => {
  it("keeps Desk icon module on disk", () => {
    expect(existsSync(DESKTOP_ICONS)).toBe(true);
  });

  it("matches Desk path data to web canonical geometry", () => {
    const desk = readFileSync(DESKTOP_ICONS, "utf8");
    expect(desk).toContain(FORK_ZIP_VIEWBOX);
    expect(desk).toContain('d="M6 8.25v7.5M18 8.25v1.5A5.25 5.25 0 0 1 12.75 15H6"');
    expect(desk).toContain('d="M8 4v7.5L12 15l4-3.5V4"');
    expect(desk).toContain('cx="12" cy="20.25" r="1.35"');
    // Compact strings omit whitespace; ensure core circles exist.
    expect(desk).toContain('cx="6" cy="6" r="2.25"');
    expect(desk).toContain('cx="18" cy="6" r="2.25"');
    expect(desk).toContain('cx="6" cy="18" r="2.25"');
    expect(FORK_ICON_INNER).toContain("M6 8.25v7.5");
    expect(ZIP_ICON_INNER).toContain("M8 4v7.5L12 15");
  });

  it("wires Desk composer Zip and fork modal icons", () => {
    const html = readFileSync(
      path.resolve(__dirname, "../../new/desktop/src/renderer/index.html"),
      "utf8",
    );
    expect(html).toContain("icons-fork-zip.js");
    expect(html).toContain('id="btnGosZip"');
    expect(html).toContain("esi-icon--zip");
    expect(html).toContain("esi-icon--fork");
    expect(html).toContain('id="vaultForkZipBtn"');
    expect(html).toContain('id="vaultForkSubmitBtn"');
  });
});

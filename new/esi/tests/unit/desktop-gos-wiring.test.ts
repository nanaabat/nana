import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Desk (Electron) lives at new/desktop under this package.
 * Keep CI cheap: assert GOS wiring files and package scripts exist.
 * Full NSIS packaging: cd new/desktop && npm run build:win
 */
const DESKTOP_ROOT = path.resolve(__dirname, "../../new/desktop");

function readDesktop(rel: string): string {
  return readFileSync(path.join(DESKTOP_ROOT, rel), "utf8");
}

describe("Desk GOS wiring", () => {
  it("keeps critical Desk paths on disk", () => {
    const required = [
      "package.json",
      "electron-builder.config.cjs",
      "src/main/main.js",
      "src/renderer/preload.js",
      "src/renderer/gos-client.js",
      "src/renderer/renderer.js",
      "src/renderer/index.html",
    ];
    for (const rel of required) {
      expect(existsSync(path.join(DESKTOP_ROOT, rel)), `missing ${rel}`).toBe(true);
    }
  });

  it("exposes package scripts for build and smoke", () => {
    const pkg = JSON.parse(readDesktop("package.json")) as {
      scripts?: Record<string, string>;
    };
    expect(pkg.scripts?.dev).toBeTruthy();
    expect(pkg.scripts?.["build:win"]).toContain("electron-builder");
    expect(pkg.scripts?.["test:smoke"]).toBeTruthy();
  });

  it("wires gos-client into the renderer shell", () => {
    const html = readDesktop("src/renderer/index.html");
    expect(html).toContain("gos-client.js");

    const gos = readDesktop("src/renderer/gos-client.js");
    expect(gos).toContain("sealSheet");
    expect(gos).toContain("zipSheet");
    expect(gos).toContain("pullSheet");
    expect(gos).toContain("pullVault");
    expect(gos).toContain("sealVault");
    expect(gos).toContain("listTips");
    expect(gos).toContain("EsiGos");
    expect(gos).toContain("/api/gos/");
    expect(gos).toContain("/api/gos/zip");
    expect(gos).toContain("parent_moment_id");
    expect(gos).toContain("lane_key");
  });

  it("wires Pull vault / Seal vault / Zip in the composer shell", () => {
    const html = readDesktop("src/renderer/index.html");
    expect(html).toContain("btnGosPullVault");
    expect(html).toContain("btnGosSealVault");
    expect(html).toContain("btnGosZip");
    expect(html).toContain("icons-fork-zip.js");
    expect(html).toContain("esi-icon--zip");
    const renderer = readDesktop("src/renderer/renderer.js");
    expect(renderer).toContain("handleGosPullVault");
    expect(renderer).toContain("handleGosSealVault");
    expect(renderer).toContain("handleGosZip");
    expect(renderer).toContain("ensureGosBindInFolder");
    expect(renderer).toContain("EsiForkZipIcons");
  });

  it("exposes writeBinaryFileInFolder for GOS pull", () => {
    const preload = readDesktop("src/renderer/preload.js");
    expect(preload).toContain("writeBinaryFileInFolder");
    expect(preload).toContain("esiDesktop.writeBinaryFileInFolder");

    const main = readDesktop("src/main/main.js");
    expect(main).toContain("esiDesktop.writeBinaryFileInFolder");

    const renderer = readDesktop("src/renderer/renderer.js");
    expect(renderer).toContain("EsiGos");
    expect(renderer).toContain("writeBinaryFileInFolder");
  });
});

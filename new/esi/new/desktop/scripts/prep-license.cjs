/**
 * Writes build/license-installer.txt for the NSIS license page so users see which
 * CPU architecture this .exe targets (x64 vs ia32) before accepting terms.
 *
 * Text is UTF-8 with BOM so NSIS / MUI2 shows em dashes and quotes correctly on Windows.
 * Shared copy lives in ../../lib/legal/installer-license.json (keep in sync with /legal pages).
 *
 * Set ESI_WIN_INSTALLER_ARCH=x64 | ia32 | arm64 (defaults to x64).
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "build", "license-installer.txt");
const SHARED = path.join(ROOT, "..", "..", "lib", "legal", "installer-license.json");

const arch = (process.env.ESI_WIN_INSTALLER_ARCH || "x64").toLowerCase();
const lines = {
  x64: {
    title: "64-bit (x64)",
    body:
      "This installer is for Windows on x64 (AMD64) processors - the standard for almost all Windows 10 and Windows 11 PCs.",
    wrong:
      "If Windows shows a 32-bit operating system under Settings - System - About, do NOT use this installer; use the separate 32-bit (ia32) build instead.",
  },
  ia32: {
    title: "32-bit (x86 / ia32)",
    body:
      "This installer is for PCs that run 32-bit Windows only. Most modern PCs use 64-bit Windows and should use the x64 installer instead.",
    wrong:
      "If your System type is 64-bit, cancel and download the x64 installer - installing the wrong architecture can fail or behave unpredictably.",
  },
  arm64: {
    title: "ARM64",
    body: "This installer is for Windows on ARM64 (Snapdragon and similar).",
    wrong: "If you are on an Intel/AMD PC, use the x64 installer instead.",
  },
};

const pick = lines[arch] ?? lines.x64;

const UTF8_BOM = "\uFEFF";

function loadShared() {
  try {
    const raw = fs.readFileSync(SHARED, "utf8");
    return JSON.parse(raw);
  } catch (e) {
    console.warn("[prep-license] Could not read shared JSON, using fallback:", e.message);
    return null;
  }
}

function buildPlainText(shared) {
  const parts = [];

  parts.push(`${shared?.productName ?? "Esi Desktop"} - Windows setup`);
  parts.push("");
  parts.push("=====================================");
  parts.push(`  THIS PACKAGE IS FOR: ${pick.title}`);
  parts.push("=====================================");
  parts.push("");
  parts.push(pick.body);
  parts.push("");
  parts.push(pick.wrong);
  parts.push("");
  parts.push('How to check: Start - Settings - System - About - look for "System type".');
  parts.push("");
  parts.push("---");
  parts.push("");

  if (shared?.intro) {
    parts.push(shared.intro);
    parts.push("");
  }
  if (shared?.termsLine) {
    parts.push(shared.termsLine);
    parts.push("");
  }

  if (Array.isArray(shared?.sections)) {
    for (const s of shared.sections) {
      if (s?.title) parts.push(s.title);
      if (s?.body) {
        parts.push(s.body);
        parts.push("");
      }
    }
  }

  if (shared?.copyright) {
    parts.push(shared.copyright);
  } else {
    parts.push("Copyright (c) Aba, Inc. All rights reserved.");
  }

  return parts.join("\r\n");
}

const shared = loadShared();
const text = buildPlainText(shared);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, UTF8_BOM + text.replace(/\r?\n/g, "\r\n"), "utf8");
console.log("[prep-license] Wrote", path.relative(ROOT, OUT), `(${arch})`);

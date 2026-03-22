/**
 * Writes build/license-installer.txt for the NSIS license page so users see which
 * CPU architecture this .exe targets (x64 vs ia32) before accepting terms.
 *
 * Set ESI_WIN_INSTALLER_ARCH=x64 | ia32 | arm64 (defaults to x64).
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "build", "license-installer.txt");

const arch = (process.env.ESI_WIN_INSTALLER_ARCH || "x64").toLowerCase();
const lines = {
  x64: {
    title: "64-bit (x64)",
    body:
      "This installer is for Windows on x64 (AMD64) processors — the standard for almost all Windows 10 and Windows 11 PCs.",
    wrong:
      "If Windows shows a 32-bit operating system under Settings → System → About, do NOT use this installer; use the separate 32-bit (ia32) build instead.",
  },
  ia32: {
    title: "32-bit (x86 / ia32)",
    body:
      "This installer is only for PCs that run 32-bit Windows. Most modern PCs use 64-bit Windows and should use the x64 installer instead.",
    wrong:
      "If your System type is 64-bit, cancel and download the x64 installer — installing the wrong architecture can fail or behave unpredictably.",
  },
  arm64: {
    title: "ARM64",
    body: "This installer is for Windows on ARM64 (Snapdragon and similar).",
    wrong: "If you are on an Intel/AMD PC, use the x64 installer instead.",
  },
};

const pick = lines[arch] ?? lines.x64;

const text = `Esi Desktop — Windows setup

══════════════════════════════════════
  THIS PACKAGE IS FOR: ${pick.title}
══════════════════════════════════════

${pick.body}

${pick.wrong}

How to check: Start → Settings → System → About → look for "System type".

---

License (placeholder — replace with your legal text before production release)

Copyright (c) Aba, Inc. All rights reserved.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, text.replace(/\r?\n/g, "\r\n"), "utf8");
console.log("[prep-license] Wrote", path.relative(ROOT, OUT), `(${arch})`);

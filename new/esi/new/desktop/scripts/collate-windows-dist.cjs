/**
 * Merges dist-x64/ and dist-ia32/ into dist/ so a single folder holds both installers
 * (electron-builder cannot emit both arches into one directory without overwriting win-unpacked).
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "dist");
const SOURCES = [
  { dir: path.join(ROOT, "dist-x64"), label: "x64" },
  { dir: path.join(ROOT, "dist-ia32"), label: "ia32" },
];

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function main() {
  let copied = 0;
  fs.mkdirSync(OUT, { recursive: true });

  for (const { dir, label } of SOURCES) {
    if (!fs.existsSync(dir)) {
      throw new Error(
        `[collate-windows-dist] Missing ${label} output directory: ${dir}\n` +
          `Run build:win:x64 and build:win:ia32 first.`
      );
    }
    const walk = (rel = "") => {
      const abs = path.join(dir, rel);
      const st = fs.statSync(abs);
      if (st.isDirectory()) {
        for (const name of fs.readdirSync(abs)) {
          walk(path.join(rel, name));
        }
        return;
      }
      const relPath = rel.replace(/\\/g, "/");
      const dest = path.join(OUT, relPath);
      copyFile(abs, dest);
      copied += 1;
    };
    walk();
  }

  console.log(`[collate-windows-dist] Merged into ${path.relative(ROOT, OUT)} (${copied} files).`);
}

main();

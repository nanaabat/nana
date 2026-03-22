/**
 * Rasterizes build/icon.svg into build/icon.png (512) and build/icon.ico (multi-size).
 * Run before `electron-builder` so the NSIS installer uses a branded icon instead of the default.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const toIco = require("to-ico");

const ROOT = path.join(__dirname, "..");
const BUILD = path.join(ROOT, "build");
const SVG = path.join(BUILD, "icon.svg");

async function main() {
  if (!fs.existsSync(SVG)) {
    console.error("[generate-windows-icons] Missing", SVG);
    process.exit(1);
  }
  fs.mkdirSync(BUILD, { recursive: true });
  const svg = fs.readFileSync(SVG);

  const png512 = path.join(BUILD, "icon.png");
  await sharp(svg).resize(512, 512).png().toFile(png512);
  console.log("[generate-windows-icons] Wrote", path.relative(ROOT, png512));

  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngBuffers = await Promise.all(
    sizes.map((s) => sharp(svg).resize(s, s).png().toBuffer())
  );
  const ico = await toIco(pngBuffers);
  const icoPath = path.join(BUILD, "icon.ico");
  fs.writeFileSync(icoPath, ico);
  console.log("[generate-windows-icons] Wrote", path.relative(ROOT, icoPath));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/**
 * Builds build/icon.png (512) and build/icon.ico (multi-size) for electron-builder.
 *
 * Prefers build/icon-source.png (3D dial marketing render) when present;
 * otherwise rasterizes build/icon.svg (flat dial on dark squircle).
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const toIco = require("to-ico");

const ROOT = path.join(__dirname, "..");
const BUILD = path.join(ROOT, "build");
const SVG = path.join(BUILD, "icon.svg");
const SOURCE_PNG = path.join(BUILD, "icon-source.png");

async function main() {
  fs.mkdirSync(BUILD, { recursive: true });

  let source;
  if (fs.existsSync(SOURCE_PNG)) {
    source = sharp(SOURCE_PNG).resize(512, 512, { fit: "cover" });
    console.log("[generate-windows-icons] Using", path.relative(ROOT, SOURCE_PNG));
  } else if (fs.existsSync(SVG)) {
    source = sharp(fs.readFileSync(SVG));
    console.log("[generate-windows-icons] Using", path.relative(ROOT, SVG));
  } else {
    console.error("[generate-windows-icons] Missing", SOURCE_PNG, "or", SVG);
    process.exit(1);
  }

  const png512 = path.join(BUILD, "icon.png");
  await source.clone().resize(512, 512).png().toFile(png512);
  console.log("[generate-windows-icons] Wrote", path.relative(ROOT, png512));

  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngBuffers = await Promise.all(
    sizes.map((s) => source.clone().resize(s, s).png().toBuffer())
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

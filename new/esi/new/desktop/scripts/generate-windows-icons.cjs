/**
 * Builds build/icon.png (512) and build/icon.ico (multi-size) for electron-builder.
 *
 * Prefers build/icon-source.png when it is a real PNG (not JPEG mislabeled as .png).
 * Falls back to ../../public/icon.png, then build/icon.svg.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const toIco = require("to-ico");

const ROOT = path.join(__dirname, "..");
const BUILD = path.join(ROOT, "build");
const SVG = path.join(BUILD, "icon.svg");
const SOURCE_PNG = path.join(BUILD, "icon-source.png");
const WEB_ICON = path.join(ROOT, "..", "..", "public", "icon.png");

function isJpegMagic(buf) {
  return Buffer.isBuffer(buf) && buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isPngMagic(buf) {
  return (
    Buffer.isBuffer(buf) &&
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  );
}

async function loadSource() {
  const candidates = [
    { file: SOURCE_PNG, label: "build/icon-source.png", rewriteSource: false },
    { file: WEB_ICON, label: "public/icon.png", rewriteSource: true },
  ];

  for (const { file, label, rewriteSource } of candidates) {
    if (!fs.existsSync(file)) continue;
    const head = Buffer.alloc(16);
    const fd = fs.openSync(file, "r");
    try {
      fs.readSync(fd, head, 0, 16, 0);
    } finally {
      fs.closeSync(fd);
    }
    if (isJpegMagic(head)) {
      console.warn(
        `[generate-windows-icons] Skipping ${label}: JPEG bytes with image extension (causes glitchy NSIS icons).`
      );
      continue;
    }
    if (!isPngMagic(head) && path.extname(file).toLowerCase() === ".png") {
      console.warn(`[generate-windows-icons] Skipping ${label}: not a PNG.`);
      continue;
    }
    console.log("[generate-windows-icons] Using", label);
    return {
      // Contain + transparent pad keeps the isometric E without a solid plate.
      image: sharp(file)
        .ensureAlpha()
        .resize(512, 512, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        }),
      rewriteSource,
    };
  }

  if (fs.existsSync(SVG)) {
    console.log("[generate-windows-icons] Using build/icon.svg");
    return {
      image: sharp(fs.readFileSync(SVG))
        .ensureAlpha()
        .resize(512, 512, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        }),
      rewriteSource: true,
    };
  }

  console.error("[generate-windows-icons] Missing a valid icon source (PNG or SVG).");
  process.exit(1);
}

async function main() {
  fs.mkdirSync(BUILD, { recursive: true });

  const { image: source, rewriteSource } = await loadSource();

  const png512 = path.join(BUILD, "icon.png");
  await source.clone().resize(512, 512).png().toFile(png512);
  console.log("[generate-windows-icons] Wrote", path.relative(ROOT, png512));

  if (rewriteSource) {
    // Persist a real PNG source so CI/local builds never reintroduce JPEG-as-PNG.
    await source.clone().resize(1024, 1024).png().toFile(SOURCE_PNG);
    console.log("[generate-windows-icons] Wrote", path.relative(ROOT, SOURCE_PNG));
  }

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

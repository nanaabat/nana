import fs from "node:fs";
import path from "node:path";
import { GOS_CLI_ZIP_FILENAME } from "@/lib/constants/gos";

export { GOS_CLI_ZIP_FILENAME };

type BundleFile = { name: string; data: Buffer };

function crcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = crcTable();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/** ZIP with STORE (no compression). Enough for a tiny CLI package. */
export function zipStore(files: BundleFile[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const crc = crc32(file.data);
    const size = file.data.length;

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8); // STORE
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(size, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, file.data);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(size, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centralParts.push(central);

    offset += local.length + file.data.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDir.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, end]);
}

function resolveCliRoot(): string {
  const candidates = [
    path.join(process.cwd(), "packages", "gos-cli"),
    path.join(process.cwd(), "new", "esi", "packages", "gos-cli"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "bin", "gos.js"))) return dir;
  }
  throw new Error("gos_cli_bundle_missing");
}

/** Files shipped in esi-gos-cli.zip (paths relative to zip root `gos-cli/`). */
export function listGosCliBundleFiles(): BundleFile[] {
  const root = resolveCliRoot();
  const relFiles = [
    "package.json",
    "README.md",
    "bin/gos.js",
    "lib/local-history.js",
  ];
  const out: BundleFile[] = [];
  for (const rel of relFiles) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`gos_cli_missing_file:${rel}`);
    }
    out.push({
      name: `gos-cli/${rel.replace(/\\/g, "/")}`,
      data: fs.readFileSync(abs),
    });
  }
  return out;
}

export function buildGosCliZip(): { zip: Buffer; version: string } {
  const files = listGosCliBundleFiles();
  const pkgPath = files.find((f) => f.name === "gos-cli/package.json");
  let version = "0.1.0";
  if (pkgPath) {
    try {
      version = String(JSON.parse(pkgPath.data.toString("utf8")).version || version);
    } catch {
      // keep default
    }
  }
  return { zip: zipStore(files), version };
}

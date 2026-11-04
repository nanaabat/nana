import { fetchIllustratorPlugin } from "@/lib/illustrator/plugin-release";
import { fetchRhinoPluginZip } from "@/lib/rhino/plugin-release";

/** Public YC reviewer download. Installer zips only. No session and no config. */
export const YC_DOUD_DOWNLOAD_PATH = "/api/yc/doud/download";

export const YC_DOUD_BUNDLE_FILENAME = "Doud-Rhino-and-Illustrator.zip";

export const YC_DOUD_RHINO_ENTRY = "Doud-Rhino-8-Windows.zip";
export const YC_DOUD_ILLUSTRATOR_ENTRY = "Doud-Illustrator.zip";

export type StoredZipEntry = {
  name: string;
  data: Buffer;
};

function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) {
      const mask = -(c & 1);
      c = (c >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return ~c >>> 0;
}

function u16(n: number): Buffer {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n & 0xffff, 0);
  return b;
}

function u32(n: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n >>> 0, 0);
  return b;
}

/**
 * ZIP with method 0 (stored). Nested installer zips stay byte-for-byte intact.
 * No compression, no extra fields, no archive comment.
 */
export function storeZip(entries: readonly StoredZipEntry[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const crc = crc32(entry.data);
    const size = entry.data.length;
    const local = Buffer.concat([
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(size),
      u32(size),
      u16(name.length),
      u16(0),
      name,
      entry.data,
    ]);
    const central = Buffer.concat([
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(size),
      u32(size),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      name,
    ]);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }

  const centralDir = Buffer.concat(centrals);
  const eocd = Buffer.concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(entries.length),
    u16(entries.length),
    u32(centralDir.length),
    u32(offset),
    u16(0),
  ]);

  return Buffer.concat([...locals, centralDir, eocd]);
}

/** Rhino 8 Windows zip + Illustrator CEP zip. Null when either installer is missing. */
export async function buildYcReviewerInstallerZip(): Promise<Buffer | null> {
  const [rhino, illustrator] = await Promise.all([
    fetchRhinoPluginZip("8", "windows"),
    fetchIllustratorPlugin("cep"),
  ]);
  if (!rhino?.ok || !illustrator?.ok) return null;

  const [rhinoBytes, illustratorBytes] = await Promise.all([
    rhino.arrayBuffer(),
    illustrator.arrayBuffer(),
  ]);
  if (!rhinoBytes.byteLength || !illustratorBytes.byteLength) return null;

  return storeZip([
    { name: YC_DOUD_RHINO_ENTRY, data: Buffer.from(rhinoBytes) },
    { name: YC_DOUD_ILLUSTRATOR_ENTRY, data: Buffer.from(illustratorBytes) },
  ]);
}

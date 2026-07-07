import { createReadStream, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { inflateRawSync } from "node:zlib";
import { env } from "@/config/env";

export const SUPPORTED_RHINO_VERSIONS = ["8", "7"] as const;
export type SupportedRhinoVersion = (typeof SUPPORTED_RHINO_VERSIONS)[number];

const DATA_DIR = join(process.cwd(), "data", "rhino-beta");

export function getRhinoPluginReleaseBaseUrl(): string | null {
  const base = env.ESI_RHINO_PLUGIN_RELEASE_BASE_URL?.trim();
  if (!base) return null;
  return base.replace(/\/?$/, "/");
}

export function rhinoPluginZipName(version: SupportedRhinoVersion): string {
  return `rhino${version}.zip`;
}

export function rhinoPluginRhpName(_version: SupportedRhinoVersion): string {
  return "Ooo.Rhino.rhp";
}

function bundledRhpPath(version: SupportedRhinoVersion): string {
  return join(DATA_DIR, `Ooo.Rhino.rhp${version}`);
}

function bundledZipPath(version: SupportedRhinoVersion): string {
  return join(DATA_DIR, rhinoPluginZipName(version));
}

export function rhinoPluginDownloadUrl(version: SupportedRhinoVersion): string | null {
  const base = getRhinoPluginReleaseBaseUrl();
  if (!base) return null;
  return `${base}${rhinoPluginZipName(version)}`;
}

async function fetchRhinoPluginZipFromGitHub(
  version: SupportedRhinoVersion
): Promise<Response | null> {
  const url = rhinoPluginDownloadUrl(version);
  if (!url) return null;

  try {
    const headers: Record<string, string> = {};
    const token = env.ESI_RHINO_PLUGIN_RELEASE_AUTH_TOKEN?.trim();
    if (token) {
      headers.Authorization = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
    }

    const res = await fetch(url, { headers, cache: "no-store" });
    if (!res.ok) return null;
    return res;
  } catch {
    return null;
  }
}

async function readBundledZip(version: SupportedRhinoVersion): Promise<Buffer | null> {
  try {
    return await readFile(bundledZipPath(version));
  } catch {
    return null;
  }
}

/** Bundled with esi-test deploy when GitHub release is private or not yet published. */
async function fetchRhinoPluginZipFromBundle(
  version: SupportedRhinoVersion
): Promise<Response | null> {
  const body = await readBundledZip(version);
  if (!body) return null;
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { "Content-Type": "application/zip" },
  });
}

export async function fetchRhinoPluginZip(
  version: SupportedRhinoVersion
): Promise<Response | null> {
  const fromBundle = await fetchRhinoPluginZipFromBundle(version);
  if (fromBundle) return fromBundle;
  return fetchRhinoPluginZipFromGitHub(version);
}

/** Extract first .rhp from a zip buffer (store or deflate). */
function extractRhpFromZip(zip: Buffer): Buffer | null {
  let offset = 0;
  while (offset + 30 <= zip.length) {
    if (zip.readUInt32LE(offset) !== 0x04034b50) break;

    const compression = zip.readUInt16LE(offset + 8);
    const compressedSize = zip.readUInt32LE(offset + 18);
    const nameLen = zip.readUInt16LE(offset + 26);
    const extraLen = zip.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const name = zip.subarray(nameStart, nameStart + nameLen).toString("utf8");
    const dataStart = nameStart + nameLen + extraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd <= zip.length && name.toLowerCase().endsWith(".rhp")) {
      const compressed = zip.subarray(dataStart, dataEnd);
      if (compression === 0) return Buffer.from(compressed);
      if (compression === 8) {
        try {
          return inflateRawSync(compressed);
        } catch {
          return null;
        }
      }
    }

    offset = dataEnd;
  }
  return null;
}

/** Standalone .rhp for double-click install in Rhino (no zip step). */
export async function readRhinoPluginRhp(
  version: SupportedRhinoVersion
): Promise<Buffer | null> {
  const rhpPath = bundledRhpPath(version);
  if (existsSync(rhpPath)) {
    try {
      return await readFile(rhpPath);
    } catch {
      // fall through
    }
  }

  const zip = await readBundledZip(version);
  if (zip) {
    const fromZip = extractRhpFromZip(zip);
    if (fromZip) return fromZip;
  }

  try {
    const remote = await fetchRhinoPluginZipFromGitHub(version);
    if (!remote?.ok) return null;
    const remoteZip = Buffer.from(await remote.arrayBuffer());
    return extractRhpFromZip(remoteZip);
  } catch {
    return null;
  }
}

export function openRhinoPluginRhpStream(version: SupportedRhinoVersion): Readable | null {
  const rhpPath = bundledRhpPath(version);
  if (!existsSync(rhpPath)) return null;
  return createReadStream(rhpPath);
}

export function parseRhinoVersionParam(raw: string | null): SupportedRhinoVersion | null {
  const v = raw?.trim();
  if (v === "8" || v === "7") return v;
  return null;
}

export function isUnsupportedRhinoVersion(raw: string | null): boolean {
  return raw?.trim() === "6";
}

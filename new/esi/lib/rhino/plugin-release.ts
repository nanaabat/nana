import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { env } from "@/config/env";

export const SUPPORTED_RHINO_VERSIONS = ["8", "7"] as const;
export type SupportedRhinoVersion = (typeof SUPPORTED_RHINO_VERSIONS)[number];
export type RhinoPluginPlatform = "windows" | "mac";

const DATA_DIR = join(process.cwd(), "data", "rhino-beta");

export function getRhinoPluginReleaseBaseUrl(): string | null {
  const base = env.ESI_RHINO_PLUGIN_RELEASE_BASE_URL?.trim();
  if (!base) return null;
  return base.replace(/\/?$/, "/");
}

export function parseRhinoPlatformParam(raw: string | null | undefined): RhinoPluginPlatform {
  const p = raw?.trim().toLowerCase();
  if (p === "mac" || p === "macos" || p === "osx" || p === "darwin") return "mac";
  return "windows";
}

export function rhinoPluginZipName(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
): string {
  if (platform === "mac") return `rhino${version}-mac.zip`;
  return `rhino${version}.zip`;
}

export function rhinoPluginRhpName(_version: SupportedRhinoVersion): string {
  return "Ooo.Rhino.rhp";
}

function bundledRhpPath(version: SupportedRhinoVersion): string {
  return join(DATA_DIR, `Ooo.Rhino.rhp${version}`);
}

function bundledZipPath(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
): string {
  return join(DATA_DIR, rhinoPluginZipName(version, platform));
}

export function rhinoPluginDownloadUrl(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
): string | null {
  const base = getRhinoPluginReleaseBaseUrl();
  if (!base) return null;
  return `${base}${rhinoPluginZipName(version, platform)}`;
}

async function fetchRhinoPluginZipFromGitHub(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
): Promise<Response | null> {
  const url = rhinoPluginDownloadUrl(version, platform);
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

async function readBundledZip(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
): Promise<Buffer | null> {
  try {
    return await readFile(bundledZipPath(version, platform));
  } catch {
    return null;
  }
}

/** Bundled with esi-test deploy when GitHub release is private or not yet published. */
async function fetchRhinoPluginZipFromBundle(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
): Promise<Response | null> {
  const body = await readBundledZip(version, platform);
  if (!body) return null;
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { "Content-Type": "application/zip" },
  });
}

export async function fetchRhinoPluginZip(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
  expectedPluginVersion?: string,
): Promise<Response | null> {
  // Prefer GitHub rhino-beta release (updated every plugin CI). Bundled
  // data/rhino-beta can lag a deploy that only bumped EchoSetup version text,
  // which made EchoSetup-v1.6.5.cmd install a stale 1.6.4 .rhp.
  const fromGitHub = await fetchRhinoPluginZipFromGitHub(version, platform);
  if (fromGitHub) {
    const zip = Buffer.from(await fromGitHub.arrayBuffer());
    if (!expectedPluginVersion || rhinoPluginZipContainsVersion(zip, expectedPluginVersion)) {
      return zipResponse(zip, fromGitHub.headers);
    }
  }

  const fromBundle = await fetchRhinoPluginZipFromBundle(version, platform);
  if (!fromBundle) return null;
  const zip = Buffer.from(await fromBundle.arrayBuffer());
  if (expectedPluginVersion && !rhinoPluginZipContainsVersion(zip, expectedPluginVersion)) {
    return null;
  }
  return zipResponse(zip, fromBundle.headers);
}

function zipResponse(zip: Buffer, sourceHeaders: Headers): Response {
  return new Response(new Uint8Array(zip), {
    status: 200,
    headers: sourceHeaders,
  });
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

/** True when a plugin binary embeds the advertised assembly version. */
export function rhinoPluginBinaryContainsVersion(binary: Buffer, expected: string): boolean {
  const normalized = expected.trim();
  if (!normalized) return false;
  return binary.includes(Buffer.from(normalized, "utf16le"));
}

/** Reject a release ZIP that is still carrying the previous plugin build. */
export function rhinoPluginZipContainsVersion(zip: Buffer, expected: string): boolean {
  const rhp = extractRhpFromZip(zip);
  return rhp !== null && rhinoPluginBinaryContainsVersion(rhp, expected);
}

/** Standalone .rhp for double-click install in Rhino (no zip step). */
export async function readRhinoPluginRhp(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
  expectedPluginVersion?: string,
): Promise<Buffer | null> {
  try {
    const remote = await fetchRhinoPluginZip(version, platform, expectedPluginVersion);
    if (remote?.ok) {
      const remoteZip = Buffer.from(await remote.arrayBuffer());
      const fromRemote = extractRhpFromZip(remoteZip);
      if (fromRemote) return fromRemote;
    }
  } catch {
    // fall through to bundle
  }

  // Windows still has standalone Ooo.Rhino.rhp{7,8} fallbacks; Mac uses zip only.
  if (platform === "windows") {
    const rhpPath = bundledRhpPath(version);
    if (existsSync(rhpPath)) {
      try {
        const rhp = await readFile(rhpPath);
        if (!expectedPluginVersion || rhinoPluginBinaryContainsVersion(rhp, expectedPluginVersion)) {
          return rhp;
        }
      } catch {
        // fall through
      }
    }
  }

  const zip = await readBundledZip(version, platform);
  if (zip) {
    const fromZip = extractRhpFromZip(zip);
    if (
      fromZip &&
      (!expectedPluginVersion || rhinoPluginBinaryContainsVersion(fromZip, expectedPluginVersion))
    ) {
      return fromZip;
    }
  }

  return null;
}

export function parseRhinoVersionParam(raw: string | null): SupportedRhinoVersion | null {
  const v = raw?.trim();
  if (v === "8" || v === "7") return v;
  return null;
}

export function isUnsupportedRhinoVersion(raw: string | null): boolean {
  return raw?.trim() === "6";
}

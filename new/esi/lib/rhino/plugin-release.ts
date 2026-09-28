import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { env } from "@/config/env";
import {
  RHINO_PLUGIN_MARKER_VERSION,
  RHINO_QUIET_PLUGIN_MARKER_VERSION,
} from "@/lib/rhino/echo-setup-version";
import {
  compareSemver,
  readMaxSemverFromRhpBytes,
} from "@/lib/rhino/rhp-version-scan";

export const SUPPORTED_RHINO_VERSIONS = ["8", "7"] as const;
export type SupportedRhinoVersion = (typeof SUPPORTED_RHINO_VERSIONS)[number];
export type RhinoPluginPlatform = "windows" | "mac";

const DATA_DIR = join(process.cwd(), "data", "rhino-beta");
const QUIET_DATA_DIR = join(process.cwd(), "data", "rhino-beta-quiet");

export type RhinoPluginChannel = "quiet" | "voice";

/** Missing channel stays on the voice zip so older voice setup scripts keep working. */
export function parseRhinoPluginChannel(raw: string | null | undefined): RhinoPluginChannel {
  return raw?.trim().toLowerCase() === "quiet" ? "quiet" : "voice";
}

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
  channel: RhinoPluginChannel = "voice",
): string {
  const dir = channel === "quiet" ? QUIET_DATA_DIR : DATA_DIR;
  return join(dir, rhinoPluginZipName(version, platform));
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

    const res = await fetch(url, {
      headers,
      cache: "no-store",
      // Fail fast to bundled zip when GitHub is slow or private-auth hangs.
      signal: AbortSignal.timeout(8_000),
    });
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

async function readZipBufferFromResponse(res: Response): Promise<Buffer | null> {
  try {
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

function zipResponse(body: Buffer, source: string, rhpVersion: string | null): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/zip",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
    "X-Dood-Rhp-Source": source,
  };
  if (rhpVersion) headers["X-Dood-Rhp-Version"] = rhpVersion;
  return new Response(new Uint8Array(body), { status: 200, headers });
}

/** Campus / quiet Download. Exact 1.8.52 zip, never the newer voice bundle. */
async function fetchQuietRhinoPluginZip(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform,
): Promise<Response | null> {
  const required = RHINO_QUIET_PLUGIN_MARKER_VERSION.trim();
  let body: Buffer;
  try {
    body = await readFile(bundledZipPath(version, platform, "quiet"));
  } catch {
    return null;
  }
  const rhp = extractRhpFromZip(body);
  const rhpVersion = rhp ? readMaxSemverFromRhpBytes(rhp) : null;
  if (!rhpVersion || compareSemver(rhpVersion, required) !== 0) return null;
  return zipResponse(body, "esi-bundle-quiet", rhpVersion);
}

/** Pick the newest voice rhino zip that satisfies the voice marker, or the pinned quiet zip. */
export async function fetchRhinoPluginZip(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
  channel: RhinoPluginChannel = "voice",
): Promise<Response | null> {
  if (channel === "quiet") return fetchQuietRhinoPluginZip(version, platform);
  const required = RHINO_PLUGIN_MARKER_VERSION.trim();
  const candidates: { body: Buffer; source: string; rhpVersion: string | null }[] = [];

  // Prefer the deploy bundle when it meets the marker — GitHub can 401/ lag
  // from Vercel and previously caused Assert "could not read a version stamp"
  // when a stale/empty candidate slipped through.
  const bundled = await readBundledZip(version, platform);
  if (bundled) {
    const rhp = extractRhpFromZip(bundled);
    candidates.push({
      body: bundled,
      source: "esi-bundle",
      rhpVersion: rhp ? readMaxSemverFromRhpBytes(rhp) : null,
    });
  }

  const fromGitHub = await fetchRhinoPluginZipFromGitHub(version, platform);
  if (fromGitHub?.ok) {
    const body = await readZipBufferFromResponse(fromGitHub);
    if (body) {
      const rhp = extractRhpFromZip(body);
      candidates.push({
        body,
        source: "github-rhino-beta",
        rhpVersion: rhp ? readMaxSemverFromRhpBytes(rhp) : null,
      });
    }
  }

  if (candidates.length === 0) return null;

  const meetsRequired = (v: string | null) =>
    Boolean(v && required && compareSemver(v, required) >= 0);

  // Never serve a zip Assert will reject — no stale fallback.
  const fresh = candidates.filter((c) => meetsRequired(c.rhpVersion));
  if (fresh.length === 0) return null;

  fresh.sort((a, b) => {
    const byVer = compareSemver(b.rhpVersion ?? "0.0.0", a.rhpVersion ?? "0.0.0");
    if (byVer !== 0) return byVer;
    // Prefer bundle on equal version (deterministic, no GitHub flakiness).
    if (a.source === "esi-bundle" && b.source !== "esi-bundle") return -1;
    if (b.source === "esi-bundle" && a.source !== "esi-bundle") return 1;
    return 0;
  });

  const best = fresh[0]!;
  return zipResponse(best.body, best.source, best.rhpVersion);
}

/** Extract first .rhp from a zip buffer (store or deflate). */
export function extractRhpFromZip(zip: Buffer): Buffer | null {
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

/** Sync scan of the Windows Rhino 8 bundle stamp (for /setup/version + oneshots). */
export function readBundledRhino8ZipVersion(): string | null {
  try {
    const zipPath = bundledZipPath("8", "windows");
    if (!existsSync(zipPath)) return null;
    const body = readFileSync(zipPath);
    const rhp = extractRhpFromZip(body);
    return rhp ? readMaxSemverFromRhpBytes(rhp) : null;
  } catch {
    return null;
  }
}

/** Standalone .rhp for double-click install in Rhino (no zip step). */
export async function readRhinoPluginRhp(
  version: SupportedRhinoVersion,
  platform: RhinoPluginPlatform = "windows",
): Promise<Buffer | null> {
  try {
    const remote = await fetchRhinoPluginZipFromGitHub(version, platform);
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
        return await readFile(rhpPath);
      } catch {
        // fall through
      }
    }
  }

  const zip = await readBundledZip(version, platform);
  if (zip) {
    const fromZip = extractRhpFromZip(zip);
    if (fromZip) return fromZip;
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

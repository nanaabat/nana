import { createReadStream, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { env } from "@/config/env";
import {
  parseRevitVersionParam,
  revitPluginFallbackChain,
  SUPPORTED_REVIT_VERSIONS,
  type SupportedRevitVersion,
} from "@/lib/revit/revit-versions";

export { parseRevitVersionParam, SUPPORTED_REVIT_VERSIONS, type SupportedRevitVersion };

const DATA_DIR = join(process.cwd(), "data", "revit-beta");

export function getRevitPluginReleaseBaseUrl(): string | null {
  const base = env.ESI_REVIT_PLUGIN_RELEASE_BASE_URL?.trim();
  if (!base) return null;
  return base.replace(/\/?$/, "/");
}

export function revitPluginZipName(version: SupportedRevitVersion): string {
  return `revit${version}.zip`;
}

function bundledZipPath(version: SupportedRevitVersion): string {
  return join(DATA_DIR, revitPluginZipName(version));
}

export function revitPluginDownloadUrl(version: SupportedRevitVersion): string | null {
  const base = getRevitPluginReleaseBaseUrl();
  if (!base) return null;
  return `${base}${revitPluginZipName(version)}`;
}

async function fetchRevitPluginZipFromGitHub(
  version: SupportedRevitVersion,
): Promise<Response | null> {
  const url = revitPluginDownloadUrl(version);
  if (!url) return null;

  try {
    const headers: Record<string, string> = {};
    const token = env.ESI_REVIT_PLUGIN_RELEASE_AUTH_TOKEN?.trim();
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

async function readBundledZip(version: SupportedRevitVersion): Promise<Buffer | null> {
  try {
    return await readFile(bundledZipPath(version));
  } catch {
    return null;
  }
}

async function fetchRevitPluginZipFromBundle(
  version: SupportedRevitVersion,
): Promise<Response | null> {
  const body = await readBundledZip(version);
  if (!body) return null;
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { "Content-Type": "application/zip" },
  });
}

export async function fetchRevitPluginZip(
  version: SupportedRevitVersion,
): Promise<Response | null> {
  for (const candidate of revitPluginFallbackChain(version)) {
    const fromBundle = await fetchRevitPluginZipFromBundle(candidate);
    if (fromBundle) return fromBundle;
    const fromGitHub = await fetchRevitPluginZipFromGitHub(candidate);
    if (fromGitHub) return fromGitHub;
  }
  return null;
}

export function openRevitPluginZipStream(version: SupportedRevitVersion): Readable | null {
  for (const candidate of revitPluginFallbackChain(version)) {
    const zipPath = bundledZipPath(candidate);
    if (existsSync(zipPath)) return createReadStream(zipPath);
  }
  return null;
}

/** Resolved zip year when an exact build is missing (same runtime lane only). */
export function resolveRevitPluginZipVersion(
  requested: SupportedRevitVersion,
): SupportedRevitVersion | null {
  for (const candidate of revitPluginFallbackChain(requested)) {
    if (existsSync(bundledZipPath(candidate))) return candidate;
  }
  return null;
}

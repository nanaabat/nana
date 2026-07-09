import { createReadStream, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { env } from "@/config/env";

export const SUPPORTED_REVIT_VERSIONS = ["2024"] as const;
export type SupportedRevitVersion = (typeof SUPPORTED_REVIT_VERSIONS)[number];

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
  version: SupportedRevitVersion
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
  version: SupportedRevitVersion
): Promise<Response | null> {
  const body = await readBundledZip(version);
  if (!body) return null;
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { "Content-Type": "application/zip" },
  });
}

export async function fetchRevitPluginZip(
  version: SupportedRevitVersion
): Promise<Response | null> {
  const fromBundle = await fetchRevitPluginZipFromBundle(version);
  if (fromBundle) return fromBundle;
  return fetchRevitPluginZipFromGitHub(version);
}

export function openRevitPluginZipStream(version: SupportedRevitVersion): Readable | null {
  const zipPath = bundledZipPath(version);
  if (!existsSync(zipPath)) return null;
  return createReadStream(zipPath);
}

export function parseRevitVersionParam(raw: string | null): SupportedRevitVersion | null {
  const v = raw?.trim();
  if (v === "2025" || v === "2024") return v;
  return null;
}

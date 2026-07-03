import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "@/config/env";

export const SUPPORTED_RHINO_VERSIONS = ["8", "7"] as const;
export type SupportedRhinoVersion = (typeof SUPPORTED_RHINO_VERSIONS)[number];

export function getRhinoPluginReleaseBaseUrl(): string | null {
  const base = env.ESI_RHINO_PLUGIN_RELEASE_BASE_URL?.trim();
  if (!base) return null;
  return base.replace(/\/?$/, "/");
}

export function rhinoPluginZipName(version: SupportedRhinoVersion): string {
  return `rhino${version}.zip`;
}

export function rhinoPluginRhpName(version: SupportedRhinoVersion): string {
  return `Ooo.Rhino.rhp`;
}

function bundledRhpPath(version: SupportedRhinoVersion): string {
  return join(process.cwd(), "data", "rhino-beta", `Ooo.Rhino.rhp${version}`);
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

  const headers: Record<string, string> = {};
  const token = env.ESI_RHINO_PLUGIN_RELEASE_AUTH_TOKEN?.trim();
  if (token) {
    headers.Authorization = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
  }

  const res = await fetch(url, { headers, cache: "no-store" });
  if (!res.ok) return null;
  return res;
}

/** Bundled with esi-test deploy when GitHub release is private or not yet published. */
async function fetchRhinoPluginZipFromBundle(
  version: SupportedRhinoVersion
): Promise<Response | null> {
  const filePath = join(process.cwd(), "data", "rhino-beta", rhinoPluginZipName(version));
  try {
    const body = await readFile(filePath);
    return new Response(body, {
      status: 200,
      headers: { "Content-Type": "application/zip" },
    });
  } catch {
    return null;
  }
}

export async function fetchRhinoPluginZip(
  version: SupportedRhinoVersion
): Promise<Response | null> {
  const fromGitHub = await fetchRhinoPluginZipFromGitHub(version);
  if (fromGitHub) return fromGitHub;
  return fetchRhinoPluginZipFromBundle(version);
}

/** Standalone .rhp for double-click install in Rhino (no zip step). */
export async function readRhinoPluginRhp(
  version: SupportedRhinoVersion
): Promise<Buffer | null> {
  try {
    return await readFile(bundledRhpPath(version));
  } catch {
    const zipRes = await fetchRhinoPluginZip(version);
    if (!zipRes?.ok) return null;
    return null;
  }
}

export function parseRhinoVersionParam(raw: string | null): SupportedRhinoVersion | null {
  const v = raw?.trim();
  if (v === "8" || v === "7") return v;
  return null;
}

/** Rhino 6 is not built; map to unsupported for clear messaging. */
export function isUnsupportedRhinoVersion(raw: string | null): boolean {
  return raw?.trim() === "6";
}

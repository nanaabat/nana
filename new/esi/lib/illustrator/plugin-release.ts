import { createReadStream, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { env } from "@/config/env";

export const ILLUSTRATOR_PLUGIN_ZIP_NAME = "echo-illustrator.zip";

const DATA_DIR = join(process.cwd(), "data", "illustrator-beta");

export function getIllustratorPluginReleaseBaseUrl(): string | null {
  const base = env.ESI_ILLUSTRATOR_PLUGIN_RELEASE_BASE_URL?.trim();
  if (!base) return null;
  return base.replace(/\/?$/, "/");
}

function bundledZipPath(): string {
  return join(DATA_DIR, ILLUSTRATOR_PLUGIN_ZIP_NAME);
}

export function illustratorPluginDownloadUrl(): string | null {
  const base = getIllustratorPluginReleaseBaseUrl();
  if (!base) return null;
  return `${base}${ILLUSTRATOR_PLUGIN_ZIP_NAME}`;
}

async function fetchIllustratorPluginZipFromGitHub(): Promise<Response | null> {
  const url = illustratorPluginDownloadUrl();
  if (!url) return null;

  try {
    const headers: Record<string, string> = {};
    const token = env.ESI_ILLUSTRATOR_PLUGIN_RELEASE_AUTH_TOKEN?.trim();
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

async function readBundledZip(): Promise<Buffer | null> {
  try {
    return await readFile(bundledZipPath());
  } catch {
    return null;
  }
}

async function fetchIllustratorPluginZipFromBundle(): Promise<Response | null> {
  const body = await readBundledZip();
  if (!body) return null;
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { "Content-Type": "application/zip" },
  });
}

export async function fetchIllustratorPluginZip(): Promise<Response | null> {
  const fromBundle = await fetchIllustratorPluginZipFromBundle();
  if (fromBundle) return fromBundle;
  return fetchIllustratorPluginZipFromGitHub();
}

export function openIllustratorPluginZipStream(): Readable | null {
  const zipPath = bundledZipPath();
  if (!existsSync(zipPath)) return null;
  return createReadStream(zipPath);
}

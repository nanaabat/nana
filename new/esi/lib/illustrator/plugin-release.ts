import { createReadStream, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { env } from "@/config/env";

/** Legacy UXP dev bundle. */
export const ILLUSTRATOR_PLUGIN_ZIP_NAME = "echo-illustrator.zip";
export const ILLUSTRATOR_PLUGIN_CCX_NAME = "echo-illustrator.ccx";
/** Student-facing CEP panel (Window > Extensions > OOO History). */
export const ILLUSTRATOR_PLUGIN_CEP_ZIP_NAME = "echo-illustrator-cep.zip";

const DATA_DIR = join(process.cwd(), "data", "illustrator-beta");

export type IllustratorPluginFormat = "cep" | "zip" | "ccx";

export function getIllustratorPluginReleaseBaseUrl(): string | null {
  const base = env.ESI_ILLUSTRATOR_PLUGIN_RELEASE_BASE_URL?.trim();
  if (!base) return null;
  return base.replace(/\/?$/, "/");
}

function bundledPath(format: IllustratorPluginFormat): string {
  if (format === "cep") return join(DATA_DIR, ILLUSTRATOR_PLUGIN_CEP_ZIP_NAME);
  if (format === "ccx") return join(DATA_DIR, ILLUSTRATOR_PLUGIN_CCX_NAME);
  return join(DATA_DIR, ILLUSTRATOR_PLUGIN_ZIP_NAME);
}

export function illustratorPluginDownloadUrl(format: IllustratorPluginFormat): string | null {
  const base = getIllustratorPluginReleaseBaseUrl();
  if (!base) return null;
  return `${base}${illustratorPluginFilename(format)}`;
}

async function fetchFromGitHub(format: IllustratorPluginFormat): Promise<Response | null> {
  const url = illustratorPluginDownloadUrl(format);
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

async function readBundled(format: IllustratorPluginFormat): Promise<Buffer | null> {
  try {
    return await readFile(bundledPath(format));
  } catch {
    return null;
  }
}

async function fetchFromBundle(format: IllustratorPluginFormat): Promise<Response | null> {
  const body = await readBundled(format);
  if (!body) return null;
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: {
      "Content-Type": format === "ccx" ? "application/octet-stream" : "application/zip",
    },
  });
}

export async function fetchIllustratorPlugin(
  format: IllustratorPluginFormat,
): Promise<Response | null> {
  const fromBundle = await fetchFromBundle(format);
  if (fromBundle) return fromBundle;
  return fetchFromGitHub(format);
}

export function openIllustratorPluginStream(format: IllustratorPluginFormat): Readable | null {
  const path = bundledPath(format);
  if (!existsSync(path)) return null;
  return createReadStream(path);
}

export function parseIllustratorFormatParam(raw: string | null): IllustratorPluginFormat {
  const v = raw?.trim().toLowerCase();
  if (v === "ccx") return "ccx";
  if (v === "zip" || v === "uxp") return "zip";
  return "cep";
}

export function illustratorPluginFilename(format: IllustratorPluginFormat): string {
  if (format === "cep") return ILLUSTRATOR_PLUGIN_CEP_ZIP_NAME;
  if (format === "ccx") return ILLUSTRATOR_PLUGIN_CCX_NAME;
  return ILLUSTRATOR_PLUGIN_ZIP_NAME;
}

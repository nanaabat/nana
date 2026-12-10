/**
 * The instrument-panel homepage is only for esixvv.com and www.esixvv.com.
 * Every other host keeps its current page.
 * Preview hosts (localhost and *.vercel.app) can open it with ?esi-host=esixvv.com
 * or /preview/esi-os. That override is ignored on production hosts.
 */

export const ESI_OS_HOSTS = ["esixvv.com", "www.esixvv.com"] as const;

export const ESI_OS_PREVIEW_QUERY = "esi-host";

export const ESI_OS_PREVIEW_VALUE = "esixvv.com";

export function hostName(host: string | null | undefined): string {
  if (!host) return "";
  return host.split(":")[0].trim().toLowerCase();
}

export function isEsiOsHost(host: string | null | undefined): boolean {
  const name = hostName(host);
  return name === "esixvv.com" || name === "www.esixvv.com";
}

/** Local and Vercel previews only. Custom domains never qualify. */
export function isEsiOsPreviewHost(host: string | null | undefined): boolean {
  const name = hostName(host);
  if (name === "localhost" || name === "127.0.0.1" || name === "[::1]") return true;
  return name.endsWith(".vercel.app");
}

export function esiOsPreviewOverride(
  host: string | null | undefined,
  query: string | null | undefined,
): boolean {
  if (!isEsiOsPreviewHost(host)) return false;
  return (query ?? "").trim().toLowerCase() === ESI_OS_PREVIEW_VALUE;
}

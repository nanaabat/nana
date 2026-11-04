/** tryesi.com never receives a verification URL in an API response. */
const PRODUCTION_HOSTS = new Set(["tryesi.com", "www.tryesi.com"]);

export function requestHost(request: Request): string {
  const raw = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  return raw.split(",")[0]?.trim().toLowerCase() ?? "";
}

export function requestOrigin(request: Request): string {
  const host = requestHost(request);
  const proto = (request.headers.get("x-forwarded-proto") || "https").split(",")[0]?.trim() || "https";
  if (!host) return "";
  return `${proto}://${host}`;
}

export function previewVerificationAllowed(host: string): boolean {
  const name = host.split(":")[0]?.trim().toLowerCase() ?? "";
  if (!name) return false;
  return !PRODUCTION_HOSTS.has(name);
}

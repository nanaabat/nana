import { jsonOk } from "@/lib/api/http-error";
import { buildOOOEngineManifest } from "@/lib/ooo/engine-manifest";

/**
 * Public OOO registry — memory infrastructure that powers Esi.
 * Includes positioning, vocabulary, module IDs, and Echo bundle pins.
 * Deployments and CI should treat this URL as canonical.
 */
export async function GET(request: Request) {
  const body = buildOOOEngineManifest();
  const res = jsonOk(request, body);
  res.headers.set("Cache-Control", "public, max-age=3600, s-maxage=3600");
  return res;
}

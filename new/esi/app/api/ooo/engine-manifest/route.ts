import { jsonOk } from "@/lib/api/http-error";
import { buildOOOEngineManifest } from "@/lib/ooo/engine-manifest";

/**
 * Public registry of OOO engine module IDs + named bundle pins (`named_bundles[]`; `echo_models[]` mirror).
 * Deployments and CI should treat this URL as the canonical JSON for “which engines exist.”
 */
export async function GET(request: Request) {
  const body = buildOOOEngineManifest();
  const res = jsonOk(request, body);
  res.headers.set("Cache-Control", "public, max-age=3600, s-maxage=3600");
  return res;
}

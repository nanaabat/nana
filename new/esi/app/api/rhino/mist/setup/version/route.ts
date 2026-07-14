import { jsonOk } from "@/lib/api/http-error";
import { mistSetupVersionPayload } from "@/lib/rhino/mist-setup-version";
import { buildMistSetupModelManifest } from "@/lib/ooo/mist-setup-model";

export const runtime = "nodejs";

/** Public - verify which Mist Setup version esi-test is serving. */
export async function GET(request: Request) {
  return jsonOk(request, {
    ...mistSetupVersionPayload(),
    setup_model: buildMistSetupModelManifest(),
  });
}

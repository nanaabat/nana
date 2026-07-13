import { jsonOk } from "@/lib/api/http-error";
import { orwdSetupVersionPayload } from "@/lib/rhino/orwd-setup-version";
import { buildOrwdSetupModelManifest } from "@/lib/ooo/orwd-setup-model";

export const runtime = "nodejs";

/** Public — verify which ORWD Setup version esi-test is serving. */
export async function GET(request: Request) {
  return jsonOk(request, {
    ...orwdSetupVersionPayload(),
    setup_model: buildOrwdSetupModelManifest(),
  });
}

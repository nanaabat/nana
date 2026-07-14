import { jsonOk } from "@/lib/api/http-error";
import { ECHO_HOST_LANES } from "@/lib/echo/host-lanes";

export const runtime = "nodejs";

/** Alias of Echo host lanes for OOO / CAD setup UIs. */
export async function GET(request: Request) {
  const hosts = ECHO_HOST_LANES.map((h) => ({
    tool: h.tool,
    label: h.label,
    status: h.status,
    setup_live: h.setupLive,
    platform_hint: h.platformHint,
    connect_hint: h.connectHint,
  }));
  return jsonOk(request, { hosts });
}

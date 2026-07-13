import { echoHostsManifest } from "@/lib/echo/host-lanes";

export const runtime = "nodejs";

/** Public host lane manifest — which Echo connectors have live setup (no tokens). */
export async function GET() {
  return Response.json(echoHostsManifest(), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

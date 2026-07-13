import { NextResponse } from "next/server";
import { echoHostsForSetup } from "@/lib/echo/host-lanes";
import {
  ECHO_SETUP_V2_VERSION,
  echoSetupV2VersionPayload,
} from "@/lib/echo/echo-setup-v2-version";

export const runtime = "nodejs";

/** Public — EchoSetup v2 unified version + included live hosts (no sign-in). */
export async function GET() {
  const includedHosts = echoHostsForSetup().map((h) => h.tool);
  return NextResponse.json(echoSetupV2VersionPayload(includedHosts), {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      "X-Echo-Setup-Version": ECHO_SETUP_V2_VERSION,
    },
  });
}

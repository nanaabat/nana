import { NextResponse } from "next/server";
import {
  ECHO_SETUP_VERSION,
  echoSetupVersionPayload,
} from "@/lib/rhino/echo-setup-version";
import { fetchRhinoPluginZip } from "@/lib/rhino/plugin-release";

export const runtime = "nodejs";

/** Public — verify which Echo setup version esi-test is serving (no sign-in). */
export async function GET() {
  const artifact = await fetchRhinoPluginZip("8", "windows", ECHO_SETUP_VERSION);
  return NextResponse.json(
    {
      ...echoSetupVersionPayload(),
      artifact_ready: artifact !== null,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
      },
    },
  );
}

import { NextResponse } from "next/server";
import {
  ECHO_SETUP_VERSION,
  echoSetupVersionPayload,
} from "@/lib/rhino/echo-setup-version";

export const runtime = "nodejs";

/** Public — verify which Echo setup version esi-test is serving (no sign-in). */
export async function GET() {
  return NextResponse.json(echoSetupVersionPayload(), {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
    },
  });
}

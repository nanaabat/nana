import { NextResponse } from "next/server";
import {
  REVIT_ECHO_SETUP_VERSION,
  revitEchoSetupVersionPayload,
} from "@/lib/revit/echo-setup-version";

export const runtime = "nodejs";

/** Public — verify Revit Echo setup version esi-test is serving. */
export async function GET() {
  return NextResponse.json(revitEchoSetupVersionPayload(), {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      "X-Echo-Setup-Version": REVIT_ECHO_SETUP_VERSION,
    },
  });
}

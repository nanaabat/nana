import { NextResponse } from "next/server";
import {
  ILLUSTRATOR_ECHO_SETUP_VERSION,
  illustratorEchoSetupVersionPayload,
} from "@/lib/illustrator/echo-setup-version";

export const runtime = "nodejs";

/** Public — Illustrator EchoSetup version (no sign-in). */
export async function GET() {
  return NextResponse.json(illustratorEchoSetupVersionPayload(), {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      "X-Echo-Setup-Version": ILLUSTRATOR_ECHO_SETUP_VERSION,
    },
  });
}

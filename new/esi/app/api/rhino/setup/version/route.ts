import { NextResponse } from "next/server";
import {
  ECHO_SETUP_VERSION,
  echoSetupVersionPayload,
} from "@/lib/rhino/echo-setup-version";
import { readBundledRhino8ZipVersion } from "@/lib/rhino/plugin-release";

export const runtime = "nodejs";

/** Public — verify which Echo setup version esi-test is serving (no sign-in). */
export async function GET() {
  const payload = {
    ...echoSetupVersionPayload(),
    // Live scan of the Windows Rhino 8 bundle — oneshots wait on this, not the constant alone.
    plugin_zip_version: readBundledRhino8ZipVersion(),
  };
  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
      "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
    },
  });
}
